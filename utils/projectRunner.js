const fs = require("node:fs");
const path = require("node:path");
const { loadConfig } = require("./config");
const openTerminal = require("./openTerminal");
const { success, error } = require("./ui");

function shellQuote(value) {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

function getRunChoices(projectPath, projectConfig) {
  const choices = [];
  const actions = Array.isArray(projectConfig?.actions) ? projectConfig.actions : [];
  for (const action of actions) {
    if (typeof action?.name !== "string" || typeof action.command !== "string") continue;
    const name = action.name.trim();
    const command = action.command.trim();
    const meta = typeof action.description === "string" ? action.description.trim() : "";
    if (name && command) choices.push({ name, icon: "🚀", command, meta });
  }

  let legacyChoice;
  const configuredCommand = projectConfig?.run;
  if (typeof configuredCommand === "string" && configuredCommand.trim() &&
      !choices.some(({ command }) => command === configuredCommand.trim())) {
    legacyChoice = { name: "Run project", icon: "🚀", command: configuredCommand };
    choices.push(legacyChoice);
  }

  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(projectPath, "package.json"), "utf8"));
    for (const [name, script] of Object.entries(packageJson?.scripts ?? {})) {
      if (typeof script !== "string" || !script.trim()) continue;

      const command = "npm run -- " + shellQuote(name);
      const existing = choices.find((choice) => choice.command === command
        || choice.command === "npm run " + name
        || (name === "start" && choice.command === "npm start"));
      const label = { build: "Build", watch: "Watch", dev: "Development", start: "Start" };
      const choice = { name: Object.hasOwn(label, name) ? label[name] : "npm run " + name, icon: "🚀", command };
      if (existing && existing === legacyChoice) Object.assign(existing, choice);
      else if (!existing) choices.push(choice);
    }
  } catch (errorObject) {
    if (errorObject.code !== "ENOENT") {
      choices.push({ name: "npm scripts unavailable", icon: "⚠️", error: errorObject.message });
    }
  }

  const entry = ["index.html", "Index.html"].find((file) => fs.statSync(path.join(projectPath, file), { throwIfNoEntry: false })?.isFile());
  if (entry) {
    const previewPath = path.join(__dirname, "previewServer.js");
    const { openPreviewBrowser } = loadConfig();
    const port = projectConfig?.previewPort;
    const validPort = Number.isInteger(port) && port > 0 && port <= 65535;
    const args = [process.execPath, previewPath, entry, String(validPort ? port : 0)];
    if (!openPreviewBrowser) args.push("--no-browser");
    const command = args.map(shellQuote).join(" ");
    choices.push({ name: openPreviewBrowser ? "Preview in browser" : "Start preview server", icon: "🌐", command });
  }

  return choices;
}

async function runProject(projectPath, command) {
  try {
    const terminal = await openTerminal(projectPath, command);
    success(`Opened command in ${terminal}.`);
  } catch (errorObject) {
    error(`Could not open terminal: ${errorObject.message}`);
  }
}

module.exports = { getRunChoices, runProject };

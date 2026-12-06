const fs = require("node:fs");
const path = require("node:path");
const openTerminal = require("./openTerminal");
const { success, error } = require("./ui");

function shellQuote(value) {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

function getRunChoices(projectPath, projectConfig) {
  const choices = [];
  const configuredCommand = projectConfig?.run;
  if (typeof configuredCommand === "string" && configuredCommand.trim()) {
    choices.push({ name: "Run project", icon: "🚀", command: configuredCommand });
  }

  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(projectPath, "package.json"), "utf8"));
    for (const [name, script] of Object.entries(packageJson?.scripts ?? {})) {
      if (typeof script !== "string" || !script.trim()) continue;

      const command = "npm run -- " + shellQuote(name);
      const existing = choices.find((choice) =>
        choice.command === "npm run " + name || (name === "start" && choice.command === "npm start")
      );
      const label = { build: "Build", watch: "Watch", dev: "Development", start: "Start" };
      const choice = { name: Object.hasOwn(label, name) ? label[name] : "npm run " + name, icon: "🚀", command };
      if (existing) Object.assign(existing, choice);
      else choices.push(choice);
    }
  } catch (errorObject) {
    if (errorObject.code !== "ENOENT") {
      choices.push({ name: "npm scripts unavailable", icon: "⚠️", error: errorObject.message });
    }
  }

  const entry = ["index.html", "Index.html"].find((file) =>
    fs.statSync(path.join(projectPath, file), { throwIfNoEntry: false })?.isFile()
  );
  if (entry) {
    const previewPath = path.join(__dirname, "previewServer.js");
    const command = [process.execPath, previewPath, entry].map(shellQuote).join(" ");
    choices.push({ name: "Preview in browser", icon: "🌐", command });
  }

  return choices;
}

async function runProject(projectPath, command) {
  try {
    await openTerminal(projectPath, command);
    success("Opened command in Terminal.");
  } catch (errorObject) {
    error(`Could not open Terminal: ${errorObject.message}`);
  }
}

module.exports = { getRunChoices, runProject };

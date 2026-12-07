#!/usr/bin/env node

const { renderFrame, writeLine } = require("./utils/terminalFrame");
const fs = require("fs");
const path = require("path");

const chooseFolder = require("./utils/folderBrowser");
const browseProjects = require("./utils/projectBrowser");
const openSettings = require("./utils/settings");
const { loadConfig, saveConfig } = require("./utils/config");
const { drawHeader, drawFooter, drawSection, success, error } = require("./utils/ui");
const { selectMenu } = require("./utils/menu");
const { enableKeyboard, disableKeyboard, waitForKey, isBackKey, exitProcess } = require("./utils/keyboard");
const { colors } = require("./utils/colors");

const createEmptyProject = require("./templates/empty");
const createNodeProject = require("./templates/node");
const createExpressProject = require("./templates/express");
const createWebProject = require("./templates/web");
const createJavaScriptProject = require("./templates/javascript");
const createBoilerplateProject = require("./templates/boilerplate");
const createTypeScriptProject = require("./templates/typescript");
const stageProject = require("./utils/stageProject");
const getTemplateChoices = require("./utils/templateChoices");
const projectActions = require("./utils/projectActions");
const isProject = require("./utils/projectDetector");
const installDependencies = require("./utils/installDependencies");
const scanProjects = require("./utils/projectScanner");

function readJsonFile(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
}

function projectIdentities(projectPath) {
  const metadata = readJsonFile(path.join(projectPath, ".devtool.json"));
  const packageJson = readJsonFile(path.join(projectPath, "package.json"));
  return [metadata.name, packageJson.name, path.basename(projectPath)].filter((name) => typeof name === "string" && name.trim()).map((name) => name.trim().toLowerCase());
}

function getDanishDateTime() {
  return new Intl.DateTimeFormat("da-DK", {
    timeZone: "Europe/Copenhagen",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .replace(",", "");
}

async function getProjectName() {
  enableKeyboard();

  let value = "";
  let validationMessage = "";

  try {
    while (true) {
      renderFrame(() => {
        drawHeader("DEVTOOL", "Create a new project", false);

        drawSection("PROJECT NAME");
        writeLine("");

        writeLine(`  ${colors.gray}❯${colors.reset} ${value}${colors.brightCyan}▏${colors.reset}`);
        if (validationMessage) writeLine(`${colors.brightRed}  ⚠ ${validationMessage}${colors.reset}`);
        writeLine("");
        drawFooter("Type a name    Enter Continue    Esc Cancel");
      });

      const key = await waitForKey();

      if (key.name === "escape") {
        return null;
      }

      if (key.name === "return") {
        const projectName = value.trim();
        if (!projectName) {
          continue;
        }

        if (projectName === "." || projectName === ".." || /[\\/\0]/.test(projectName)) {
          validationMessage = "Use a folder name without slashes.";
          continue;
        }

        return projectName;
      }

      if (key.name === "backspace" || key.name === "\x7f") {
        value = value.slice(0, -1);
        validationMessage = "";
        continue;
      }

      if (typeof key.value === "string" && key.value.length === 1 && key.value >= " " && key.value !== "\x7f") {
        value += key.value;
        validationMessage = "";
      }
    }
  } finally {
    disableKeyboard();
  }
}

async function createProject() {
  const projectName = await getProjectName();

  if (!projectName) {
    return;
  }

  const config = loadConfig();

  const startLocations = {
    main: config.projectsLocation,
    last: config.lastProjectLocation,
    fixed: config.fixedProjectLocation,
  };
  const projectLocation = await chooseFolder(startLocations[config.creationLocation] || config.lastProjectLocation);

  if (!projectLocation) {
    return;
  }

  const projectPath = path.join(projectLocation, projectName);

  if (fs.existsSync(projectPath)) {
    console.clear();

    drawHeader("DEVTOOL", "Project already exists");

    error(`A project named "${projectName}" already exists.`);

    enableKeyboard();

    await waitForKey();

    disableKeyboard();

    return;
  }

  const templateChoices = getTemplateChoices();

  const templateResult = await selectMenu({
    title: "DEVTOOL",
    subtitle: "Create a new project",
    section: "TEMPLATES",
    choices: templateChoices,
    selectedIndex: Math.max(0, templateChoices.findIndex(({ value }) => value === config.favoriteTemplate)),
  });

  if (templateResult.action === "back") {
    return;
  }

  const template = templateResult.value;

  const generators = {
    empty: createEmptyProject,
    node: createNodeProject,
    typescript: createTypeScriptProject,
    express: createExpressProject,
    web: (folder) => createWebProject(folder, false),
    "web-scss": (folder) => createWebProject(folder, true),
    javascript: createJavaScriptProject,
    boilerplate: createBoilerplateProject,
  };

  const projectTypes = {
    empty: "empty",
    node: "node",
    typescript: "node",
    express: "node",
    web: "web",
    "web-scss": "web",
    javascript: "javascript",
    boilerplate: "boilerplate",
  };

  const runCommands = {
    empty: null,
    node: "npm start",
    typescript: "npm start",
    express: "npm start",
    web: null,
    "web-scss": "npm run build",
    javascript: null,
    boilerplate: null,
  };

  const devtoolConfig = {
    name: projectName,
    type: "project",
    template,
    projectType: projectTypes[template],
    created: getDanishDateTime(),
    run: runCommands[template],
  };

  try {
    stageProject(projectPath, (folder) => {
      generators[template](folder);
      fs.writeFileSync(path.join(folder, ".devtool.json"), JSON.stringify(devtoolConfig, null, 2) + "\n");
    });
  } catch (errorObject) {
    drawHeader("DEVTOOL", "Project creation failed");
    error(errorObject.message);
    enableKeyboard();
    try {
      await waitForKey();
    } finally {
      disableKeyboard();
    }
    return;
  }

  saveConfig({ ...loadConfig(), lastProjectLocation: projectLocation });

  const manifest = readJsonFile(path.join(projectPath, "package.json"));
  const hasDependencies = [manifest?.dependencies, manifest?.devDependencies, manifest?.optionalDependencies, manifest?.peerDependencies]
    .some((dependencies) => Object.keys(dependencies || {}).length > 0);
  let install = hasDependencies && config.installOnCreate === "always";

  if (hasDependencies && config.installOnCreate === "ask") {
    const answer = await selectMenu({
      title: "DEVTOOL",
      subtitle: projectName,
      section: "INSTALL DEPENDENCIES",
      choices: [
        { name: "Install now", value: true },
        { name: "Skip", value: false },
      ],
    });
    install = answer.value === true;
  }

  let installError;
  if (install) {
    drawHeader("DEVTOOL / INSTALL", projectName);
    installError = await installDependencies(projectPath);
  }

  console.clear();

  drawHeader("DEVTOOL", "Project created");

  console.log(`${colors.brightCyan}  PROJECT READY${colors.reset}`);
  console.log("");

  success(`Created ${projectName}`);
  if (installError) error(installError);
  else if (install) success("Dependencies installed.");

  console.log(`  Location: ${projectPath}`);

  enableKeyboard();

  await waitForKey();

  disableKeyboard();
}

async function listProjects() {
  disableKeyboard();

  console.clear();

  const { projectsLocation } = loadConfig();

  await browseProjects(projectsLocation);
}

async function importExistingProject() {
  const { projectsLocation } = loadConfig();
  const projectPath = await chooseFolder(projectsLocation);
  if (!projectPath) return;

  const metadataPath = path.join(projectPath, ".devtool.json");
  if (fs.existsSync(metadataPath)) {
    console.clear();
    drawHeader("DEVTOOL", "Import project");
    error("This folder is already registered as a DevTool project.");
    enableKeyboard();
    await waitForKey();
    disableKeyboard();
    return;
  }

  const packageJson = readJsonFile(path.join(projectPath, "package.json"));
  const candidateIdentities = new Set(projectIdentities(projectPath));
  const duplicates = scanProjects(projectsLocation)
    .filter((existingPath) => path.resolve(existingPath) !== path.resolve(projectPath))
    .filter((existingPath) => projectIdentities(existingPath).some((identity) => candidateIdentities.has(identity)));

  if (duplicates.length) {
    const duplicateList = duplicates.map((duplicatePath) => `  • ${duplicatePath}`).join("\n");
    console.clear();
    drawHeader("DEVTOOL", "Possible duplicate project");
    console.log(`  A project with a matching name or package name is already registered:\n\n${duplicateList}\n`);
    const decision = await selectMenu({
      title: "DEVTOOL",
      subtitle: "Possible duplicate project",
      section: "IMPORT THIS FOLDER ANYWAY?",
      choices: [
        { name: "Cancel import", icon: "⬅️", value: "cancel" },
        { name: "Import anyway", icon: "➕", value: "import" },
      ],
    });
    if (decision.action === "back" || decision.value !== "import") return;
  }

  const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const hasHtml = fs.existsSync(path.join(projectPath, "index.html")) || fs.existsSync(path.join(projectPath, "Index.html"));
  const projectType = dependencies.express ? "node" : packageJson.name ? "node" : hasHtml ? "web" : "project";
  const run = packageJson.scripts?.start ? "npm start" : packageJson.scripts?.dev ? "npm run dev" : null;
  const metadata = {
    name: path.basename(projectPath),
    type: "project",
    template: "imported",
    projectType,
    created: getDanishDateTime(),
    run,
  };
  fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2) + "\n");
  console.clear();
  drawHeader("DEVTOOL", "Project imported");
  success(`Imported ${metadata.name}`);
  console.log(`  Location: ${projectPath}`);
  enableKeyboard();
  await waitForKey();
  disableKeyboard();
}

async function main() {
  const config = loadConfig();

  if (process.argv[2] === "create") {
    await createProject();
    return;
  }

  if (process.argv[2] === "--help" || process.argv[2] === "-h") {
    console.log("");
    console.log("DEVTOOL");
    console.log("");
    console.log("Usage:");
    console.log("  devtool");
    console.log("  devtool create");
    console.log("");
    return;
  }

  if (process.argv[2]) {
    console.error(`Unknown command: ${process.argv[2]}`);

    process.exitCode = 1;
    return;
  }

  if (config.startupView === "projects") await listProjects();
  if (config.startupView === "recent") {
    const recent = config.recentProjects.find((projectPath) =>
      isProject(projectPath),
    );
    if (recent) await projectActions(recent);
    else await listProjects();
  }

  while (true) {
    const answer = await selectMenu({
      title: "DEVTOOL",
      subtitle: "Project Launcher",
      section: "QUICK ACTIONS",
      footer: "↑↓ Navigate    Enter Select    Ctrl+C Quit",
      choices: [
        {
          name: "Projects",
          icon: "📦",
          value: "list",
        },
        {
          name: "Create project",
          icon: "➕",
          value: "create",
        },
        {
          name: "Import existing project",
          icon: "📥",
          value: "import",
        },
        {
          name: "Settings",
          icon: "🔧",
          value: "settings",
        },
        {
          name: "Quit",
          icon: "❌",
          value: "exit",
        },
      ],
    });

    if (answer.action === "back") {
      continue;
    }

    if (answer.value === "create") {
      await createProject();
    }

    if (answer.value === "import") {
      await importExistingProject();
    }

    if (answer.value === "list") {
      await listProjects();
    }

    if (answer.value === "settings") {
      await openSettings();
    }

    if (answer.value === "exit") {
      disableKeyboard();

      console.clear();

      drawHeader("DEVTOOL", "Project Launcher");

      drawFooter("Goodbye");

      exitProcess(0);
    }
  }
}

main().catch((errorObject) => {
  if (errorObject.name === "ExitPromptError") {
    exitProcess(0);
  }

  console.error(errorObject.message);
  process.exitCode = 1;
});

const fs = require("fs");
const path = require("path");
const { input } = require("@inquirer/prompts");
const { execFile } = require("child_process");

const chooseFolder = require("./folderBrowser");
const { getRunChoices, runProject } = require("./projectRunner");
const publishProject = require("./publishProject");
const installDependencies = require("./installDependencies");
const openTerminal = require("./openTerminal");
const { loadConfig, saveConfig } = require("./config");
const { drawHeader, drawSection, success, error } = require("./ui");
const { enableKeyboard, disableKeyboard, clearScreen, waitForKey } = require("./keyboard");
const { drawKeybindings, renderMenu, moveSelection, isBackKey } = require("./menu");

function runCommand(file, args) {
  return new Promise((resolve) => {
    execFile(file, args, (errorObject) => resolve(errorObject || null));
  });
}

function getProjectConfig(projectPath) {
  const configPath = path.join(projectPath, ".devtool.json");

  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch {
    return null;
  }
}

function getLinkChoices(projectConfig) {
  if (!Array.isArray(projectConfig?.links)) return [];

  return projectConfig.links.flatMap((link) => {
    if (typeof link?.name !== "string" || !link.name.trim() || typeof link.url !== "string") return [];
    const url = URL.canParse(link.url) ? new URL(link.url) : null;
    if (!url || !["http:", "https:"].includes(url.protocol)) return [];

    return [{ name: link.name.trim(), icon: "🌐", value: "link", url: url.href }];
  });
}

async function openMenu(projectPath) {
  const config = loadConfig();
  const editors = {
    code: { name: "VS Code", executable: "code" },
    cursor: { name: "Cursor", executable: "cursor" },
    custom: { name: "custom editor", executable: config.customEditor },
  };
  const editor = config.editor === "custom" && config.customEditor
    ? editors.custom
    : config.editor === "cursor" ? editors.cursor : editors.code;
  const choices = [
    {
      name: editor.name,
      icon: "💻",
      value: "code",
    },
    {
      name: "Finder",
      icon: "📂",
      value: "finder",
    },
    {
      name: "Terminal",
      icon: "⌨️",
      value: "terminal",
    },
    ...getLinkChoices(getProjectConfig(projectPath)),
  ];

  let selectedIndex = 0;

  enableKeyboard();

  try {
    while (true) {
      renderMenu({
        title: "DEVTOOL / OPEN",
        subtitle: path.basename(projectPath),
        section: "OPEN PROJECT",
        choices,
        selectedIndex,
      });

      const key = await waitForKey();

      if (key.name === "up") {
        selectedIndex = moveSelection(selectedIndex, "up", choices.length);
        continue;
      }

      if (key.name === "down") {
        selectedIndex = moveSelection(selectedIndex, "down", choices.length);
        continue;
      }

      if (isBackKey(key)) {
        return;
      }

      if (key.name !== "return") {
        continue;
      }

      const selected = choices[selectedIndex];
      const choice = selected.value;

      disableKeyboard();

      if (choice === "code") {
        const errorObject = await runCommand(editor.executable, [projectPath]);
        if (errorObject) error(`Could not open ${editor.name}: ${errorObject.message}`);
        else success(`Opened project in ${editor.name}.`);

        await input({
          message: "Press Enter to continue",
        });
      }

      if (choice === "finder") {
        const errorObject = await runCommand("open", [projectPath]);
        if (errorObject) error(`Could not open Finder: ${errorObject.message}`);
        else success("Opened project in Finder.");

        await input({
          message: "Press Enter to continue",
        });
      }

      if (choice === "link") {
        const errorObject = await runCommand("open", [selected.url]);
        if (errorObject) error(`Could not open link: ${errorObject.message}`);
        else success(`Opened ${selected.name}.`);

        await input({ message: "Press Enter to continue" });
      }

      if (choice === "terminal") {
        try {
          const terminal = await openTerminal(projectPath);
          success(`Opened project in ${terminal}.`);
        } catch (errorObject) {
          error(`Could not open terminal: ${errorObject.message}`);
        }

        await input({ message: "Press Enter to continue" });
      }

      enableKeyboard();
    }
  } finally {
    disableKeyboard();
  }
}

async function runMenu(projectPath) {
  const hasPackage = fs.existsSync(path.join(projectPath, "package.json"));

  const choices = getRunChoices(projectPath, getProjectConfig(projectPath));

  if (!choices.length && !hasPackage) {
    choices.push({ name: "No run actions available", icon: "ℹ️" });
  }

  if (hasPackage) {
    choices.push({
      name: "Install dependencies",
      icon: "📥",
      value: "install",
    });
  }

  let selectedIndex = 0;

  enableKeyboard();

  try {
    while (true) {
      renderMenu({
        title: "DEVTOOL / RUN",
        subtitle: path.basename(projectPath),
        section: "PROJECT",
        choices,
        selectedIndex,
      });

      const key = await waitForKey();

      if (key.name === "up") {
        selectedIndex = moveSelection(selectedIndex, "up", choices.length);
        continue;
      }

      if (key.name === "down") {
        selectedIndex = moveSelection(selectedIndex, "down", choices.length);
        continue;
      }

      if (isBackKey(key)) {
        return;
      }

      if (key.name !== "return") {
        continue;
      }

      const choice = choices[selectedIndex];

      if (!choice.command && !choice.error && choice.value !== "install") continue;

      disableKeyboard();

      if (choice.command || choice.error) {
        if (choice.error) error(`Could not read package.json: ${choice.error}`);
        else await runProject(projectPath, choice.command);

        await input({
          message: "Press Enter to continue",
        });
      }

      if (choice.value === "install") {
        clearScreen();

        drawHeader("DEVTOOL / INSTALL", path.basename(projectPath));

        drawSection("INSTALLING DEPENDENCIES");
        console.log("");

        const installError = await installDependencies(projectPath);
        if (installError) error(installError);
        else success("Dependencies installed.");

        await input({
          message: "Press Enter to continue",
        });
      }

      enableKeyboard();
    }
  } finally {
    disableKeyboard();
  }
}

async function showProjectInfo(projectPath) {
  const config = getProjectConfig(projectPath);

  clearScreen();

  drawHeader("DEVTOOL / INFO", path.basename(projectPath));

  drawSection("PROJECT INFORMATION");
  console.log("");

  console.log(`  Name       ${config?.name || path.basename(projectPath)}`);
  if (typeof config?.description === "string" && config.description.trim()) {
    console.log(`  Description  ${config.description.trim()}`);
  }
  console.log(`  Type       ${config?.projectType || "unknown"}`);
  console.log(`  Template   ${config?.template || "unknown"}`);
  console.log(`  Created    ${config?.created || "unknown"}`);
  console.log(`  Run        ${config?.run || "none"}`);

  console.log("");
  console.log(`  Path       ${projectPath}`);

  drawKeybindings("Enter Continue    Q Back");

  await waitForKey();
}

async function renameProject(projectPath) {
  disableKeyboard();

  const oldName = path.basename(projectPath);

  clearScreen();

  drawHeader("DEVTOOL / RENAME", oldName);

  const newName = (
    await input({
      message: "New project name:",
      default: oldName,
    })
  ).trim();

  if (!newName || newName === oldName) {
    enableKeyboard();
    return projectPath;
  }

  if (newName === "." || newName === ".." || /[\\/\0]/.test(newName)) {
    error("Use a project name without slashes.");
    await input({ message: "Press Enter to continue" });
    enableKeyboard();
    return projectPath;
  }

  const newPath = path.join(path.dirname(projectPath), newName);

  if (fs.existsSync(newPath)) {
    error(`A project named "${newName}" already exists.`);

    await input({
      message: "Press Enter to continue",
    });

    enableKeyboard();

    return projectPath;
  }

  fs.renameSync(projectPath, newPath);

  const configPath = path.join(newPath, ".devtool.json");

  if (fs.existsSync(configPath)) {
    const config = getProjectConfig(newPath);

    if (config) {
      config.name = newName;

      fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n");
    }
  }

  const packagePath = path.join(newPath, "package.json");
  if (fs.existsSync(packagePath)) {
    try {
      const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
      packageJson.name =
        newName
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "") || "project";
      fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + "\n");
    } catch {}
  }

  success(`Renamed ${oldName} to ${newName}.`);

  await input({
    message: "Press Enter to continue",
  });

  enableKeyboard();

  return newPath;
}

async function moveProject(projectPath) {
  disableKeyboard();

  clearScreen();

  drawHeader("DEVTOOL / MOVE", path.basename(projectPath));

  const config = loadConfig();

  const destination = await chooseFolder(config.projectsLocation);

  if (!destination) {
    enableKeyboard();
    return projectPath;
  }

  const newPath = path.join(destination, path.basename(projectPath));

  if (fs.existsSync(newPath)) {
    error("A project with this name already exists there.");

    await input({
      message: "Press Enter to continue",
    });

    enableKeyboard();

    return projectPath;
  }

  fs.renameSync(projectPath, newPath);

  success(`Moved ${path.basename(projectPath)}.`);

  await input({
    message: "Press Enter to continue",
  });

  enableKeyboard();

  return newPath;
}

async function deleteProject(projectPath) {
  disableKeyboard();

  clearScreen();

  drawHeader("DEVTOOL / DELETE", path.basename(projectPath));

  error("This will permanently delete the project.");

  console.log("");

  const confirmation = await input({
    message: "Are you sure you want to delete this project? (y/N)",
    default: "N",
    validate: (value) => {
      const answer = value.trim().toLowerCase();

      if (answer === "y" || answer === "n" || answer === "") {
        return true;
      }

      return "Please enter y or n.";
    },
  });

  if (confirmation.trim().toLowerCase() !== "y") {
    enableKeyboard();
    return false;
  }

  fs.rmSync(projectPath, {
    recursive: true,
    force: true,
  });

  success(`Deleted ${path.basename(projectPath)}.`);

  await input({
    message: "Press Enter to continue",
  });

  enableKeyboard();

  return true;
}

async function setPreviewPort(projectPath) {
  const configPath = path.join(projectPath, ".devtool.json");

  try {
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error("Expected a JSON object in .devtool.json.");
    }

    const value = (await input({
      message: "Preview port (0 selects an available port)",
      default: String(config.previewPort || 0),
      validate: (value) => {
        const port = value.trim();
        return (/^\d+$/.test(port) && Number(port) <= 65535)
          || "Enter a port from 0 to 65535.";
      },
    })).trim();

    if (Number(value)) config.previewPort = Number(value);
    else delete config.previewPort;
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n");
    success(Number(value) ? `Preview port set to ${Number(value)}.` : "Preview uses an available port.");
  } catch (errorObject) {
    if (errorObject.name === "ExitPromptError") return;
    error(`Could not set preview port: ${errorObject.message}`);
  }
  await input({ message: "Press Enter to continue" });
}

async function manageMenu(projectPath) {
  const choices = [
    {
      name: "Project information",
      icon: "ℹ️",
      value: "info",
    },
    {
      name: "Preview port",
      icon: "🌐",
      value: "port",
    },
    {
      name: "Rename project",
      icon: "✏️",
      value: "rename",
    },
    {
      name: "Move project",
      icon: "🔧",
      value: "move",
    },
    {
      name: "Delete project",
      icon: "🗑️",
      value: "delete",
    },
  ];

  let selectedIndex = 0;

  enableKeyboard();

  try {
    while (true) {
      renderMenu({
        title: "DEVTOOL / MANAGE",
        subtitle: path.basename(projectPath),
        section: "MANAGEMENT",
        choices,
        selectedIndex,
      });

      const key = await waitForKey();

      if (key.name === "up") {
        selectedIndex = moveSelection(selectedIndex, "up", choices.length);
        continue;
      }

      if (key.name === "down") {
        selectedIndex = moveSelection(selectedIndex, "down", choices.length);
        continue;
      }

      if (isBackKey(key)) {
        return {
          path: projectPath,
          deleted: false,
        };
      }

      if (key.name !== "return") {
        continue;
      }

      const choice = choices[selectedIndex].value;

      if (choice === "info") {
        await showProjectInfo(projectPath);
      }

      if (choice === "port") {
        disableKeyboard();
        await setPreviewPort(projectPath);
        enableKeyboard();
      }

      if (choice === "rename") {
        projectPath = await renameProject(projectPath);
      }

      if (choice === "move") {
        projectPath = await moveProject(projectPath);
      }

      if (choice === "delete") {
        const deleted = await deleteProject(projectPath);

        if (deleted) {
          return {
            path: projectPath,
            deleted: true,
          };
        }
      }
    }
  } finally {
    disableKeyboard();
  }
}

function updateRecentProjects(projectPath, previousPath = projectPath) {
  const config = loadConfig();
  const recent = config.recentProjects.filter((item) => item !== previousPath && item !== projectPath);
  if (projectPath) recent.unshift(projectPath);
  if (JSON.stringify(recent) !== JSON.stringify(config.recentProjects)) {
    saveConfig({ ...config, recentProjects: recent });
  }
}

async function projectActions(projectPath) {
  updateRecentProjects(projectPath);
  const choices = [
    {
      name: "Open",
      icon: "📂",
      value: "open",
    },
    {
      name: "Run",
      icon: "🚀",
      value: "run",
    },
    {
      name: "Publish on GitHub",
      icon: "🌐",
      value: "publish",
    },
    {
      name: "Manage",
      icon: "🔧",
      value: "manage",
    },
  ];

  let selectedIndex = 0;

  enableKeyboard();

  try {
    while (true) {
      renderMenu({
        title: "DEVTOOL / PROJECT",
        subtitle: path.basename(projectPath),
        section: "ACTIONS",
        choices,
        selectedIndex,
      });

      const key = await waitForKey();

      if (key.name === "up") {
        selectedIndex = moveSelection(selectedIndex, "up", choices.length);
        continue;
      }

      if (key.name === "down") {
        selectedIndex = moveSelection(selectedIndex, "down", choices.length);
        continue;
      }

      if (isBackKey(key)) {
        return;
      }

      if (key.name !== "return") {
        continue;
      }

      const choice = choices[selectedIndex].value;

      if (choice === "open") {
        await openMenu(projectPath);
        enableKeyboard();
      }

      if (choice === "run") {
        await runMenu(projectPath);
        enableKeyboard();
      }

      if (choice === "publish") {
        disableKeyboard();
        await publishProject(projectPath, getProjectConfig(projectPath));
        enableKeyboard();
      }

      if (choice === "manage") {
        const result = await manageMenu(projectPath);

        if (result.deleted) {
          updateRecentProjects(null, projectPath);
          return;
        }

        if (result.path !== projectPath) updateRecentProjects(result.path, projectPath);
        projectPath = result.path;

        enableKeyboard();
      }
    }
  } finally {
    disableKeyboard();
  }
}

module.exports = projectActions;

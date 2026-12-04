const { renderFrame, writeLine } = require("./terminalFrame");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { input } = require("@inquirer/prompts");

const { drawHeader, drawSection, info } = require("./ui");
const { colors } = require("./colors");
const { enableKeyboard, disableKeyboard, waitForKey } = require("./keyboard");
const { drawKeybindings, getKeybindingLines, renderChoiceList, moveSelection, isBackKey } = require("./menu");
const isProject = require("./projectDetector");

function renderFolderList(currentPath, entries, choices, selectedIndex) {
  const location = path.relative(process.env.HOME || "", currentPath) || currentPath;
  renderFrame(() => {
    drawHeader("DEVTOOL / LOCATION", location, false);
    const folderChoices = choices.slice(0, entries.length);
    const actionChoices = choices.slice(entries.length);
    const footer = "↑↓ Move    Enter Open or choose    Q Cancel";
    const rows = process.stdout.rows || 24;
    const compact = rows < 18;
    const headerRows = compact ? 2 : 8;
    const reservedRows = headerRows + actionChoices.length + (compact ? 6 : 7) + getKeybindingLines(footer).length;

    renderChoiceList({
      section: `FOLDERS · ${entries.length}`,
      choices: folderChoices,
      selectedIndex: selectedIndex < entries.length ? selectedIndex : -1,
      emptyMessage: "No folders here. Use the actions below to continue.",
      fillHeight: false,
      maxVisibleChoices: Math.max(1, rows - reservedRows),
    });

    if (!compact) writeLine("");
    renderChoiceList({
      section: "ACTIONS",
      choices: actionChoices,
      selectedIndex: selectedIndex >= entries.length ? selectedIndex - entries.length : -1,
      fillHeight: false,
    });

    drawKeybindings(footer);
  });
}

async function chooseFolder(startPath) {
  let currentPath = startPath;
  try {
    if (!fs.statSync(currentPath).isDirectory()) currentPath = os.homedir();
  } catch {
    currentPath = os.homedir();
  }

  enableKeyboard();

  try {
    while (true) {
      const entries = fs
        .readdirSync(currentPath, {
          withFileTypes: true,
        })
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, {
            sensitivity: "base",
          }),
        );

      const choices = entries.map((entry) => {
        const entryPath = path.join(currentPath, entry.name);
        const project = isProject(entryPath);
        return {
          name: entry.name,
          icon: project ? "📦" : "📁",
          meta: project ? "Project" : "Folder",
          value: { type: "folder", path: entryPath },
        };
      });

      choices.push({
        name: "Select this folder",
        icon: "✔",
        iconColor: colors.brightGreen,
        value: {
          type: "select",
          path: currentPath,
        },
      });

      choices.push({
        name: "Create a new folder here",
        icon: "＋",
        iconColor: colors.brightYellow,
        value: { type: "create", path: currentPath },
      });

      if (currentPath !== path.parse(currentPath).root) {
        choices.push({
          name: "Parent folder",
          icon: "↰",
          iconColor: colors.brightPurple,
          value: {
            type: "parent",
            path: path.dirname(currentPath),
          },
        });
      }

      let selectedIndex = 0;

      while (true) {
        renderFolderList(currentPath, entries, choices, selectedIndex);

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
          return null;
        }

        if (key.name === "return") {
          const selected = choices[selectedIndex];

          if (selected.value.type === "select") {
            return selected.value.path;
          }

          if (selected.value.type === "create") {
            disableKeyboard();
            drawHeader("DEVTOOL / NEW FOLDER", "Choose a name for the folder");
            drawSection("LOCATION");
            info(currentPath);
            writeLine("");
            drawSection("FOLDER NAME");
            writeLine("");
            const folderName = (await input({ message: "Name:" })).trim();
            if (folderName && folderName !== "." && folderName !== ".." && !folderName.includes(path.sep)) {
              const newPath = path.join(currentPath, folderName);
              if (!fs.existsSync(newPath)) fs.mkdirSync(newPath);
            }
            enableKeyboard();
            break;
          }

          if (selected.value.type === "parent") {
            currentPath = selected.value.path;

            break;
          }

          if (selected.value.type === "folder") {
            currentPath = selected.value.path;

            break;
          }
        }
      }
    }
  } finally {
    disableKeyboard();
  }
}

module.exports = chooseFolder;

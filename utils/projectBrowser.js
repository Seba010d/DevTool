const { renderFrame, writeLine } = require("./terminalFrame");
const fs = require("fs");
const path = require("path");
const { input } = require("@inquirer/prompts");

const isProject = require("./projectDetector");
const scanProjects = require("./projectScanner");
const { loadConfig } = require("./config");
const projectActions = require("./projectActions");
const { drawHeader, drawSection, drawInfoPanel, getWidth, truncateText, info, error } = require("./ui");
const { colors } = require("./colors");
const { enableKeyboard, disableKeyboard, clearScreen, waitForKey } = require("./keyboard");
const { drawKeybindings, getKeybindingLines, renderChoiceList, moveSelection, isBackKey } = require("./menu");

function loadProjectConfig(projectPath) {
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

function getProjectType(projectPath, config = loadProjectConfig(projectPath)) {

  if (!config) {
    return null;
  }

  switch (config.projectType) {
    case "node":
      return "Node.js";

    case "express":
      return "Node.js";

    case "web":
      return "Web";

    case "javascript":
      return "JavaScript";

    case "boilerplate":
      return "Project";

    case "empty":
      return "Project";

    default:
      return "Project";
  }
}

function sortEntries(entries) {
  const { projectSort, recentProjects } = loadConfig();
  const order = new Map(recentProjects.map((projectPath, index) => [projectPath, index]));
  const rank = (entry) => entry.type === "project" ? (order.get(entry.path) ?? order.size) : order.size;

  return entries.sort((a, b) => {
    const byName = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    return projectSort === "recent" ? rank(a) - rank(b) || byName : byName;
  });
}

function getEntries(currentPath) {
  const entries = fs
    .readdirSync(currentPath, {
      withFileTypes: true,
    })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => {
      const entryPath = path.join(currentPath, entry.name);

      const project = isProject(entryPath);

      return {
        name: entry.name,
        path: entryPath,
        type: project ? "project" : "folder",
        icon: project ? "📦" : "📁",
        projectType: project ? getProjectType(entryPath) : null,
      };
    });

  return sortEntries(entries);
}

function getTags(config) {
  return Array.isArray(config?.tags)
    ? config.tags.filter((tag) => typeof tag === "string" && tag.trim()).map((tag) => tag.trim())
    : [];
}

function getProjectDetailFields(entry) {
  if (!entry) return [];

  if (entry.type === "project") {
    const config = loadProjectConfig(entry.path);
    const tags = getTags(config);
    return [
      ["Name", entry.name],
      ...(typeof config?.description === "string" && config.description.trim() ? [["Description", config.description.trim()]] : []),
      ...(tags.length ? [["Tags", tags.join(", ")]] : []),
      ["Type", entry.projectType || "Project"],
      ["Template", config?.template || "Imported or unspecified"],
      ["Run command", config?.run || "Not set"],
      ["Location", entry.path],
    ];
  }

  let children = [];
  try {
    children = getEntries(entry.path);
  } catch {}
  const projects = children.filter((child) => child.type === "project").length;
  return [
    ["Kind", "Folder"],
    ["Projects", String(projects)],
    ["Subfolders", String(children.length - projects)],
    ["Location", entry.path],
  ];
}

const detailFields = 7;
const detailRows = detailFields + 3;

function renderProjectDetails(entry, currentPath) {
  writeLine("");
  if (!entry) {
    drawInfoPanel(
      "FOLDER DETAILS",
      [
        ["Status", "No projects or folders here yet"],
        ["Next", "Create a project from the main menu"],
        ["Location", currentPath],
      ],
      detailFields,
    );
    return;
  }

  drawInfoPanel(entry.type === "project" ? "SELECTED PROJECT" : "SELECTED FOLDER", getProjectDetailFields(entry), detailFields);
}

function renderBreadcrumb(startPath, currentPath) {
  const relativePath = path.relative(startPath, currentPath);
  const breadcrumb = ["Projects", ...(relativePath ? relativePath.split(path.sep) : [])].join("  ›  ");
  writeLine(`  ${colors.gray}LOCATION${colors.reset} ${colors.brightCyan}${truncateText(breadcrumb, getWidth() - 13)}${colors.reset}`);
}

function renderProjectList(startPath, currentPath, entries, selectedIndex) {
  renderFrame(() => {
    drawHeader("DEVTOOL", "Projects", false);
    renderBreadcrumb(startPath, currentPath);
    const projectCount = entries.filter((entry) => entry.type === "project").length;
    const folderCount = entries.length - projectCount;
    const footer = "↑↓ Move    Enter Open    / Search    Q Back";
    const rows = process.stdout.rows || 24;
    const compact = rows < 24 || loadConfig().compactMenus;
    const footerRows = 1 + getKeybindingLines(footer).length;
    renderChoiceList({
      section: `PROJECTS · ${projectCount} PROJECTS · ${folderCount} FOLDERS`,
      choices: entries.map((entry) => ({ name: entry.name, icon: entry.icon, meta: entry.projectType || (entry.type === "folder" ? "Folder" : "Project"), value: entry.path })),
      selectedIndex,
      emptyMessage: "Nothing here yet. Create a project from the main menu.",
      maxVisibleChoices: Math.max(1, rows - 6 - footerRows - (compact ? 0 : detailRows)),
    });
    if (!compact) renderProjectDetails(entries[selectedIndex], currentPath);

    drawKeybindings(footer);
  });
}

async function searchProjects(startPath) {
  disableKeyboard();

  clearScreen();

  drawHeader("DEVTOOL", "Search projects");

  drawSection("SEARCH");
  writeLine("");

  const query = (
    await input({
      message: "Project name, type, tag, or description:",
    })
  )
    .trim()
    .toLowerCase();

  if (!query) {
    enableKeyboard();
    return;
  }

  const matches = scanProjects(startPath).filter((projectPath) => {
    const config = loadProjectConfig(projectPath);
    const searchable = [
      path.basename(projectPath),
      getProjectType(projectPath, config) || "Project",
      config?.description,
      ...getTags(config),
    ];
    return searchable.some((value) => typeof value === "string" && value.toLowerCase().includes(query));
  });

  if (!matches.length) {
    clearScreen();

    drawHeader("DEVTOOL", "Search");

    info(`No projects matching "${query}" were found.`);

    writeLine("");
    console.log("  Press any key to continue...");

    enableKeyboard();

    await waitForKey();

    return;
  }

  const entries = sortEntries(matches.map((projectPath) => ({
    name: path.basename(projectPath),
    path: projectPath,
    type: "project",
    icon: "📦",
    projectType: getProjectType(projectPath),
  })));

  enableKeyboard();

  let selectedIndex = 0;

  while (true) {
    renderFrame(() => {
      const footer = "↑↓ Move    Enter Open    Q Back";
      const rows = process.stdout.rows || 24;
      const compact = rows < 24 || loadConfig().compactMenus;
      const footerRows = 1 + getKeybindingLines(footer).length;
      drawHeader("DEVTOOL", "Search", false);
      renderChoiceList({
        section: `RESULTS · "${query}"`,
        choices: entries.map((entry) => ({ name: entry.name, icon: entry.icon, meta: entry.projectType || "Project", value: entry.path })),
        selectedIndex,
        maxVisibleChoices: Math.max(1, rows - 5 - footerRows - (compact ? 0 : detailRows)),
      });
      if (!compact) renderProjectDetails(entries[selectedIndex], startPath);

      drawKeybindings(footer);
    });

    const key = await waitForKey();

    if (key.name === "up") {
      selectedIndex = moveSelection(selectedIndex, "up", entries.length);

      continue;
    }

    if (key.name === "down") {
      selectedIndex = moveSelection(selectedIndex, "down", entries.length);

      continue;
    }

    if (isBackKey(key)) {
      return;
    }

    if (key.name === "return") {
      disableKeyboard();

      await projectActions(entries[selectedIndex].path);

      enableKeyboard();

      return;
    }
  }
}

async function browseProjects(startPath) {
  let currentPath = startPath;

  enableKeyboard();

  try {
    while (true) {
      let entries;
      try {
        entries = getEntries(currentPath);
      } catch (errorObject) {
        clearScreen();
        drawHeader("DEVTOOL", "Projects unavailable");
        error(`Could not read ${currentPath}: ${errorObject.message}`);
        drawKeybindings("Press any key to return");
        await waitForKey();
        return;
      }

      let selectedIndex = 0;

      while (true) {
        renderProjectList(startPath, currentPath, entries, selectedIndex);

        const key = await waitForKey();

        if (key.name === "up") {
          selectedIndex = moveSelection(selectedIndex, "up", entries.length);

          continue;
        }

        if (key.name === "down") {
          selectedIndex = moveSelection(selectedIndex, "down", entries.length);

          continue;
        }

        if (isBackKey(key)) {
          if (currentPath === startPath) {
            return;
          }

          currentPath = path.dirname(currentPath);

          break;
        }

        if (key.name === "return") {
          if (!entries.length) {
            continue;
          }

          const selected = entries[selectedIndex];

          if (selected.type === "project") {
            disableKeyboard();

            await projectActions(selected.path);

            enableKeyboard();

            break;
          }

          if (selected.type === "folder") {
            currentPath = selected.path;
            break;
          }
        }

        if (key.name === "/") {
          await searchProjects(startPath);

          enableKeyboard();

          break;
        }
      }
    }
  } finally {
    disableKeyboard();
  }
}

module.exports = browseProjects;

const fs = require("fs");
const os = require("os");
const path = require("path");
const { themes, applyTheme } = require("./colors");

const userConfigPath = path.join(os.homedir(), ".config", "devtool", "config.json");

const defaultConfigPath = path.join(__dirname, "..", "config", "config.json");

function expandHome(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  if (value === "~") {
    return os.homedir();
  }

  if (value.startsWith(`~${path.sep}`)) {
    return path.join(os.homedir(), value.slice(2));
  }

  return path.resolve(value);
}

function getDefaultProjectLocation() {
  const projectsPath = path.join(os.homedir(), "Github");

  return fs.existsSync(projectsPath) ? projectsPath : os.homedir();
}

function getDefaultConfig() {
  const projectsLocation = getDefaultProjectLocation();

  return {
    projectsLocation,
    lastProjectLocation: projectsLocation,
    theme: "ocean",
    editor: "code",
    customEditor: "",
    creationLocation: "last",
    fixedProjectLocation: "",
    projectSort: "name",
    favoriteTemplate: "empty",
    installOnCreate: "skip",
    openPreviewBrowser: true,
    terminal: "terminal",
    startupView: "menu",
    showIcons: true,
    compactMenus: false,
    recentProjects: [],
  };
}

function loadConfig() {
  let config = {};

  try {
    const configPath = fs.existsSync(userConfigPath) ? userConfigPath : defaultConfigPath;

    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch {
    config = {};
  }

  const projectsLocation = expandHome(config.projectsLocation) || getDefaultProjectLocation();

  const lastProjectLocation = expandHome(config.lastProjectLocation) || projectsLocation;
  const theme = Object.prototype.hasOwnProperty.call(themes, config.theme) ? config.theme : "ocean";
  applyTheme(theme);

  return {
    ...getDefaultConfig(),
    ...config,
    projectsLocation,
    lastProjectLocation,
    theme,
    recentProjects: Array.isArray(config.recentProjects) ? config.recentProjects.filter((item) => typeof item === "string" && path.isAbsolute(item)) : [],
  };
}

function saveConfig(config) {
  fs.mkdirSync(path.dirname(userConfigPath), {
    recursive: true,
  });

  const projectsLocation = expandHome(config.projectsLocation) || getDefaultProjectLocation();

  const lastProjectLocation = expandHome(config.lastProjectLocation) || projectsLocation;
  const theme = Object.prototype.hasOwnProperty.call(themes, config.theme) ? config.theme : "ocean";
  applyTheme(theme);

  const savedConfig = {
    ...config,
    projectsLocation,
    lastProjectLocation,
    theme,
  };

  fs.writeFileSync(userConfigPath, JSON.stringify(savedConfig, null, 2) + "\n");
}

function resetConfig() {
  saveConfig(getDefaultConfig());
}

module.exports = {
  loadConfig,
  saveConfig,
  resetConfig,
};

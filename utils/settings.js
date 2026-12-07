const { input } = require("@inquirer/prompts");
const { loadConfig, saveConfig, resetConfig } = require("./config");
const { themes } = require("./colors");
const chooseFolder = require("./folderBrowser");
const getTemplateChoices = require("./templateChoices");
const { selectMenu } = require("./menu");

const title = "DEVTOOL / SETTINGS";
const toggle = [[true, "On"], [false, "Off"]];

function getSettings(config) {
  return [
    { key: "projectsLocation", name: "Projects location", folder: true },
    { key: "lastProjectLocation", name: "Last project location", folder: true },
    {
      key: "creationLocation", name: "Start location for new projects",
      options: [["main", "Projects folder"], ["last", "Last used folder"], ["fixed", "Fixed folder"]],
    },
    { key: "fixedProjectLocation", name: "Fixed folder for new projects", folder: true },
    {
      key: "editor", name: "Default editor",
      options: [["code", "VS Code"], ["cursor", "Cursor"], ["custom", "Custom command"]],
    },
    {
      key: "projectSort", name: "Project sorting",
      options: [["name", "Alphabetical"], ["recent", "Recently opened"]],
    },
    {
      key: "favoriteTemplate", name: "Favorite template",
      options: getTemplateChoices().map(({ value, name }) => [value, name]),
    },
    {
      key: "installOnCreate", name: "Install dependencies on creation",
      options: [["skip", "Skip"], ["ask", "Ask each time"], ["always", "Install automatically"]],
    },
    { key: "openPreviewBrowser", name: "Open browser for previews", options: toggle },
    {
      key: "terminal", name: "Terminal application",
      options: [["terminal", "macOS Terminal"], ["iterm", "iTerm2"]],
    },
    {
      key: "startupView", name: "Startup view",
      options: [["menu", "Main menu"], ["projects", "Project list"], ["recent", "Last opened project"]],
    },
    {
      key: "theme", name: "Color theme",
      options: Object.entries(themes).map(([value, theme]) => [value, theme.name]),
    },
    { key: "showIcons", name: "Show menu emojis", options: toggle },
    { key: "compactMenus", name: "Compact menus", options: toggle },
  ].map((setting) => {
    const current = config[setting.key];
    const label = setting.options?.find(([value]) => value === current)?.[1];
    return { ...setting, meta: label || current || "Unset" };
  });
}

async function openSettings() {
  let selectedIndex = 0;

  while (true) {
    const config = loadConfig();
    const settings = getSettings(config);
    const choices = settings.map(({ key, name, meta }) => ({ name, meta, value: key }));
    choices.push({ name: "Reset settings", value: "reset" });

    const selection = await selectMenu({ title, section: "SETTINGS", choices, selectedIndex });
    if (selection.action === "back") return;
    selectedIndex = choices.findIndex(({ value }) => value === selection.value);

    if (selection.value === "reset") {
      const confirmation = await selectMenu({
        title, section: "RESET SETTINGS",
        choices: [{ name: "Cancel", value: false }, { name: "Reset settings", value: true }],
      });
      if (confirmation.value === true) resetConfig();
      continue;
    }

    const setting = settings[selectedIndex];

    if (setting.folder) {
      const folder = await chooseFolder(config[setting.key] || config.projectsLocation);
      if (folder) saveConfig({ ...loadConfig(), [setting.key]: folder });
      continue;
    }

    const result = await selectMenu({
      title, section: setting.name,
      selectedIndex: Math.max(0, setting.options.findIndex(([value]) => value === config[setting.key])),
      choices: setting.options.map(([value, name]) => ({ name, value })),
    });
    if (result.action === "back") continue;

    const updates = { [setting.key]: result.value };
    if (setting.key === "editor" && result.value === "custom") {
      updates.customEditor = (await input({
        message: "Editor executable or full path",
        default: config.customEditor || undefined,
        validate: (value) => Boolean(value.trim()) || "Enter an executable name or path.",
      })).trim();
    }
    saveConfig({ ...loadConfig(), ...updates });
  }
}

module.exports = openSettings;

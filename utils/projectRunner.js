const fs = require("fs");
const path = require("path");
const openTerminal = require("./openTerminal");
const { success, error } = require("./ui");

async function runProject(projectPath) {
  const packagePath = path.join(projectPath, "package.json");
  const devtoolPath = path.join(projectPath, ".devtool.json");

  if (!fs.existsSync(packagePath)) {
    error("No package.json found.");
    return;
  }

  let packageJson;
  try {
    packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  } catch (errorObject) {
    error(`Could not read package.json: ${errorObject.message}`);
    return;
  }

  let devtoolConfig = {};

  if (fs.existsSync(devtoolPath)) {
    try {
      devtoolConfig = JSON.parse(fs.readFileSync(devtoolPath, "utf8"));
    } catch {
      devtoolConfig = {};
    }
  }

  const runCommand = devtoolConfig?.run || (packageJson?.scripts?.start ? "npm start" : null);

  if (typeof runCommand !== "string" || !runCommand.trim()) {
    error("No run command found.");
    return;
  }

  const projectName = packageJson?.name || path.basename(projectPath);

  try {
    await openTerminal(projectPath, runCommand);
    success(`Started ${projectName}.`);
  } catch (errorObject) {
    error(`Could not start ${projectName}: ${errorObject.message}`);
  }
}

module.exports = runProject;

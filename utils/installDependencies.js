const { spawn } = require("node:child_process");

function installDependencies(projectPath) {
  return new Promise((resolve) => {
    const child = spawn("npm", ["install"], { cwd: projectPath, stdio: "inherit" });

    child.once("error", (error) => resolve(`Could not start npm: ${error.message}`));
    child.once("close", (code, signal) => {
      if (code === 0) resolve(null);
      else resolve(`npm install failed (${signal || `exit code ${code}`}).`);
    });
  });
}

module.exports = installDependencies;

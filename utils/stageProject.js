const fs = require("node:fs");
const path = require("node:path");

function stageProject(projectPath, generate) {
  const stagingRoot = fs.mkdtempSync(path.join(path.dirname(projectPath), ".devtool-"));
  const stagedPath = path.join(stagingRoot, path.basename(projectPath));

  try {
    fs.mkdirSync(stagedPath);
    generate(stagedPath);

    // Reserve the destination exclusively before publishing the finished project.
    fs.mkdirSync(projectPath);
    try {
      fs.renameSync(stagedPath, projectPath);
    } catch (error) {
      fs.rmdirSync(projectPath);
      throw error;
    }
  } finally {
    fs.rmSync(stagingRoot, { recursive: true, force: true });
  }
}

module.exports = stageProject;

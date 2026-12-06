const fs = require("fs");
const path = require("path");

function createBoilerplateProject(projectPath) {
  const templatePath = path.join(__dirname, "boilerplate-files");
  fs.cpSync(templatePath, projectPath, { recursive: true });

  // npm omits .gitignore from the DevTool package.
  fs.renameSync(path.join(projectPath, "gitignore"), path.join(projectPath, ".gitignore"));

  console.log("Boilerplate project created.");
}

module.exports = createBoilerplateProject;

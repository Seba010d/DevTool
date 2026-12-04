const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

const script = `
on run argv
  set shellCommand to "cd -- " & quoted form of (item 1 of argv)
  if (count of argv) is 2 then
    set shellCommand to shellCommand & " && /bin/zsh -lc " & quoted form of (item 2 of argv)
  end if
  tell application "Terminal"
    activate
    do script shellCommand
  end tell
end run
`;

async function openTerminal(projectPath, command) {
  const args = ["-e", script, projectPath];
  if (command !== undefined) args.push(command);

  await execFileAsync("osascript", args);
}

module.exports = openTerminal;

const { execFile } = require("child_process");
const { promisify } = require("util");
const { loadConfig } = require("./config");

const execFileAsync = promisify(execFile);

const commandScript = `
on run argv
  set shellCommand to "cd -- " & quoted form of (item 1 of argv)
  if (count of argv) is 2 then
    set shellCommand to shellCommand & " && /bin/zsh -lc " & quoted form of (item 2 of argv)
  end if
`;

const terminalScripts = {
  terminal: `
  tell application "Terminal"
    activate
    do script shellCommand
  end tell
end run
`,
  iterm: `
  tell application "iTerm2"
    activate
    set projectWindow to (create window with default profile)
    tell current session of projectWindow to write text shellCommand
  end tell
end run
`,
};

async function openTerminal(projectPath, command) {
  const useITerm = loadConfig().terminal === "iterm";
  const script = commandScript + (useITerm ? terminalScripts.iterm : terminalScripts.terminal);
  const args = ["-e", script, projectPath];
  if (command !== undefined) args.push(command);

  await execFileAsync("osascript", args);
  return useITerm ? "iTerm2" : "Terminal";
}

module.exports = openTerminal;

const readline = require("node:readline");

readline.emitKeypressEvents(process.stdin, { escapeCodeTimeout: 40 });

let rawModeEnabled = false;
let resolveKey;
const pendingKeys = [];

function queueKey(key) {
  if (resolveKey) {
    const resolve = resolveKey;
    resolveKey = undefined;
    resolve(key);
  } else {
    pendingKeys.push(key);
  }
}

function onKeypress(value, key) {
  if (key.ctrl && key.name === "c") {
    exitProcess(130);
  }

  queueKey({
    name: key.name === "enter" ? "return" : key.name || value,
    value: key.ctrl || key.meta ? undefined : value,
  });
}

function enableKeyboard() {
  if (rawModeEnabled) return;

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }

  process.stdin.on("keypress", onKeypress);
  process.stdin.resume();
  process.stdout.write("\x1b[?25l");

  rawModeEnabled = true;
}

function disableKeyboard() {
  if (!rawModeEnabled) return;

  process.stdin.off("keypress", onKeypress);
  pendingKeys.length = 0;

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
  }

  process.stdin.pause();
  process.stdout.write("\x1b[?25h");

  rawModeEnabled = false;
}

function clearScreen() {
  process.stdout.write("\x1b[2J\x1b[H");
}

function waitForKey() {
  if (pendingKeys.length) return Promise.resolve(pendingKeys.shift());

  return new Promise((resolve) => {
    resolveKey = resolve;
  });
}

function exitProcess(code = 0) {
  disableKeyboard();
  process.exit(code);
}

module.exports = {
  enableKeyboard,
  disableKeyboard,
  clearScreen,
  waitForKey,
  exitProcess,
};

let frameLines;

function writeLine(value = "") {
  if (frameLines) {
    frameLines.push(value);
  } else {
    console.log(value);
  }
}

function renderFrame(draw) {
  const lines = [];
  frameLines = lines;
  try {
    draw();
  } finally {
    frameLines = undefined;
  }

  // Clear each line as it is replaced and avoid a newline that scrolls the screen.
  process.stdout.write("\x1b[H\x1b[2K" + lines.join("\n\x1b[2K") + "\x1b[J");
}

module.exports = { renderFrame, writeLine };

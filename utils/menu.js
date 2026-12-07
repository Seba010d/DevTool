const { renderFrame, writeLine } = require("./terminalFrame");
const { enableKeyboard, disableKeyboard, waitForKey } = require("./keyboard");
const { drawHeader, getWidth, getDisplayWidth, padText, truncateText } = require("./ui");
const { loadConfig } = require("./config");
const { colors } = require("./colors");

const DEFAULT_KEYBINDINGS = "↑↓ Navigate    Enter Select    Q Back";

function getKeybindingLines(bindings = DEFAULT_KEYBINDINGS) {
  const keyNames = /^(↑↓|Enter|Return|Q|Esc|Escape|\/|Ctrl\+C|Any key|Press any key)(?=\s|$)/i;
  const maxLineWidth = getWidth() - 4;
  const visibleParts = bindings.split(/\s{2,}/).map((binding) => {
    const match = binding.match(keyNames);
    if (!match) return `${colors.gray}${truncateText(binding, maxLineWidth)}${colors.reset}`;
    const key = match[0];
    const label = binding.slice(key.length).trim();
    const keycap = ` ${key} `;
    const labelWidth = maxLineWidth - getDisplayWidth(keycap) - 1;
    return `${colors.brightCyan}\x1b[7m${keycap}${colors.reset}${label && labelWidth > 0 ? ` ${colors.gray}${truncateText(label, labelWidth)}${colors.reset}` : ""}`;
  });
  const separator = "   ";
  const bindingLines = [];
  let line = "";
  let lineWidth = 0;
  for (const part of visibleParts) {
    const partWidth = getDisplayWidth(part);
    const extraWidth = line ? getDisplayWidth(separator) + partWidth : partWidth;
    if (line && lineWidth + extraWidth > maxLineWidth) {
      bindingLines.push(line);
      line = part;
      lineWidth = partWidth;
    } else {
      line += `${line ? `${colors.gray}${separator}${colors.reset}` : ""}${part}`;
      lineWidth += extraWidth;
    }
  }
  if (line) bindingLines.push(line);
  return bindingLines;
}

function drawKeybindings(bindings) {
  writeLine("");
  getKeybindingLines(bindings).forEach((bindingLine) => writeLine(`  ${bindingLine}`));
}

function renderChoice(choice, selected, showIcons = loadConfig().showIcons) {
  const width = getWidth() - 4;
  const iconCell = showIcons ? `${padText(choice.icon || "", 2)}  ` : "";
  const marker = selected ? "▌" : " ";
  const prefix = `${marker} ${iconCell}`;
  const meta = getWidth() >= 54 && choice.meta ? truncateText(choice.meta, Math.floor(width * 0.25)) : "";
  const nameWidth = width - getDisplayWidth(prefix) - (meta ? getDisplayWidth(meta) + 2 : 0);
  const name = truncateText(choice.name, nameWidth);
  const metaColor = choice.meta === "Folder" ? colors.brightBlue : choice.meta === "Project" ? colors.brightGreen : colors.gray;
  const styledIcon = choice.iconColor ? `${choice.iconColor}${iconCell}${colors.reset}` : iconCell;
  const styledMarker = selected ? `${colors.brightCyan}${marker}${colors.reset}` : marker;
  const styledName = selected ? `${colors.brightCyan}\x1b[1m${name}${colors.reset}` : name;
  return `${styledMarker} ${styledIcon}${padText(styledName, nameWidth)}${meta ? `  ${metaColor}${meta}${colors.reset}` : ""}`;
}

function renderChoiceList({ section, choices, selectedIndex = 0, emptyMessage = "No items to show.", maxVisibleChoices = null }) {
  const width = getWidth();
  const { showIcons, compactMenus } = loadConfig();
  const visibleCount = Number.isInteger(maxVisibleChoices) && maxVisibleChoices > 0 ? Math.min(choices.length, maxVisibleChoices) : choices.length;
  const firstIndex = Math.max(0, Math.min(selectedIndex - Math.floor(visibleCount / 2), choices.length - visibleCount));
  const visibleChoices = choices.slice(firstIndex, firstIndex + visibleCount);
  const title = section || "OPTIONS";
  const count = choices.length ? (selectedIndex >= 0 ? `${selectedIndex + 1} / ${choices.length}` : `${choices.length} items`) : "0 items";
  const titleWidth = width - 4 - getDisplayWidth(count) - 2;
  const visibleTitle = truncateText(title, titleWidth);
  writeLine(`  ${colors.gray}\x1b[1m${padText(visibleTitle, titleWidth)}${colors.reset}  ${colors.gray}${count}${colors.reset}`);

  if (!visibleChoices.length) {
    const visibleMessage = truncateText(emptyMessage, width - 6);
    writeLine(`    ${colors.gray}${visibleMessage}${colors.reset}`);
  } else {
    visibleChoices.forEach((choice, index) => {
      const row = renderChoice(choice, firstIndex + index === selectedIndex, showIcons);
      writeLine(`  ${row}`);
    });
  }

  if (!compactMenus) writeLine(`  ${colors.gray}${"─".repeat(width - 4)}${colors.reset}`);
}

function renderMenu({ title, subtitle, section, choices, selectedIndex = 0, header, footer = DEFAULT_KEYBINDINGS }) {
  renderFrame(() => {
    if (header) {
      header();
    } else {
      drawHeader(title, subtitle, false);
    }

    const rows = process.stdout.rows || 24;
    const compact = loadConfig().compactMenus;
    const footerRows = 1 + getKeybindingLines(footer).length;

    renderChoiceList({
      section,
      choices,
      selectedIndex,
      maxVisibleChoices: Math.max(1, rows - (compact ? 4 : 5) - footerRows),
    });
    drawKeybindings(footer);
  });
}

function moveSelection(currentIndex, direction, itemCount) {
  if (itemCount <= 0) {
    return 0;
  }

  if (direction === "up") {
    return Math.max(0, currentIndex - 1);
  }

  if (direction === "down") {
    return Math.min(itemCount - 1, currentIndex + 1);
  }

  return currentIndex;
}

function isBackKey(key) {
  return key?.name === "escape" || key?.name === "q" || key?.name === "Q";
}

async function selectMenu({ title, subtitle, section, choices, selectedIndex = 0, footer = DEFAULT_KEYBINDINGS, onRender }) {
  enableKeyboard();

  try {
    while (true) {
      if (onRender) {
        onRender(selectedIndex);
      } else {
        renderMenu({
          title,
          subtitle,
          section,
          choices,
          selectedIndex,
          footer,
        });
      }

      const key = await waitForKey();

      if (key.name === "up") {
        selectedIndex = moveSelection(selectedIndex, "up", choices.length);

        continue;
      }

      if (key.name === "down") {
        selectedIndex = moveSelection(selectedIndex, "down", choices.length);

        continue;
      }

      if (isBackKey(key)) {
        return {
          value: null,
          index: selectedIndex,
          action: "back",
        };
      }

      if (key.name === "return") {
        if (!choices.length) {
          continue;
        }

        return {
          value: choices[selectedIndex].value,
          choice: choices[selectedIndex],
          index: selectedIndex,
          action: "select",
        };
      }
    }
  } finally {
    disableKeyboard();
  }
}

module.exports = {
  selectMenu,
  renderMenu,
  renderChoice,
  renderChoiceList,
  drawKeybindings,
  getKeybindingLines,
  moveSelection,
  isBackKey,
  getDisplayWidth,
};

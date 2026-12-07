const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { confirm, editor, input, select } = require("@inquirer/prompts");
const { clearScreen } = require("./keyboard");
const { drawHeader, drawSection, error, success } = require("./ui");

const sensitive = /(?:^|\/)(?:\.env(?:$|\.(?!example$|sample$|template$)[^/]+$)|\.aws(?:\/|$)|id_(?:rsa|dsa|ecdsa|ed25519)$|[^/]+\.(?:pem|key|p12|pfx)$)/i;
const githubRemote = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)(.+?)(?:\.git)?\/?$/i;

function run(command, args, cwd, options = {}) {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 32 * 1024 * 1024,
      ...options,
    });
  } catch (failure) {
    if (failure.code === "ENOENT") {
      throw new Error(command === "gh" ? "Install GitHub CLI (gh) and run gh auth login." : `Install ${command} and try again.`);
    }
    const detail = failure.stderr?.trim() || failure.message;
    throw new Error(`${command} ${args[0]} failed: ${detail}`);
  }
}

function readFile(projectPath, name) {
  const file = path.join(projectPath, name);
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) return "";
  return fs.readFileSync(file, "utf8");
}

function readPackage(projectPath) {
  try {
    return JSON.parse(readFile(projectPath, "package.json")) || {};
  } catch (failure) {
    if (!(failure instanceof SyntaxError)) throw failure;
    return {};
  }
}

function draftReadme(name, description, pkg, entries) {
  const lines = [`# ${name}`];
  if (description) lines.push("", description);

  if (entries.has("package.json")) {
    const manager = /^(npm|pnpm|yarn|bun)@/.exec(pkg.packageManager)?.[1] ||
      (entries.has("pnpm-lock.yaml") ? "pnpm" : entries.has("yarn.lock") ? "yarn" :
        entries.has("bun.lock") || entries.has("bun.lockb") ? "bun" : "npm");
    const install = manager === "npm" && entries.has("package-lock.json") ? "npm ci" : `${manager} install`;
    lines.push("", "## Installation", "", "```sh", install, "```");

    const script = ["start", "dev", "serve"].find((key) => typeof pkg.scripts?.[key] === "string" && pkg.scripts[key].trim());
    if (script) lines.push("", "## Usage", "", "```sh", `${manager} run ${script}`, "```");
  } else if (entries.has("index.html")) {
    lines.push("", "## Usage", "", "Open `index.html` in a browser.");
  }

  return lines.join("\n") + "\n";
}

function draftIgnore(entries) {
  const lines = [".DS_Store", ".env", ".env.*", "!.env.example", "!.env.sample", "!.env.template", "*.pem", "*.key", "*.p12", "*.pfx"];
  if (entries.has("package.json")) lines.push("node_modules/", "dist/", "coverage/", ".next/", ".nuxt/", ".output/");
  if (["pyproject.toml", "requirements.txt", "setup.py"].some((file) => entries.has(file))) {
    lines.push("__pycache__/", "*.py[cod]", ".venv/", "dist/", "build/");
  }
  if (entries.has("Cargo.toml")) lines.push("target/");
  return lines.join("\n") + "\n";
}

function readPaths(output) {
  return output.split("\0").filter(Boolean);
}

function historyFiles(projectPath, ref) {
  return readPaths(run("git", ["log", "--format=", "--name-only", "-z", "-m", ref], projectPath));
}

function gitRoot(projectPath) {
  try {
    return run("git", ["rev-parse", "--show-toplevel"], projectPath).trim();
  } catch (failure) {
    if (failure.message.includes("not a git repository")) return null;
    throw failure;
  }
}

function previewFiles(projectPath, root, generated) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "devtool-publish-"));
  try {
    const gitDir = root
      ? run("git", ["rev-parse", "--absolute-git-dir"], projectPath).trim()
      : path.join(temporary, "repo", ".git");
    if (!root) run("git", ["init", "--quiet", path.dirname(gitDir)], temporary);
    const prefix = [`--git-dir=${gitDir}`, `--work-tree=${projectPath}`];
    const git = (...args) => run("git", [...prefix, ...args], projectPath);
    const excludes = [];
    if (generated.has(".gitignore")) {
      const ignoreFile = path.join(temporary, "ignore");
      fs.writeFileSync(ignoreFile, generated.get(".gitignore"));
      excludes.push(`--exclude-from=${ignoreFile}`);
    }

    const tracked = readPaths(git("ls-files", "--cached", "-z"));
    const deleted = new Set(readPaths(git("ls-files", "--deleted", "-z")));
    const untracked = readPaths(git("ls-files", "--others", "--exclude-standard", ...excludes, "-z"));
    return [...new Set([...tracked.filter((file) => !deleted.has(file)), ...untracked, ...generated.keys()])].sort();
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

async function publish(projectPath, projectConfig) {
  projectPath = fs.realpathSync(projectPath);
  const git = (...args) => run("git", args, projectPath).trim();
  const gh = (...args) => run("gh", args, projectPath, {
    env: { ...process.env, GH_HOST: "github.com", GH_PROMPT_DISABLED: "1" },
  }).trim();
  const root = gitRoot(projectPath);
  if (root && fs.realpathSync(root) !== projectPath) {
    throw new Error("This project is inside another Git repository. Select the repository root.");
  }
  const remotes = root ? git("remote").split("\n").filter(Boolean) : [];
  const login = gh("api", "--hostname", "github.com", "user", "--jq", ".login");
  const name = (projectConfig?.name || path.basename(projectPath)).trim();
  const repo = name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "").slice(0, 100);
  if (!repo) throw new Error("Rename the project to give it a valid GitHub repository name.");
  const slug = `${login}/${repo}`;
  const url = `https://github.com/${slug}`;
  const isRepository = (destination) => githubRemote.exec(destination)?.[1].toLowerCase() === slug.toLowerCase();
  const pushDestinations = () => git("remote", "get-url", "--push", "--all", "origin").split("\n");

  let existing;
  if (remotes.length) {
    if (remotes.length !== 1 || remotes[0] !== "origin") {
      throw new Error("This project already has a Git remote. Open its existing repository to manage it.");
    }
    if (![git("remote", "get-url", "origin"), ...pushDestinations()].every(isRepository)) {
      throw new Error("This project already has a Git remote. Open its existing repository to manage it.");
    }
    existing = JSON.parse(gh("repo", "view", url, "--json", "isEmpty,visibility,url"));
    if (!existing.isEmpty) {
      success(`Already on GitHub: ${existing.url}`);
      return;
    }
  }

  console.log(`  Repository  ${url}`);
  const visibility = existing ? existing.visibility.toLowerCase() : await select({
    message: "Repository visibility",
    choices: [{ name: "Private", value: "private" }, { name: "Public", value: "public" }],
  });
  const entries = new Set(fs.readdirSync(projectPath));
  const readme = [...entries].find((file) => /^readme(?:\.|$)/i.test(file));
  const hasLicense = [...entries].some((file) => /^(?:licen[cs]e|copying)(?:\.|$)/i.test(file));
  const pkg = readPackage(projectPath);
  const suggested = (readme ? readFile(projectPath, readme) : "").split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /^[\p{L}\p{N}]/u.test(line) && !/^(?:```|---|===)/.test(line));
  const description = (await input({
    message: "GitHub description (optional)",
    default: (suggested || (typeof pkg.description === "string" ? pkg.description : "")).split("\n")[0].slice(0, 350),
    validate: (value) => value.length <= 350 || "Use at most 350 characters.",
  })).trim();

  const generated = new Map();
  if (!readme) {
    let draft = draftReadme(name, description, pkg, entries);
    drawSection("README PREVIEW");
    console.log(draft);
    if (await confirm({ message: "Edit the generated README?", default: false })) {
      draft = await editor({ message: "Edit README.md", default: draft, postfix: ".md", validate: (value) => Boolean(value.trim()) || "Enter README content." });
    }
    generated.set("README.md", draft.trimEnd() + "\n");
  }
  if (!hasLicense) {
    const holder = (await input({
      message: "MIT license copyright holder",
      default: login,
      validate: (value) => Boolean(value.trim()) || "Enter the copyright holder.",
    })).trim();
    const license = readFile(path.join(__dirname, ".."), "LICENSE")
      .replace(/^Copyright \(c\).*$/m, () => `Copyright (c) ${new Date().getFullYear()} ${holder}`);
    generated.set("LICENSE", license);
  }
  if (!entries.has(".gitignore")) generated.set(".gitignore", draftIgnore(entries));

  const branch = root ? git("symbolic-ref", "--short", "HEAD") : "main";
  const history = root && git("for-each-ref", "--format=%(refname)", `refs/heads/${branch}`)
    ? historyFiles(projectPath, "HEAD")
    : [];
  const files = previewFiles(projectPath, root, generated);
  drawSection("FILES TO PUBLISH");
  for (const file of files) console.log(`  ${JSON.stringify(file)}${generated.has(file) ? " (new)" : ""}`);
  const flagged = [...new Set([...files, ...history].filter((file) => sensitive.test(file)))];
  if (flagged.length) {
    for (const file of flagged) error(`Potential secret in files or Git history: ${JSON.stringify(file)}`);
    throw new Error("Review the flagged files and remove secrets from the branch history before publishing.");
  }

  const approved = await confirm({
    message: `Commit local changes and publish ${branch} to ${slug} (${visibility})?`,
    default: false,
  });
  if (!approved) return;

  if (gitRoot(projectPath) !== root || (root && git("symbolic-ref", "--short", "HEAD") !== branch)) {
    throw new Error("Git repository or branch changed. Open Publish on GitHub again.");
  }
  if (!root) git("init", "--initial-branch=main");
  for (const [file, contents] of generated) {
    fs.writeFileSync(path.join(projectPath, file), contents, { flag: "wx" });
  }
  git("add", "--all");
  if (generated.size) git("add", "--force", "--", ...generated.keys());
  const stagedFiles = readPaths(run("git", ["ls-files", "--cached", "-z"], projectPath)).sort();
  if (JSON.stringify(stagedFiles) !== JSON.stringify(files)) {
    throw new Error("Git staged a different file list. Review git status and try publishing again.");
  }
  if (git("diff", "--cached", "--name-only")) git("commit", "-m", root && history.length ? "Prepare project for GitHub" : "Initial commit");
  const head = git("rev-parse", "HEAD");
  const committedFiles = readPaths(run("git", ["ls-tree", "-r", "--name-only", "-z", head], projectPath)).sort();
  const committedHistory = historyFiles(projectPath, head);
  if (JSON.stringify(committedFiles) !== JSON.stringify(files) || committedHistory.some((file) => sensitive.test(file))) {
    throw new Error("The commit contains a different file list or flagged files. Review the Git history and try again.");
  }

  if (!existing) {
    const args = ["repo", "create", slug, `--${visibility}`, "--source", ".", "--remote", "origin"];
    if (description) args.push("--description", description);
    gh(...args);
  } else if (description) {
    gh("repo", "edit", url, "--description", description);
  }
  const destinations = pushDestinations();
  if (destinations.length !== 1 || !destinations.every(isRepository)) {
    throw new Error("The Git push destination differs from the reviewed repository.");
  }
  // Pin the reviewed commit and avoid pushing unrelated refs or tags.
  git("-c", "push.followTags=false", "push", "origin", `${head}:refs/heads/${branch}`);
  git("config", `branch.${branch}.remote`, "origin");
  git("config", `branch.${branch}.merge`, `refs/heads/${branch}`);
  success(`Published on GitHub: ${url}`);
}

async function publishProject(projectPath, projectConfig) {
  clearScreen();
  drawHeader("DEVTOOL / PUBLISH", path.basename(projectPath));
  try {
    await publish(projectPath, projectConfig);
  } catch (failure) {
    if (failure.name === "ExitPromptError") return;
    error(failure.message);
  }
  try {
    await input({ message: "Press Enter to continue" });
  } catch (failure) {
    if (failure.name !== "ExitPromptError") throw failure;
  }
}

module.exports = publishProject;

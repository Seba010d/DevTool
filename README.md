# DevTool

**A terminal-based project launcher and project creator for macOS.**

DevTool gives you one interactive place to browse your local development folders, open projects in your tools, and create new projects from ready-to-use templates.

## Features

- **Browse projects** — navigate folders and select projects from an interactive terminal menu.
- **Search projects** — press `/` in the project browser to search by project name or type.
- **Open projects** — open a selected project in Visual Studio Code, macOS Terminal, or Finder.
- **Create projects** — generate a project from one of the included templates.
- **Import projects** — register an existing folder, with a warning if a matching project is already registered.
- **Manage projects** — view project information, rename, move, run in macOS Terminal, install dependencies, or delete a project.
- **Configure locations** — choose your main projects directory and the location used when creating projects.
- **Manage settings** — choose project locations, change the color theme, or reset DevTool's settings.
- **Responsive terminal UI** — menus adapt to terminal width and height, with project breadcrumbs, separate folder and action groups, item counts, selected-project details, colored templates, and consistent success and error messages.

## Requirements

- macOS
- [Node.js](https://nodejs.org/) 20.17 or newer in the 20.x series, 22.13 or newer in the 22.x series, or 23.5 and newer, and npm
- [Visual Studio Code](https://code.visualstudio.com/) for the VS Code open action
- Git and an authenticated [GitHub CLI](https://cli.github.com/) for publishing projects. Run `gh auth login` to connect your account.

## Installation

Clone the repository and install its dependencies:

```bash
git clone https://github.com/Seba010d/DevTool.git
cd DevTool
npm install
```

## Usage

Start the interactive launcher:

```bash
npm start
```

The main menu includes **Projects**, **Create project**, **Import existing project**, **Settings**, and **Quit**.

You can also use the command-line interface directly:

```bash
node index.js --help
node index.js create
```

- `node index.js` or `npm start` opens the main menu.
- `node index.js create` starts the project creation flow.
- `node index.js --help` displays the available commands.

## Publish a project on GitHub

Open **Projects**, select a project, and choose **Publish on GitHub**. DevTool uses the project name for the repository and defaults to private. You can choose public and edit the suggested description.

DevTool preserves existing README, license, and `.gitignore` files. For missing files it offers an editable README draft, asks for the copyright holder for the MIT license, and proposes a project-specific `.gitignore`. Review the file list before confirming. DevTool commits local changes, pushes the current branch and its history, and displays the repository link.

## Create a project

Choose **Create project** from the main menu, or run `node index.js create`. DevTool asks for a project name and location, then lets you select a template.

In the location picker, choose **Create a new folder here** to add a subfolder. The picker distinguishes folders from registered projects and marks folder actions with symbols.

Available templates:

| Template | What it creates |
| --- | --- |
| Empty project | Project metadata only |
| Node.js project | `index.js`, `package.json` |
| Node.js + TypeScript | `src/index.ts`, `tsconfig.json`, `package.json` |
| Node.js + Express | `server.js`, `package.json` |
| Web | `index.html`, `index.js`, `Assets/Css/style.css` |
| Web + SCSS | Web files, `scss/style.scss`, Sass build/watch scripts |
| JavaScript App | HTML and separate CSS/JS asset files |
| Boilerplate | HTML, compiled CSS, SCSS reset, JavaScript storage helpers, and a local development server |

The **Boilerplate** template bundles a snapshot of [Seba010d/Boilerplate](https://github.com/Seba010d/Boilerplate) and works offline. Run `npm start` in the generated project to serve it at `http://localhost:3000`. To build or watch SCSS, first run `npm ci` to install Sass.

DevTool creates a `.devtool.json` file in generated projects to store project metadata. You can also add a `description` and a list of `tags` for the project details. Press `/` in the project browser to search by name, type, description, or tag. Add an `actions` list with `name`, `command`, and an optional `description` for **Run**, and a `links` list with `name` and HTTP or HTTPS `url` entries for **Open**.

Every template includes a description and tags. Templates with npm scripts also include named actions, and Express and Boilerplate include links for their local servers. For static sites, DevTool adds its built-in preview to **Run** automatically. **Run** shows **Start development server**, **Build CSS**, and **Watch SCSS**. Once the server is running, choose **Open → Open local development site** to visit it.

Choose **Import existing project** from the main menu to register a folder in the projects browser. DevTool infers a basic project type from its files and `package.json` and stores that information in `.devtool.json`.

## Run and preview projects

Open a project and choose **Run** to see its npm scripts, such as **Start**, **Build**, or **Watch** for Boilerplate. You can also install dependencies from this menu.

For projects with an `index.html` file, **Preview in browser** starts a local server and opens your default browser. Disable **Open browser for previews** to print the URL in the terminal instead. Press Ctrl+C in the terminal window to stop the server.

Use **Manage → Preview port** to set a fixed port for the project's preview server. Enter `0` to let DevTool pick an available port. The fixed port is stored as the numeric `previewPort` field in the project's `.devtool.json`. If the fixed port is in use, preview reports the error.

## Project locations and settings

By default, DevTool looks for a `Github` folder in your home directory. If it doesn't exist, it uses your home directory.

Open **Settings** to:

- Choose where the new project folder picker starts. It can start in your main projects folder, the last-used folder, or a fixed folder.
- Set a favorite template to highlight when creating projects, and choose whether to skip, prompt for, or automatically install npm dependencies.
- Choose VS Code, Cursor, or a custom editor executable for **Open**. DevTool passes the project folder as an argument to the executable.
- Sort projects alphabetically or by when you last opened them in DevTool.
- Launch into the main menu, the project list, or the last opened project.
- Choose macOS Terminal or iTerm2 and set whether previews launch your browser.
- Change the color theme, hide menu emojis, enable compact menus, or reset settings.

Settings are saved to:

```text
~/.config/devtool/config.json
```

## Project structure

```text
DevTool/
├── config/       # Default configuration
├── templates/    # Project template generators
├── utils/        # Browsing, menus, settings, and UI helpers
├── index.js      # CLI entry point
├── package.json
└── README.md
```

## Technologies

- JavaScript
- Node.js (CommonJS)
- [@inquirer/prompts](https://www.npmjs.com/package/@inquirer/prompts)
- Node.js file-system and path APIs

## Project status

DevTool is an evolving personal developer-tooling project. Features and workflows may change as development continues.

## Author

**Sebastian A. Christiansen**  
[GitHub: Seba010d](https://github.com/Seba010d)

---

Made with JavaScript and Node.js.

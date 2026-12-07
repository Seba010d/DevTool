module.exports = {
  empty: {
    projectType: "empty",
    description: "An empty project folder.",
    tags: ["empty"],
  },
  node: {
    projectType: "node",
    run: "npm start",
    description: "A JavaScript project that runs in Node.js.",
    tags: ["node", "javascript"],
    actions: [
      { name: "Run Node.js", command: "npm start", description: "Run index.js" },
    ],
  },
  typescript: {
    projectType: "node",
    run: "npm start",
    description: "A Node.js project with TypeScript and type checking.",
    tags: ["node", "typescript"],
    actions: [
      { name: "Run TypeScript", command: "npm start", description: "Run src/index.ts" },
      { name: "Check types", command: "npm run typecheck", description: "Check TypeScript" },
    ],
  },
  express: {
    projectType: "node",
    run: "npm start",
    description: "A Node.js server with an Express JSON API.",
    tags: ["node", "express", "api"],
    actions: [
      { name: "Start Express server", command: "npm start", description: "Serve the API" },
    ],
    links: [
      { name: "Open local API", url: "http://localhost:3000/api" },
    ],
  },
  web: {
    projectType: "web",
    description: "A static website with HTML, CSS, and JavaScript.",
    tags: ["web", "html", "css", "javascript"],
  },
  "web-scss": {
    projectType: "web",
    run: "npm run build",
    description: "A static website with Sass build and watch scripts.",
    tags: ["web", "html", "scss", "javascript"],
    actions: [
      { name: "Build CSS", command: "npm run build", description: "Compile SCSS once" },
      { name: "Watch SCSS", command: "npm run watch", description: "Rebuild on save" },
    ],
  },
  javascript: {
    projectType: "javascript",
    description: "A browser app with separate CSS and JavaScript files.",
    tags: ["web", "html", "css", "javascript"],
  },
  boilerplate: {
    projectType: "boilerplate",
    description: "HTML and SCSS starter with a local development server.",
    tags: ["html", "scss", "javascript"],
    actions: [
      { name: "Start development server", command: "npm start", description: "Serve on port 3000" },
      { name: "Build CSS", command: "npm run build", description: "Compile SCSS once" },
      { name: "Watch SCSS", command: "npm run watch", description: "Rebuild on save" },
    ],
    links: [
      { name: "Open local development site", url: "http://localhost:3000/" },
    ],
  },
};

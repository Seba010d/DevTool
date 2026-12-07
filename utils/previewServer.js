const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { execFile } = require("node:child_process");

const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".json", "application/json"],
  [".map", "application/json"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".avif", "image/avif"],
  [".ico", "image/x-icon"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
  [".ttf", "font/ttf"],
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".mp3", "audio/mpeg"],
]);

function isPublicPath(relativePath) {
  return relativePath && !path.isAbsolute(relativePath) && !relativePath.split(path.sep).some((part) => part.startsWith("."));
}

async function startPreview(entryFile, port, openBrowser) {
  const root = await fs.realpath(process.cwd());
  const server = http.createServer(async (request, response) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Cache-Control", "no-store");

    if (request.headers.host !== `127.0.0.1:${server.address().port}`) {
      response.writeHead(403).end();
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }

    try {
      const url = new URL(request.url, "http://127.0.0.1");
      const relativePath = url.pathname === "/" ? entryFile : decodeURIComponent(url.pathname.slice(1));
      if (!isPublicPath(relativePath)) {
        response.writeHead(404).end();
        return;
      }

      const file = await fs.realpath(path.join(root, relativePath));
      const type = contentTypes.get(path.extname(file).toLowerCase());
      if (!type || !isPublicPath(path.relative(root, file)) || !(await fs.stat(file)).isFile()) {
        response.writeHead(404).end();
        return;
      }

      const content = await fs.readFile(file);
      response.writeHead(200, { "Content-Type": type, "Content-Length": content.length });
      response.end(request.method === "HEAD" ? undefined : content);
    } catch (error) {
      response.writeHead(error instanceof URIError ? 400 : 404).end();
    }
  });

  server.on("error", (error) => {
    console.error(`Could not start preview: ${error.message}`);
    process.exitCode = 1;
  });

  server.listen(port, "127.0.0.1", () => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    console.log(`Preview: ${url}`);
    console.log("Press Ctrl+C to stop the server.");
    if (!openBrowser) return;
    execFile("open", [url], (error) => {
      if (error) console.error(`Could not open the browser. Open ${url} manually.`);
    });
  });
}

startPreview(process.argv[2] || "index.html", Number(process.argv[3] || 0), process.argv[4] !== "--no-browser").catch((error) => {
  console.error(`Could not start preview: ${error.message}`);
  process.exitCode = 1;
});

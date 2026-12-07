import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const assets = resolve(root, "assets") + sep;
const host = "localhost";
const port = 3000;
const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json"],
  [".map", "application/json"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
]);

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(
      new URL(request.url, `http://${host}:${port}`).pathname,
    );
  } catch {
    response.writeHead(400).end();
    return;
  }

  const index = resolve(root, "index.html");
  const file = pathname === "/" ? index : resolve(root, `.${pathname}`);
  if (file !== index && !file.startsWith(assets)) {
    response.writeHead(404).end();
    return;
  }

  try {
    const body = await readFile(file);
    response
      .writeHead(200, {
        "Content-Type":
          contentTypes.get(extname(file)) ?? "application/octet-stream",
        "Content-Length": body.length,
      })
      .end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    const missing = ["ENOENT", "ENOTDIR", "EISDIR"].includes(error.code);
    response.writeHead(missing ? 404 : 500).end();
  }
}).listen(port, host, () => {
  console.log(`http://${host}:${port}`);
});

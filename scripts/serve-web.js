/**
 * Serves `dist/` the way the host has to: same headers, and the app itself for
 * every address that is not a file. For checking a build; not for production.
 *
 *   npm run serve:web            http://localhost:8090
 */
const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = process.env.DIST ?? "dist";
const DIST = path.join(ROOT, OUT);
const PORT = Number(process.env.PORT ?? 8090);
const headers = JSON.parse(fs.readFileSync(path.join(ROOT, `${OUT}-headers.json`), "utf8"));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".wav": "audio/wav",
};

const matches = (pattern, url) =>
  pattern.endsWith("*") ? url.startsWith(pattern.slice(0, -1)) : url === pattern;

http
  .createServer((request, response) => {
    const url = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    let file = path.normalize(path.join(DIST, url));
    if (!file.startsWith(DIST)) {
      response.writeHead(400).end();
      return;
    }
    const isFile = fs.existsSync(file) && fs.statSync(file).isFile();
    if (!isFile) {
      // A missing script must not be answered with a page.
      if (path.extname(url)) {
        response.writeHead(404).end();
        return;
      }
      file = path.join(DIST, "index.html");
    }
    // The general rule first, so that the special ones win.
    for (const [pattern, values] of Object.entries(headers).reverse()) {
      if (!matches(pattern, url)) continue;
      for (const [name, value] of Object.entries(values)) response.setHeader(name, value);
    }
    response.setHeader("Content-Type", TYPES[path.extname(file)] ?? "application/octet-stream");
    fs.createReadStream(file).pipe(response);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}`));

/**
 * Builds the web app for a server, into `dist/`.
 *
 *   npm run build:web            for the pilot; needs both server addresses
 *   npm run build:web -- --demo  the demo, which says so on its pages
 *
 * Writes `dist-headers.json` beside it: the headers the host has to send.
 */
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const { headersFor } = require("./web-headers");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const VARIABLES = [
  "EXPO_PUBLIC_SOLACE_USER_SERVICE_URL",
  "EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL",
];

function fail(message) {
  console.error(`\nNot built. ${message}\n`);
  process.exit(1);
}

/** Without this check a forgotten address would quietly publish the demo. */
function serverOrigins(isDemo) {
  const given = VARIABLES.filter((name) => process.env[name]?.trim());
  if (isDemo) {
    if (given.length > 0) fail(`--demo was given, but ${given.join(" and ")} is set.`);
    return [];
  }
  const missing = VARIABLES.filter((name) => !given.includes(name));
  if (missing.length > 0) {
    fail(`Set ${missing.join(" and ")}, or pass --demo to build the demo.`);
  }
  return VARIABLES.map((name) => {
    let url;
    try {
      url = new URL(process.env[name].trim());
    } catch {
      return fail(`${name} is not an address.`);
    }
    if (url.protocol !== "https:") {
      return fail(`${name} has to start with https://. Passwords and conversations go there.`);
    }
    return url.origin;
  });
}

function filesIn(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(full) : [full];
  });
}

/** What the app needs to open offline. Sounds are kept when first played. */
function essentialFiles() {
  const app = fs.readFileSync(path.join(ROOT, "App.tsx"), "utf8");
  const fonts = [...new Set(app.match(/\b(?:Fraunces|Inter|FiraCode)_\d{3}\w+/g))];
  const files = filesIn(DIST).map((file) => `/${path.relative(DIST, file).split(path.sep).join("/")}`);
  const essential = files.filter(
    (file) =>
      file === "/index.html" ||
      file === "/manifest.json" ||
      (file.startsWith("/_expo/static/") && file.endsWith(".js")) ||
      file.endsWith(".wasm") ||
      /\/Ionicons\.[0-9a-f]+\.ttf$/.test(file) ||
      fonts.some((font) => file.includes(`/${font}.`)),
  );
  for (const font of [...fonts, "Ionicons", "sql-wasm-browser"]) {
    if (!essential.some((file) => file.includes(`/${font}.`))) fail(`${font} is not in the build.`);
  }
  return essential.sort();
}

const isDemo = process.argv.includes("--demo");
const origins = serverOrigins(isDemo);

execFileSync("npx", ["expo", "export", "--platform", "web", "--output-dir", "dist", "--clear"], {
  cwd: ROOT,
  env: { ...process.env, NODE_ENV: "production" },
  stdio: "inherit",
});

const files = essentialFiles();
const version = crypto.createHash("sha256");
for (const file of files) version.update(file).update(fs.readFileSync(path.join(DIST, file)));
const worker = path.join(DIST, "sw.js");
const source = fs.readFileSync(worker, "utf8");
fs.writeFileSync(
  worker,
  source
    .replace('"__VERSION__"', JSON.stringify(version.digest("hex").slice(0, 16)))
    .replace('["__FILES__"]', JSON.stringify(files, null, 2)),
);

fs.writeFileSync(
  path.join(ROOT, "dist-headers.json"),
  `${JSON.stringify(headersFor(origins), null, 2)}\n`,
);
const megabytes = files.reduce((sum, file) => sum + fs.statSync(path.join(DIST, file)).size, 0) / 1e6;
console.log(
  `\nBuilt ${isDemo ? "the demo" : `for ${[...new Set(origins)].join(" and ")}`}. ` +
    `${files.length} files (${megabytes.toFixed(1)} MB) open offline.`,
);

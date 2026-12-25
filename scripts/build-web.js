/**
 * Builds the web app for a server, into `dist/`.
 *
 *   npm run build:web            for the pilot; needs both server addresses
 *   npm run build:web -- --demo  the demo, which says so on its pages
 *   npm run build:web -- --test-accounts
 *                                into `dist-accounts/`, for the browser tests:
 *                                with accounts, against servers they imitate
 *
 * Beside it: `dist-headers.json`, the headers the host has to send, and the same
 * as settings for two hosts (`dist/vercel.json`, `dist-nginx.conf`).
 */
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const { missingFrom } = require("./licenses");
const { shrinkFonts } = require("./web-fonts");
const { headersFor } = require("./web-headers");
const { nginxSettings, vercelSettings } = require("./web-hosts");

const ROOT = path.join(__dirname, "..");
const isTest = process.argv.includes("--test-accounts");
const OUT = isTest ? "dist-accounts" : "dist";
const DIST = path.join(ROOT, OUT);
const VARIABLES = [
  "EXPO_PUBLIC_SOLACE_USER_SERVICE_URL",
  "EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL",
];

/** The app works without these, and then does not offer what needs them. */
const REPORTS = "EXPO_PUBLIC_SOLACE_ERROR_REPORT_URL";
const SUPPORT = "EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL";

if (isTest) {
  process.env[VARIABLES[0]] = "https://users.solace.test";
  process.env[VARIABLES[1]] = "https://chat.solace.test";
  process.env[REPORTS] = "https://errors.solace.test/report";
  process.env[SUPPORT] = "help@solace.test";
}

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
  return VARIABLES.map(originOf);
}

function originOf(name) {
  let url;
  try {
    url = new URL(process.env[name].trim());
  } catch {
    return fail(`${name} is not an address.`);
  }
  if (url.protocol !== "https:") return fail(`${name} has to start with https://.`);
  return url.origin;
}

/** Said, because nobody would notice that they are missing. */
function checkOptional() {
  const email = process.env[SUPPORT]?.trim();
  if (email && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email)) fail(`${SUPPORT} is not an email address.`);
  if (!email && !isDemo) console.warn(`${SUPPORT} is not set: nobody can write to you from the app.`);
  if (process.env[REPORTS]?.trim()) return [originOf(REPORTS)];
  if (!isDemo) console.warn(`${REPORTS} is not set: you will not hear of errors.`);
  return [];
}

function filesIn(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(full) : [full];
  });
}

/**
 * The source maps say which packages went in: each has to be on the page of
 * licenses. Then they are removed, and not published.
 */
function checkLicenses() {
  const maps = filesIn(DIST).filter((file) => file.endsWith(".map"));
  if (maps.length === 0) fail("There is no source map to check the licenses by.");
  const list = require(path.join(DIST, "licenses.json"));
  const missing = missingFrom(list, maps);
  if (missing.length > 0) {
    fail(`Run node scripts/licenses.js: its list does not have ${missing.join(", ")}.`);
  }
  for (const map of maps) {
    const script = map.slice(0, -".map".length);
    const source = fs.readFileSync(script, "utf8");
    fs.writeFileSync(script, source.replace(/\n\/\/# (sourceMappingURL|debugId)=.*/g, ""));
    fs.rmSync(map);
  }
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
      /\/Ionicons\.[0-9a-f]+\.woff2$/.test(file) ||
      fonts.some((font) => file.includes(`/${font}.`)),
  );
  for (const font of [...fonts, "Ionicons", "sql-wasm-browser"]) {
    if (!essential.some((file) => file.includes(`/${font}.`))) fail(`${font} is not in the build.`);
  }
  return essential.sort();
}

/** Lets the links in emails open the phone app. Both values are public. */
function writeAppLinks(folder) {
  const { SOLACE_APPLE_TEAM_ID: team, SOLACE_ANDROID_CERT_SHA256: certificate } = process.env;
  const { android, ios } = require("../app.json").expo;
  const known = path.join(folder, ".well-known");
  const write = (name, value) => {
    fs.mkdirSync(known, { recursive: true });
    fs.writeFileSync(path.join(known, name), JSON.stringify(value));
  };
  if (team) {
    const components = ["/verify-email", "/reset-password"].map((address) => ({ "/": address }));
    write("apple-app-site-association", {
      applinks: { details: [{ appIDs: [`${team}.${ios.bundleIdentifier}`], components }] },
    });
  }
  if (certificate) {
    write("assetlinks.json", [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: android.package,
          sha256_cert_fingerprints: certificate.split(","),
        },
      },
    ]);
  }
}

const isDemo = process.argv.includes("--demo");
const origins = serverOrigins(isDemo);
const headers = headersFor([...origins, ...checkOptional()]);

execFileSync("npx", ["expo", "export", "--platform", "web", "--output-dir", OUT, "--clear", "--source-maps"], {
  cwd: ROOT,
  env: {
    ...process.env,
    NODE_ENV: "production",
    // Said here, because otherwise Expo reads them from `.env.local`.
    ...Object.fromEntries([...VARIABLES, REPORTS, SUPPORT].map((name) => [name, process.env[name] ?? ""])),
    EXPO_PUBLIC_SOLACE_DEMO: isDemo ? "1" : "",
  },
  stdio: "inherit",
});

async function finish() {
  checkLicenses();
  await shrinkFonts(DIST);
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
    path.join(ROOT, `${OUT}-headers.json`),
    `${JSON.stringify(headers, null, 2)}\n`,
  );
  writeAppLinks(DIST);
  fs.writeFileSync(path.join(DIST, "vercel.json"), vercelSettings(headers));
  fs.writeFileSync(path.join(ROOT, `${OUT}-nginx.conf`), nginxSettings(headers));
  const megabytes = files.reduce((sum, file) => sum + fs.statSync(path.join(DIST, file)).size, 0) / 1e6;
  console.log(
    `\nBuilt ${isDemo ? "the demo" : `for ${[...new Set(origins)].join(" and ")}`}. ` +
      `${files.length} files (${megabytes.toFixed(1)} MB) open offline.`,
  );
}

finish().catch((error) => fail(error.message));

/**
 * The packages that go into the app, with their licences, as the page under
 * Profile shows them: `public/licenses.json`. After adding or updating a
 * package:
 *
 *   node scripts/licenses.js
 *
 * The packages are read from the source maps of the three apps, so tools that
 * only build it are not listed. The web build stops when one is missing.
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "public", "licenses.json");

function filesIn(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(full) : [full];
  });
}

/** The folders, under the project, of the packages that source maps name. */
function packageFolders(maps) {
  const folders = new Set();
  for (const map of maps) {
    for (const source of JSON.parse(fs.readFileSync(map, "utf8")).sources) {
      // The innermost: a package may carry its own copy of another.
      const found = /node_modules\/.*node_modules\/(@[^/]+\/)?[^/]+|node_modules\/(@[^/]+\/)?[^/]+/.exec(source);
      if (found && fs.existsSync(path.join(ROOT, found[0], "package.json"))) folders.add(found[0]);
    }
  }
  return [...folders];
}

const manifestOf = (folder) => JSON.parse(fs.readFileSync(path.join(ROOT, folder, "package.json"), "utf8"));

const nameAndVersion = (folder) => {
  const { name, version } = manifestOf(folder);
  return `${name}@${version}`;
};

/** Packages of these source maps that the list does not have. */
function missingFrom(list, maps) {
  const listed = new Set(list.packages.map(({ name, version }) => `${name}@${version}`));
  return packageFolders(maps).map(nameAndVersion).filter((id) => !listed.has(id));
}

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

/** The package's own licence files. Without one, what its manifest says. */
function textOf(folder) {
  const names = fs
    .readdirSync(path.join(ROOT, folder))
    .filter((name) => /^(licen[sc]e|copying|notice)(?!_font)([-.].*)?$/i.test(name))
    .sort();
  const files = names.map((name) => fs.readFileSync(path.join(ROOT, folder, name), "utf8").trim());
  if (files.length > 0) return files.join("\n\n");
  const { author, license } = manifestOf(folder);
  const by = typeof author === "string" ? author : (author?.name ?? "its authors");
  const heading = `The package has no license file. Its manifest says: ${license}, by ${by}.`;
  return license === "MIT" ? `${heading}\n\n${MIT}` : heading;
}

function collect(folders) {
  const entries = folders.map((folder) => {
    const { license, name, version } = manifestOf(folder);
    return { license: String(license ?? "See the text"), name, text: textOf(folder), version };
  });
  for (const folder of folders.filter((name) => name.includes("@expo-google-fonts/"))) {
    const family = path.basename(folder).replace(/^./, (c) => c.toUpperCase());
    entries.push({
      license: "OFL-1.1",
      name: `${family} (font)`,
      text: fs.readFileSync(path.join(ROOT, folder, "LICENSE_FONT"), "utf8").trim(),
      version: manifestOf(folder).version,
    });
  }
  if (folders.includes("node_modules/@expo/vector-icons")) {
    entries.push({
      license: "MIT",
      name: "Ionicons (icons)",
      text: `Copyright (c) 2015-present Ionic (http://ionic.io/)\n\n${MIT}`,
      version: "",
    });
  }
  const texts = [...new Set(entries.map((entry) => entry.text))];
  const packages = [...new Map(entries.map((entry) => [`${entry.name}@${entry.version}`, entry])).values()]
    .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
    .map(({ license, name, text, version }) => ({ license, name, text: texts.indexOf(text), version }));
  return { packages, texts };
}

function make() {
  const maps = fs.mkdtempSync(path.join(os.tmpdir(), "solace-licenses-"));
  try {
    execFileSync(
      "npx",
      ["expo", "export", "--platform", "all", "--source-maps", "--no-bytecode", "--output-dir", maps],
      { cwd: ROOT, env: { ...process.env, EXPO_PUBLIC_SOLACE_DEMO: "1", NODE_ENV: "production" }, stdio: "inherit" },
    );
    const bundled = packageFolders(filesIn(maps).filter((file) => file.endsWith(".map")));
    // Also what the app asks for by name, should none of its code be a script.
    const asked = Object.keys(require("../package.json").dependencies).map((name) => `node_modules/${name}`);
    const list = collect([...new Set([...bundled, ...asked])].sort());
    fs.writeFileSync(OUT, `${JSON.stringify(list)}\n`);
    console.log(`\n${list.packages.length} packages in ${path.relative(ROOT, OUT)}.`);
  } finally {
    fs.rmSync(maps, { force: true, recursive: true });
  }
}

if (require.main === module) make();

module.exports = { missingFrom };

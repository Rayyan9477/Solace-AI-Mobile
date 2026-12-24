/**
 * Smaller fonts for the web app: WOFF2, with only the characters and icons it
 * shows. Phone apps keep the full files, and so does `npm run web`.
 *
 * Both lists are read from the source, so a new text or icon needs nothing here.
 * A character that was left out, such as one of another alphabet that someone
 * types, is drawn with a font of the system.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const subsetFont = require("subset-font");

const ROOT = path.join(__dirname, "..");
const GLYPHS = require.resolve(
  "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json",
);

/** What people who write in Latin letters type, whether our texts use it or not. */
const RANGES = [
  [0x20, 0x7e],
  [0xa0, 0x17f], // Latin-1 and Latin Extended-A
  [0x218, 0x21b], // Romanian
  [0x2c6, 0x2dd],
  [0x300, 0x36f], // accents typed apart from their letter
  [0x2000, 0x206f], // punctuation, and the spaces in dates and times
  [0x20a0, 0x20c0], // money
  [0x2122, 0x2122],
  [0x2190, 0x2199], // arrows
  [0x2212, 0x2212],
];

/** Everything written in the app: its source and the page around it. */
function sources() {
  const inFolder = (folder) =>
    fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) return entry.name.startsWith("__") ? [] : inFolder(full);
      return /\.(tsx?|json)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
    });
  const files = [...inFolder(path.join(ROOT, "src")), path.join(ROOT, "App.tsx"), path.join(ROOT, "public/index.html")];
  return files.map((file) => fs.readFileSync(file, "utf8")).join("\n");
}

function textCharacters() {
  const characters = new Set();
  for (const [first, last] of RANGES) {
    for (let code = first; code <= last; code += 1) characters.add(String.fromCodePoint(code));
  }
  const text = sources().replace(/\\u\{?([0-9a-fA-F]{4,6})\}?/g, (_all, hex) =>
    String.fromCodePoint(parseInt(hex, 16)),
  );
  for (const character of text) if (character.codePointAt(0) > 0x7f) characters.add(character);
  return [...characters].join("");
}

/**
 * Every icon name that stands in quotes anywhere, and its outline, which the
 * navigation puts together while the app runs. A few too many cost nothing.
 */
function iconNames() {
  const glyphs = JSON.parse(fs.readFileSync(GLYPHS, "utf8"));
  const written = [...sources().matchAll(/["'`]([a-z0-9-]+)["'`]/g)].map(([, name]) => name);
  const names = written.flatMap((name) => [name, `${name}-outline`]);
  return [...new Set(names)].filter((name) => Object.hasOwn(glyphs, name)).sort();
}

function iconCharacters() {
  const glyphs = JSON.parse(fs.readFileSync(GLYPHS, "utf8"));
  return iconNames().map((name) => String.fromCodePoint(glyphs[name])).join("");
}

/**
 * Kerning, ligatures and the other things a browser applies by itself, and
 * figures of one width. Inter's many optional letter shapes are never asked for.
 */
const FEATURES = ["calt", "ccmp", "clig", "kern", "liga", "locl", "mark", "mkmk", "rlig", "tnum"];

const shrink = (font, characters) =>
  subsetFont(font, characters, { targetFormat: "woff2", keepFeatures: FEATURES });

const hashOf = (bytes) => crypto.createHash("md5").update(bytes).digest("hex");

function filesIn(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(full) : [full];
  });
}

/**
 * Puts the smaller fonts into an exported web app. The scripts name the fonts,
 * so they change, and get new names themselves: the old ones are cached forever.
 */
async function shrinkFonts(dist) {
  const addressOf = (file) => `/${path.relative(dist, file).split(path.sep).join("/")}`;
  const text = textCharacters();
  const icons = iconCharacters();
  const renamed = [];
  for (const file of filesIn(dist).filter((name) => name.endsWith(".ttf"))) {
    const name = path.basename(file).split(".")[0];
    const small = await shrink(fs.readFileSync(file), name === "Ionicons" ? icons : text);
    const target = path.join(path.dirname(file), `${name}.${hashOf(small)}.woff2`);
    fs.writeFileSync(target, small);
    fs.rmSync(file);
    renamed.push([addressOf(file), addressOf(target)]);
  }
  if (renamed.length === 0) throw new Error("No fonts in the build.");

  const page = path.join(dist, "index.html");
  let html = fs.readFileSync(page, "utf8");
  const found = new Set();
  for (const script of filesIn(dist).filter((name) => name.endsWith(".js") && name.includes("_expo"))) {
    const before = fs.readFileSync(script, "utf8");
    let after = before;
    for (const [from, to] of renamed) {
      if (!after.includes(from)) continue;
      found.add(from);
      after = after.split(from).join(to);
    }
    if (after === before) continue;
    const newName = script.replace(/-[0-9a-f]+\.js$/, `-${hashOf(after)}.js`);
    fs.writeFileSync(newName, after);
    if (newName !== script) fs.rmSync(script);
    html = html.split(addressOf(script)).join(addressOf(newName));
  }
  const unnamed = renamed.filter(([from]) => !found.has(from));
  if (unnamed.length > 0) throw new Error(`No script asks for ${unnamed[0][0]}.`);
  fs.writeFileSync(page, html);
}

module.exports = { iconNames, shrink, shrinkFonts, textCharacters };

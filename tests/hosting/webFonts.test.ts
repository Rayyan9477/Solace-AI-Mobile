/**
 * @jest-environment node
 *
 * The web app gets fonts with only the characters and icons it shows
 * (scripts/web-fonts.js). Whatever it shows has to be in them. This reads the
 * source with the compiler, apart from how the build finds it.
 */
import { readdirSync, readFileSync } from "fs";
import { basename, dirname, join } from "path";
import ts from "typescript";

import { resolveIconName } from "../../src/shared/components/atoms/display/lucideToIonicons";

// Expo's test setup puts in a decoder that does not know what the font tools read.
globalThis.TextDecoder = require("util").TextDecoder;
const fontverter = require("fontverter");
const { iconNames, shrink, textCharacters } = require("../../scripts/web-fonts");

const ROOT = join(__dirname, "../..");
const VENDOR = join(dirname(require.resolve("@expo/vector-icons/package.json")), "build/vendor/react-native-vector-icons");
const GLYPHS: Record<string, number> = JSON.parse(readFileSync(join(VENDOR, "glyphmaps/Ionicons.json"), "utf8"));

/** The code points a font can draw, from its `cmap` table (formats 4 and 12). */
async function charactersOf(font: Buffer): Promise<Set<number>> {
  const sfnt: Buffer = await fontverter.convert(font, "sfnt");
  let table = 0;
  for (let i = 0; i < sfnt.readUInt16BE(4); i += 1) {
    const at = 12 + i * 16;
    if (sfnt.toString("ascii", at, at + 4) === "cmap") table = sfnt.readUInt32BE(at + 8);
  }
  const codes = new Set<number>();
  for (let i = 0; i < sfnt.readUInt16BE(table + 2); i += 1) {
    const at = table + sfnt.readUInt32BE(table + 4 + i * 8 + 4);
    const format = sfnt.readUInt16BE(at);
    if (format === 12) {
      for (let group = 0; group < sfnt.readUInt32BE(at + 12); group += 1) {
        const from = at + 16 + group * 12;
        for (let code = sfnt.readUInt32BE(from); code <= sfnt.readUInt32BE(from + 4); code += 1) codes.add(code);
      }
    } else if (format === 4) {
      const segments = sfnt.readUInt16BE(at + 6) / 2;
      for (let s = 0; s < segments; s += 1) {
        const last = sfnt.readUInt16BE(at + 14 + s * 2);
        const first = sfnt.readUInt16BE(at + 16 + segments * 2 + s * 2);
        for (let code = first; code <= last && code !== 0xffff; code += 1) codes.add(code);
      }
    }
  }
  return codes;
}

const files = (folder: string): string[] =>
  readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap((entry) => {
    const name = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return entry.name.startsWith("__") ? [] : files(name);
    return /\.tsx?$/.test(name) && !name.includes(".test.") ? [name] : [];
  });

/** Every piece of text in the source, and every name of an icon put together. */
const written: string[] = [];
const putTogether: string[] = [];
for (const file of [...files("src"), "App.tsx"]) {
  const source = ts.createSourceFile(file, readFileSync(join(ROOT, file), "utf8"), ts.ScriptTarget.Latest, true);
  const isIconName = (node: ts.Node): boolean =>
    (ts.isJsxAttribute(node) &&
      (node.name.getText() === "iconName" ||
        (node.name.getText() === "name" && /^(App)?Icon$/.test(node.parent.parent.tagName.getText())))) ||
    (ts.isPropertyAssignment(node) && /^(icon|iconName)$/.test(node.name.getText()));
  const visit = (node: ts.Node, inIconName: boolean): void => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateLiteralToken(node)) {
      written.push(node.text);
    }
    if (inIconName && (ts.isTemplateExpression(node) || (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken))) {
      putTogether.push(node.getText());
    }
    ts.forEachChild(node, (child) => visit(child, inIconName || isIconName(node)));
  };
  visit(source, false);
}

const fontFiles = [...readFileSync(join(ROOT, "App.tsx"), "utf8").matchAll(/from "(@expo-google-fonts\/[^"]+)"/g)].map(
  ([, from]) => join(dirname(require.resolve(from!)), `${from!.includes("inter") ? "Inter" : "Fraunces"}_${from!.split("/")[2]}.ttf`),
);
const textFonts = fontFiles.map((path) => [basename(path), path]);

it.each(textFonts)("keeps every character of our texts in %s", async (_name, path) => {
  const full = readFileSync(path!);
  const before = await charactersOf(full);
  const after = await charactersOf(await shrink(full, textCharacters()));
  const used = new Set([...written.join("")].map((c) => c.codePointAt(0)!));
  // What the full font cannot draw, such as a face, was a system's font before.
  const lost = [...used].filter((code) => before.has(code) && !after.has(code));
  expect(lost.map((code) => String.fromCodePoint(code))).toEqual([]);
  // What people type in Latin letters is there too, and accented capitals.
  for (const c of "AZaz09ÀÿŁőșț’“”…€→") expect([c, !before.has(c.codePointAt(0)!) || after.has(c.codePointAt(0)!)]).toEqual([c, true]);
});

it("keeps every icon that is named anywhere", async () => {
  const font = await shrink(
    readFileSync(join(VENDOR, "Fonts/Ionicons.ttf")),
    iconNames().map((name: string) => String.fromCodePoint(GLYPHS[name]!)).join(""),
  );
  const kept = await charactersOf(font);
  const named = written.map(resolveIconName).filter((name) => name in GLYPHS);
  // Tabs show the filled icon when chosen, and the outline otherwise.
  const needed = named.flatMap((name) => [name, `${name}-outline`]).filter((name) => name in GLYPHS);
  expect(needed.length).toBeGreaterThan(50);
  expect([...new Set(needed)].filter((name) => !kept.has(GLYPHS[name]!))).toEqual([]);
});

// The build finds names that are written out. Of those put together while the
// app runs it only knows `-outline`: write others out, or teach the build.
it("puts no other icon names together while running", () => {
  expect(putTogether.filter((code) => !/^`\$\{[^}]+\}-outline`$/.test(code))).toEqual([]);
});

/**
 * @jest-environment node
 *
 * The page of licenses lists what goes into the app. The web build checks the
 * whole list against what it bundled; this checks what can be seen without one.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const { missingFrom } = require("../../scripts/licenses");
const list = require("../../public/licenses.json");

const ROOT = join(__dirname, "../..");
const manifest = (name: string) => JSON.parse(readFileSync(join(ROOT, "node_modules", name, "package.json"), "utf8"));
const entry = (name: string, version: string) =>
  list.packages.find((item: { name: string; version: string }) => item.name === name && item.version === version);

it("has every package the app asks for, at the version installed, with its text", () => {
  const asked = Object.keys(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).dependencies);
  const missing = asked.filter((name) => !list.texts[entry(name, manifest(name).version)?.text]);
  // If this fails: node scripts/licenses.js
  expect(missing).toEqual([]);
});

it("has the license of each font and of the icons", () => {
  const app = readFileSync(join(ROOT, "App.tsx"), "utf8");
  const families = new Set([...app.matchAll(/@expo-google-fonts\/([a-z]+)/g)].map(([, family]) => family!));
  expect(families.size).toBeGreaterThan(0);
  for (const family of families) {
    const name = `${family[0]!.toUpperCase()}${family.slice(1)} (font)`;
    const font = entry(name, manifest(`@expo-google-fonts/${family}`).version);
    expect(list.texts[font?.text]).toContain("SIL Open Font License");
  }
  expect(entry("Ionicons (icons)", "")).toBeDefined();
});

it("notices a package that is bundled and not listed", () => {
  const folder = mkdtempSync(join(tmpdir(), "solace-map-"));
  const map = join(folder, "app.js.map");
  writeFileSync(map, JSON.stringify({ sources: ["/x/node_modules/react/index.js", "/x/node_modules/fuse.js/dist/a.js"] }));
  const without = { ...list, packages: list.packages.filter((item: { name: string }) => item.name !== "fuse.js") };

  expect(missingFrom(list, [map])).toEqual([]);
  expect(missingFrom(without, [map])).toEqual([`fuse.js@${manifest("fuse.js").version}`]);
  rmSync(folder, { force: true, recursive: true });
});

/**
 * @jest-environment node
 *
 * Only the fonts the app loads are put into it. From the top of a font package,
 * all its weights would come along: 9 MB instead of 2 MB.
 */
import { readFileSync } from "fs";
import { join } from "path";

const app = readFileSync(join(__dirname, "../../App.tsx"), "utf8");

it("takes each font from the folder of its weight", () => {
  const taken = [...app.matchAll(/from "(@expo-google-fonts\/[^"]+)"/g)].map(([, from]) => from!);
  expect(taken.length).toBeGreaterThan(0);
  expect(taken.filter((from) => from.split("/").length !== 3)).toEqual([]);
});

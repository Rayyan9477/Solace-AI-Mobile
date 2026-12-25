/**
 * Every page has to follow the colors that were chosen in the settings. A
 * component that takes them from `@/shared/theme` directly keeps those of
 * Cosmic Night, whatever was chosen, and nothing else notices.
 */
import fs from "fs";
import path from "path";

const SRC = path.resolve(__dirname, "..", "..", "..");

/** The crash page has to work when nothing else does, the theme included. */
const ALLOWED = ["app/CrashScreen.tsx"];
/** Kept for later, on no page now. */
const ON_NO_PAGE = [
  "shared/components/organisms/dashboard/ScoreCard.tsx",
  "shared/components/organisms/dashboard/StatCard.tsx",
];

const sources = (fs.readdirSync(SRC, { recursive: true }) as string[])
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"));

it("reaches the source files", () => {
  expect(sources.length).toBeGreaterThan(120);
});

it("lets no component take its colors from anywhere but the theme in use", () => {
  const fixed = sources.filter((file) =>
    /import \{[^}]*\b(palette|colors)\b[^}]*\} from "[^"]*theme(\/colors|\/index)?";/.test(
      fs.readFileSync(path.join(SRC, file), "utf8"),
    ),
  );
  expect(fixed.sort()).toEqual([...ALLOWED, ...ON_NO_PAGE].sort());
});

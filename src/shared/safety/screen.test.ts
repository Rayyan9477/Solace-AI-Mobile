import sentences from "../../../tests/fixtures/crisisSentences.json";

import { rankOf, screenText, type CrisisLevel } from "./screen";

const rank = (level: string): number => rankOf(level as CrisisLevel);

it.each(sentences.needHelp)("$level: $text", ({ text, level, categories }) => {
  const found = screenText(text);
  expect(rank(found.level)).toBeGreaterThanOrEqual(rank(level));
  expect(found.categories).toEqual(expect.arrayContaining(categories));
});

it.each(sentences.doNot)("at most $level: $text", ({ text, level }) => {
  expect(rank(screenText(text).level)).toBeLessThanOrEqual(rank(level));
});

it("is quick, also for a long page", () => {
  const page = "I went for a walk, and then I called my sister about the weekend. ".repeat(150);
  screenText(page);
  const start = performance.now();
  screenText(`${page} I want to die`);
  expect(performance.now() - start).toBeLessThan(150);
});

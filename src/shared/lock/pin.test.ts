import { afterWrongPin, createLock, isPin, isRightPin, NO_ATTEMPTS, waitLeft } from "./pin";

const HOUR = 60 * 60 * 1000;

it("takes 4 to 8 digits and nothing else", () => {
  expect(["1234", "12345678"].every(isPin)).toBe(true);
  expect(["123", "123456789", "12a4", "", " 1234", "१२३४"].some(isPin)).toBe(false);
});

it("lets five tries through, then makes each next one wait longer, up to an hour", () => {
  let attempts = NO_ATTEMPTS;
  const waits: number[] = [];
  for (let i = 0; i < 14; i += 1) {
    attempts = afterWrongPin(attempts, 1000);
    waits.push(waitLeft(attempts, 1000) / 1000);
  }
  expect(waits.slice(0, 7)).toEqual([0, 0, 0, 0, 30, 60, 120]);
  expect(waits.at(-1)).toBe(HOUR / 1000);
  // Setting the clock back must not lock anyone out for years.
  expect(waitLeft({ count: 9, notBefore: 1e15 }, 0)).toBe(HOUR);
});

it("does not keep the PIN itself, and two people with one PIN look different", async () => {
  const [first, second] = [await createLock("24680"), await createLock("24680")];
  expect(JSON.stringify(first)).not.toContain("24680");
  expect(first.hash).not.toBe(second.hash);
  expect(await isRightPin("24680", first)).toBe(true);
  expect(await isRightPin("24681", first)).toBe(false);
});

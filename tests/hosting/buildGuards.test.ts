/**
 * @jest-environment node
 *
 * `npm run build:web` stops before building when what it was given would
 * publish something broken.
 */
import { spawnSync } from "child_process";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const ROOT = join(__dirname, "../..");
const USERS = "EXPO_PUBLIC_SOLACE_USER_SERVICE_URL";
const CHAT = "EXPO_PUBLIC_SOLACE_ORCHESTRATOR_URL";
const SUPPORT = "EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL";
const REPORTS = "EXPO_PUBLIC_SOLACE_ERROR_REPORT_URL";
const GOOD = { [CHAT]: "https://chat.example.test", [USERS]: "https://users.example.test" };

/** In place of the real `npx`, so that a build that starts is seen, and does nothing. */
let bin: string;
beforeAll(() => {
  bin = mkdtempSync(join(tmpdir(), "solace-guards-"));
  writeFileSync(join(bin, "npx"), `#!/bin/sh\n: > "${join(bin, "started")}"\nexit 7\n`);
  chmodSync(join(bin, "npx"), 0o755);
});
afterAll(() => rmSync(bin, { force: true, recursive: true }));

function build(env: Record<string, string>, ...flags: string[]) {
  rmSync(join(bin, "started"), { force: true });
  const { status, stderr } = spawnSync(
    process.execPath,
    [join(ROOT, "scripts/build-web.js"), ...flags],
    { encoding: "utf8", env: { ...env, PATH: bin } as unknown as NodeJS.ProcessEnv },
  );
  return { said: stderr, started: existsSync(join(bin, "started")), status };
}

it.each<[string, Record<string, string>, string[], string]>([
  ["no addresses", {}, [], `Set ${USERS} and ${CHAT}, or pass --demo`],
  ["one address", { [USERS]: GOOD[USERS]! }, [], `Set ${CHAT}, or pass --demo`],
  ["a blank address", { ...GOOD, [CHAT]: "  " }, [], `Set ${CHAT}`],
  ["an http address", { ...GOOD, [USERS]: "http://users.example.test" }, [], `${USERS} has to start with https://`],
  ["something that is no address", { ...GOOD, [CHAT]: "chat please" }, [], `${CHAT} is not an address`],
  ["--demo and an address", { [USERS]: GOOD[USERS]! }, ["--demo"], `--demo was given, but ${USERS} is set`],
  ["a bad support address", { ...GOOD, [SUPPORT]: "help at example" }, [], `${SUPPORT} is not an email address`],
  ["a support address that adds to the mail", { ...GOOD, [SUPPORT]: "a@b.test?bcc=c@d.test" }, [], "is not an email address"],
  ["an http address for reports", { ...GOOD, [REPORTS]: "http://errors.example.test" }, [], `${REPORTS} has to start with https://`],
])("stops at %s, and says why", (_name, env, flags, why) => {
  const { said, started, status } = build(env, ...flags);
  expect(said).toContain("Not built.");
  expect(said).toContain(why);
  expect([status, started]).toEqual([1, false]);
});

it.each<[string, Record<string, string>, string[]]>([
  ["both addresses", GOOD, []],
  ["--demo alone", {}, ["--demo"]],
])("goes on to build with %s", (_name, env, flags) => {
  const { said, started } = build(env, ...flags);
  expect(said).not.toContain("Not built.");
  expect(started).toBe(true);
});

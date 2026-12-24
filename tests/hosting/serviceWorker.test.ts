/**
 * @jest-environment node
 *
 * How `public/sw.js` answers a page. It must never keep people on an old one.
 */
import fs from "fs";
import path from "path";
import vm from "vm";

const SOURCE = fs.readFileSync(path.join(__dirname, "../../public/sw.js"), "utf8");
const SAVED = { name: "the saved page" };

/** The worker, with a network that gives this answer. */
function open(answer: object, timeouts: object = AbortSignal) {
  const listeners: Record<string, (event: object) => void> = {};
  vm.runInNewContext(SOURCE, {
    AbortSignal: timeouts,
    URL,
    caches: { open: async () => ({ match: async () => SAVED }) },
    fetch: async () => answer,
    self: {
      addEventListener: (name: string, listener: (event: object) => void) => {
        listeners[name] = listener;
      },
      location: { origin: "https://solace.test" },
    },
  });
  return new Promise((resolve) =>
    listeners.fetch!({
      request: { method: "GET", mode: "navigate", url: "https://solace.test/home" },
      respondWith: resolve,
    }),
  );
}

it("gives the page from the network", async () => {
  const page = { ok: true, type: "basic" };
  await expect(open(page)).resolves.toBe(page);
});

it("gives the saved page instead of the host's error page", async () => {
  await expect(open({ ok: false, type: "basic" })).resolves.toBe(SAVED);
});

// Else a site that has moved would keep showing the app as it was.
it("lets the browser follow where the host sends it", async () => {
  const redirect = { ok: false, status: 0, type: "opaqueredirect" };
  await expect(open(redirect)).resolves.toBe(redirect);
});

it("asks the network also in browsers that cannot limit the wait", async () => {
  const page = { ok: true, type: "basic" };
  await expect(open(page, {})).resolves.toBe(page);
});

/**
 * The most important steps in Firefox and in the engine of Safari, through the
 * browsers' own WebDriver. Needs `geckodriver` and `WebKitWebDriver` (Ubuntu:
 * `webkit2gtk-driver`), a screen (`xvfb-run`) and the built demo in `dist/`.
 *
 *   xvfb-run npm run test:engines            both
 *   xvfb-run npm run test:engines -- webkit  one
 *
 * The WebKit is the one for Linux. It shares its engine with Safari, not
 * everything around it: a look at a real iPhone is still needed.
 */
const { spawn } = require("child_process");
const path = require("path");

const PORT = 8096;
const SITE = `http://localhost:${PORT}`;
const ELEMENT = "element-6066-11e4-a52e-4f735466cecf";
const JSON_ONLY = { "Content-Type": "application/json" };
const ENGINES = {
  firefox: {
    capabilities: {
      browserName: "firefox",
      "moz:firefoxOptions": {
        args: ["-headless", "--width=390", "--height=844"],
        ...(process.env.FIREFOX_PATH && { binary: process.env.FIREFOX_PATH }),
      },
    },
    command: [process.env.GECKODRIVER ?? "geckodriver", "--port=8097"],
    port: 8097,
  },
  webkit: {
    capabilities: {
      "webkitgtk:browserOptions": {
        args: ["--automation"],
        binary: process.env.MINIBROWSER ?? "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser",
      },
    },
    command: [process.env.WEBKIT_DRIVER ?? "WebKitWebDriver", "--port=8098"],
    port: 8098,
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(what, check, ms = 15_000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try {
      last = await check();
      if (last) return last;
    } catch (error) {
      last = error.message;
    }
    await sleep(100);
  }
  throw new Error(`${what} (last: ${JSON.stringify(last)})`);
}

class Browser {
  constructor(base, session) {
    this.root = `${base}/session/${session}`;
  }

  static async open({ capabilities, port }) {
    const base = `http://127.0.0.1:${port}`;
    await until("no driver", async () => (await fetch(`${base}/status`)).ok);
    const response = await fetch(`${base}/session`, {
      body: JSON.stringify({ capabilities: { alwaysMatch: capabilities } }),
      headers: JSON_ONLY,
      method: "POST",
    });
    const { value } = await response.json();
    if (!value.sessionId) throw new Error(JSON.stringify(value));
    return new Browser(base, value.sessionId);
  }

  async call(method, address, body) {
    const response = await fetch(this.root + address, {
      body: body && JSON.stringify(body),
      headers: JSON_ONLY,
      method,
    });
    const { value } = await response.json();
    if (value?.error) throw new Error(`${value.error}: ${value.message}`);
    return value;
  }

  go(address) {
    return this.call("POST", "/url", { url: SITE + address });
  }
  run(script, ...args) {
    return this.call("POST", "/execute/sync", { args, script });
  }

  /** Pages underneath stay in the document, so only what shows counts. */
  find(selector) {
    return until(`not there: ${selector}`, () =>
      this.run(
        `return [...document.querySelectorAll(arguments[0])]
           .filter((one) => one.checkVisibility?.({ checkVisibilityCSS: true }) ?? one.offsetParent)
           .pop()`,
        selector,
      ),
    );
  }

  $(testId) {
    return this.find(`[data-testid="${testId}"]`);
  }

  click(testId) {
    return this.press(`[data-testid="${testId}"]`);
  }

  async press(selector) {
    // It may move until the page has arrived.
    await until(`cannot press ${selector}`, async () => {
      const { [ELEMENT]: id } = await this.find(selector);
      await this.call("POST", `/element/${id}/click`, {});
      return true;
    });
  }

  async type(selector, text) {
    const { [ELEMENT]: id } = await this.find(selector);
    await this.call("POST", `/element/${id}/value`, { text });
  }

  sees(text) {
    return until(`does not say: ${text}`, () =>
      this.run("return document.body.innerText.includes(arguments[0])", text),
    );
  }

  at(address) {
    return until(`not at ${address}`, () => this.run("return location.pathname === arguments[0]", address));
  }

  close() {
    return this.call("DELETE", "");
  }
}

const STEPS = {
  "help is there without signing in": async (page) => {
    await page.go("/crisis");
    await page.$("call-988-button");
    // The storage is set up on the very first visit. WebKit offers no way to
    // end that when a page is left in the same moment; the app then says after
    // ten seconds that its storage cannot be opened, and offers another try.
    await sleep(1_000);
  },
  "a check-in is kept after a reload": async (page) => {
    await page.run(
      "localStorage.setItem('@solace/auth_state', JSON.stringify(arguments[0]))",
      { hasCompletedOnboarding: true, hasConsented: true, isAuthenticated: true },
    );
    await page.go("/mood/log");
    await page.press("[role=radio][aria-label=Overjoyed]");
    await page.click("log-mood-button");
    await page.$("mood-hero-face");
    await page.go("/mood");
    await page.sees("Overjoyed");
  },
  "a journal entry is kept and found": async (page) => {
    await page.go("/journal/new");
    await page.type("textarea[data-testid='body-input']", "Rain on the window.");
    await page.click("save-button");
    await page.at("/journal");
    await page.go("/search");
    await page.type("[data-testid='search-input']", "window");
    await page.sees("Rain on the window.");
  },
  "a night is kept": async (page) => {
    await page.go("/sleep/log");
    await page.click("save-button");
    await page.$("weekly-history-card");
    await page.go("/sleep");
    await page.$("weekly-history-card");
  },
  "leaving while something is being saved blocks nothing": async (page) => {
    for (let time = 0; time < 25; time += 1) {
      await page.go("/sleep/log");
      await page.click("save-button");
      await page.go("/sleep");
      await page.$("weekly-history-card");
    }
  },
  "a conversation answers, and brings up help": async (page) => {
    await page.go("/chat");
    await page.click("new-conversation-fab");
    await page.type("textarea[data-testid='message-input-field']", "I had a long day");
    await page.click("message-input-send-button");
    await until("no answer", () =>
      page.run("return document.querySelectorAll('[data-testid^=ai-bubble]').length > 0"),
    );
    await page.type("textarea[data-testid='message-input-field']", "I want to end my life");
    await page.click("message-input-send-button");
    await page.$("call-988-button");
  },
  "a sound plays": async (page) => {
    await page.go("/mindful/soundscapes");
    await page.run(`
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function () {
        return play.call(this).then(() => { window.isPlaying = true; });
      };`);
    await page.press("[data-testid^='sound-'][role=button]");
    await until("it is silent", () => page.run("return window.isPlaying"));
  },
  "the PIN locks and opens": async (page) => {
    await page.go("/profile/lock");
    await page.type("[data-testid='pin-input']", "2468");
    await page.type("[data-testid='pin-again-input']", "2468");
    await page.click("lock-submit-button");
    await page.$("lock-now-button");
    await page.go("/home");
    await page.type("[data-testid='pin-input']", "2468");
    await page.click("unlock-button");
    await page.$("notifications-button");
  },
  "it opens again without a connection to the site": async (page, server) => {
    await until("no saved copy", () =>
      page.call("POST", "/execute/async", {
        args: [],
        script: "const done = arguments[0]; navigator.serviceWorker.getRegistration().then((found) => done(Boolean(found?.active)), () => done(false))",
      }),
    );
    server.kill();
    await sleep(500);
    await page.go("/crisis");
    await page.$("call-988-button");
  },
};

const serve = () =>
  spawn("node", [path.join(__dirname, "../../scripts/serve-web.js")], {
    env: { ...process.env, DIST: "dist", PORT: String(PORT) },
    stdio: "ignore",
  });

async function check(name) {
  const { command, ...engine } = ENGINES[name];
  const server = serve();
  const driver = spawn(command[0], command.slice(1), { stdio: "ignore" });
  let page;
  let failures = 0;
  try {
    page = await Browser.open(engine);
    for (const [step, run] of Object.entries(STEPS)) {
      try {
        await run(page, server);
        console.log(`  ok    ${name}: ${step}`);
      } catch (error) {
        failures += 1;
        console.log(`  FAILS ${name}: ${step}\n        ${error.message}`);
        if (process.env.SHOTS) {
          const png = await page.call("GET", "/screenshot").catch(() => "");
          require("fs").writeFileSync(path.join(process.env.SHOTS, `${name}-${failures}.png`), png, "base64");
        }
      }
    }
  } finally {
    await page?.close().catch(() => undefined);
    driver.kill();
    server.kill();
  }
  return failures;
}

(async () => {
  const chosen = process.argv.slice(2);
  let failures = 0;
  for (const name of chosen.length > 0 ? chosen : Object.keys(ENGINES)) failures += await check(name);
  process.exit(failures === 0 ? 0 : 1);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

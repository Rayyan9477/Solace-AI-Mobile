/** What the browser tests share. */
import { expect, test as base, type Locator, type Page } from "@playwright/test";

export { expect };

const SIGNED_IN = { hasCompletedOnboarding: true, hasConsented: true, isAuthenticated: true };

export class App {
  /** Console errors a test brings about on purpose. */
  readonly expected: RegExp[] = [];

  constructor(readonly page: Page) {}

  /** Pages underneath stay in the document, so only what shows counts. */
  $(testId: string): Locator {
    return this.page.locator(`[data-testid="${testId}"]:visible`).last();
  }

  async open(path: string): Promise<void> {
    await this.page.goto(path);
  }

  /** As someone who went through sign-up and onboarding before. */
  async openSignedIn(path: string, state: object = SIGNED_IN): Promise<void> {
    await this.page.addInitScript((value) => {
      const key = "@solace/auth_state";
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    }, JSON.stringify(state));
    await this.open(path);
  }
}

/** Every test fails on an error in the console, whatever else it checks. */
export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      // Being offline is reported as an error, and is tested on purpose.
      // So are refusals by the server.
      if (/ERR_INTERNET_DISCONNECTED|ERR_FAILED|status of 40[13]/.test(message.text())) return;
      errors.push(message.text());
    });
    const app = new App(page);
    await use(app);
    expect(errors.filter((error) => !app.expected.some((known) => known.test(error)))).toEqual([]);
  },
});

/** @jest-environment node */
import { askPermission, getPermission, onOpened, showNow } from "./deliver.web";

const world = globalThis as unknown as Record<string, unknown>;
const shown: { title: string; options: NotificationOptions; onclick?: () => void }[] = [];
class FakeNotification {
  static permission: NotificationPermission = "granted";
  static requestPermission = jest.fn(async () => FakeNotification.permission);
  close = jest.fn();
  constructor(readonly title: string, readonly options: NotificationOptions) {
    shown.push(this as never);
  }
}
const before = { Notification: world.Notification, navigator: world.navigator, window: world.window };
const setWorker = (serviceWorker: unknown): void => {
  Object.defineProperty(world, "navigator", { configurable: true, value: { serviceWorker } });
};

beforeEach(() => {
  shown.length = 0;
  world.Notification = FakeNotification;
  world.window = { focus: jest.fn() };
  FakeNotification.permission = "granted";
  setWorker(undefined);
});
afterAll(() => {
  Object.defineProperty(world, "navigator", { configurable: true, value: before.navigator });
  world.Notification = before.Notification;
  world.window = before.window;
});

it("copes with a browser that has no notifications", async () => {
  delete world.Notification;
  expect(await getPermission()).toBe("unsupported");
  expect(await askPermission()).toBe("unsupported");
  await expect(showNow("id", "mood")).resolves.toBeUndefined();
});

it("shows nothing without permission", async () => {
  FakeNotification.permission = "denied";
  await showNow("id", "mood");
  expect(shown).toHaveLength(0);
});

it("shows one per reminder, and opens the right page on a click", async () => {
  const opened = jest.fn();
  const stop = onOpened(opened);
  await showNow("mood:1", "mood");
  expect(shown[0]).toMatchObject({ options: { tag: "mood:1" }, title: "Solace" });
  shown[0]!.onclick?.();
  expect(opened).toHaveBeenCalledWith("mood");
  stop();
  shown[0]!.onclick?.();
  expect(opened).toHaveBeenCalledTimes(1);
});

it("goes through the service worker where there is one, as phones require", async () => {
  const showNotification = jest.fn();
  setWorker({ getRegistration: async () => ({ showNotification }) });
  await showNow("mood:1", "mood");
  expect(showNotification).toHaveBeenCalledTimes(1);
  expect(shown).toHaveLength(0);
});

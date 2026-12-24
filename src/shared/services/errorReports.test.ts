import { ApiError } from "./backend/http";
import { describeError, startErrorReports } from "./errorReports";
import { logSilentFailure, setSilentFailureReporter } from "../utils/logSilentFailure";

const realFetch = global.fetch;
const send = jest.fn(async (_url: string, _init: { body: string }) => ({}));
beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  send.mockClear();
  global.fetch = send as never;
});
afterEach(() => {
  setSilentFailureReporter(null);
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

it("never repeats what an error says, because that can be what someone wrote", () => {
  const error = new Error("near 'I hate my job': syntax error");
  error.stack =
    "Error: near 'I hate my job': syntax error\n" +
    "    at save I hate my job (https://solace.example.com/_expo/static/js/web/index-0a1b.js:12:345)\n" +
    "    at https://solace.example.com/journal/9c1d:1:2";
  const report = describeError({ context: { body: "I hate my job" }, error, operation: "journal.create" });
  expect(report).toMatchObject({
    kind: "Error",
    operation: "journal.create",
    places: ["/_expo/static/js/web/index-0a1b.js:12:345"],
  });
  expect(JSON.stringify(report)).not.toMatch(/hate|9c1d|example/);
  // Not even through a name.
  error.name = "I hate my job";
  expect(describeError({ error, operation: "I hate my job" })).toMatchObject({
    kind: "Error",
    operation: "unknown",
  });
});

it("says what a server answered", () => {
  const error = new ApiError("server", 503, false, "UNAVAILABLE");
  expect(describeError({ error, operation: "chat.send" }).kind).toBe("ApiError:server:503:UNAVAILABLE");
});

it("sends nothing without an address", () => {
  startErrorReports(null);
  logSilentFailure("mood.create", new Error("x"));
  expect(send).not.toHaveBeenCalled();
});

it("sends each fault once, and stops after ten", () => {
  startErrorReports("https://errors.example.com/solace");
  logSilentFailure("mood.create", new TypeError("a"));
  logSilentFailure("mood.create", new TypeError("a"));
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(
    "https://errors.example.com/solace",
    expect.objectContaining({ credentials: "omit", method: "POST" }),
  );
  for (let index = 0; index < 20; index += 1) logSilentFailure(`operation.${index}`, "x");
  expect(send).toHaveBeenCalledTimes(10);
});

it("keeps a crisis, a wrong password and a lost connection to itself", () => {
  startErrorReports("https://errors.example.com/solace");
  logSilentFailure("chat.send", new ApiError("rejected", 422, true, "CRISIS_DETECTED"));
  logSilentFailure("auth.signIn", new ApiError("unauthorized", 401));
  logSilentFailure("chat.send", new ApiError("network"));
  expect(send).not.toHaveBeenCalled();
});

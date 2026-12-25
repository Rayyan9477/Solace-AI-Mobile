/** The database engine is asked for when the app starts, and only once. */
import { openSqlite, startEngineDownload } from "./openSqlite.web";

jest.mock("sql.js/dist/sql-wasm-browser.wasm", () => "/engine.wasm", { virtual: true });
const mockInit = jest.fn(async (_options: object) => ({}));
jest.mock("sql.js/dist/sql-wasm-browser.js", () => ({
  __esModule: true,
  default: (options: object) => mockInit(options),
}));
jest.mock("./webDatabase", () => ({ openWebDatabase: async () => "database" }));

const engine = new ArrayBuffer(4);
const answer = { arrayBuffer: async () => engine, ok: true };

it("opens the diary with the file asked for at the start, and asks again after a failure", async () => {
  const fetch = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(answer);
  global.fetch = fetch;

  await expect(startEngineDownload()).rejects.toThrow("offline");

  void startEngineDownload();
  await expect(openSqlite("diary")).resolves.toBe("database");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(mockInit).toHaveBeenCalledWith({ wasmBinary: engine });
});

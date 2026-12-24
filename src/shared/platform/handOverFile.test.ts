/** The exported diary goes where someone sends it, and does not stay behind. */
import { shareAsync } from "expo-sharing";

import { forgetHandedOver, handOverFile } from "./handOverFile";

const mockFiles = new Map<string, string>();
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn(async () => undefined) }));
jest.mock("expo-file-system", () => {
  class Directory {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join("/");
    }
    get exists() {
      return [...mockFiles.keys()].some((name) => name.startsWith(this.uri));
    }
    create() {}
    delete() {
      for (const name of [...mockFiles.keys()]) {
        if (name.startsWith(this.uri)) mockFiles.delete(name);
      }
    }
  }
  class File {
    uri: string;
    constructor(parent: Directory, name: string) {
      this.uri = `${parent.uri}/${name}`;
    }
    create() {}
    write(text: string) {
      mockFiles.set(this.uri, text);
    }
  }
  return { Directory, File, Paths: { cache: "cache" } };
});

it("shares a file, and removes it with the next one and at the next start", async () => {
  await handOverFile("solace-2026-12-24.json", "{}");
  expect(shareAsync).toHaveBeenCalledWith(
    "cache/handed-over/solace-2026-12-24.json",
    expect.objectContaining({ mimeType: "application/json" }),
  );
  await handOverFile("solace-2026-12-25.json", "{}");
  expect([...mockFiles.keys()]).toEqual(["cache/handed-over/solace-2026-12-25.json"]);
  forgetHandedOver();
  expect(mockFiles.size).toBe(0);
});

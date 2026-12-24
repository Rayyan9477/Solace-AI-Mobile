/** Hands a file to whatever the person picks: Files, mail, another app. */
import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";

import { logSilentFailure } from "../utils/logSilentFailure";

const folder = (): Directory => new Directory(Paths.cache, "handed-over");

export async function handOverFile(name: string, content: string | Uint8Array): Promise<void> {
  forgetHandedOver();
  folder().create();
  const file = new File(folder(), name);
  file.create();
  file.write(content);
  // It stays for now: on Android the other app may only read it later.
  await shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json" });
}

/** Such a file holds a whole diary. Called at every start and when erasing. */
export function forgetHandedOver(): void {
  try {
    if (folder().exists) folder().delete();
  } catch (error) {
    logSilentFailure("handedOver.delete", error);
  }
}

/** Saves a file where the browser saves its downloads. */
export async function handOverFile(name: string, content: string | Uint8Array): Promise<void> {
  const type = typeof content === "string" ? "application/json" : "application/octet-stream";
  const url = URL.createObjectURL(new Blob([content as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari reads it only a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The browser keeps no copy. */
export const forgetHandedOver = (): void => undefined;

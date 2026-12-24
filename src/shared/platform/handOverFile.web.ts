/** Saves a file where the browser saves its downloads. */
export async function handOverFile(name: string, json: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari reads it only a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The browser keeps no copy. */
export const forgetHandedOver = (): void => undefined;

/** Loaded when the page is opened, so that the app does not carry it. */
import type { Licenses } from "./licenses";

export async function loadLicenses(): Promise<Licenses> {
  const response = await fetch("/licenses.json");
  if (!response.ok) throw new Error(`The licenses did not load (${response.status})`);
  return response.json();
}

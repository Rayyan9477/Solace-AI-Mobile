/**
 * The list of packages in the app and their licences, written by
 * `scripts/licenses.js`. Here it is part of the app; in browsers it is loaded
 * when asked for (`licenses.web.ts`).
 */
export interface Licenses {
  packages: { license: string; name: string; text: number; version: string }[];
  /** Each text once; `text` above says which one. */
  texts: string[];
}

export async function loadLicenses(): Promise<Licenses> {
  return require("../../../public/licenses.json") as Licenses;
}

/** Something someone wrote or logged is on the device now. */
import { announce } from "./announce";
import { keepStorage } from "./keepStorage";

export function confirmSaved(): void {
  keepStorage();
  announce("Saved");
}

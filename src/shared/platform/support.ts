/** Where people can write to. Set at build time; without it nothing offers to. */
import { APP_VERSION } from "./version";

export function supportEmail(): string | null {
  const address = process.env.EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL?.trim() ?? "";
  return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(address) ? address : null;
}

/** Opens in the person's own mail program, where they see all of it first. */
export function mailTo(address: string, subject: string, body = ""): string {
  const query = [`subject=${encodeURIComponent(`${subject} (Solace ${APP_VERSION})`)}`];
  if (body) query.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${address}?${query.join("&")}`;
}

/** Compact age of a timestamp: "now", "3m ago", "2h ago", "1d ago", "1w ago". */
export function formatTimeAgo(ms: number): string {
  const delta = Math.max(0, Date.now() - ms);
  if (delta < 60_000) return "now";
  if (delta < 3_600_000) return `${Math.round(delta / 60_000)}m ago`;
  if (delta < 86_400_000) return `${Math.round(delta / 3_600_000)}h ago`;
  if (delta < 7 * 86_400_000) return `${Math.round(delta / 86_400_000)}d ago`;
  return `${Math.round(delta / (7 * 86_400_000))}w ago`;
}

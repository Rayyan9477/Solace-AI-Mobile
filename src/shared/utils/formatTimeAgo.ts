/** How long ago, in short words: "now", "3 min ago", "2 h ago", "yesterday", "4 days ago", "2 weeks ago". */
export function formatTimeAgo(ms: number): string {
  const minutes = Math.max(0, Date.now() - ms) / 60_000;
  if (minutes < 1) return "now";
  if (minutes < 59.5) return `${Math.round(minutes)} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  const weeks = Math.round(days / 7);
  return weeks === 1 ? "last week" : `${weeks} weeks ago`;
}

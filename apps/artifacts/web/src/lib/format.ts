const MIN = 60_000;

export function ago(at: number, now = Date.now()): string {
  const d = Math.max(0, now - at);
  if (d < MIN) return "just now";
  if (d < 60 * MIN) return `${Math.floor(d / MIN)}m ago`;
  if (d < 24 * 60 * MIN) return `${Math.floor(d / (60 * MIN))}h ago`;
  if (d < 7 * 24 * 60 * MIN) return `${Math.floor(d / (24 * 60 * MIN))}d ago`;
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** "3m", "2h": the short form a version chip has room for. */
export function agoShort(at: number, now = Date.now()): string {
  return ago(at, now).replace(" ago", "").replace("just now", "now");
}

export function countLabel(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export function initials(name: string): string {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function hoursUntil(at: number, now = Date.now()): string {
  const h = Math.max(1, Math.ceil((at - now) / (60 * MIN)));
  return h === 1 ? "in about an hour" : `in about ${h} hours`;
}

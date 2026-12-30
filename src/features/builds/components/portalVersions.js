// Shared wording and formatting for the Portal Versions screen.

export const PORTALS = [
  { value: "ADMIN", label: "Admin" },
  { value: "MERCHANT", label: "Merchant" },
  { value: "CUSTOMER", label: "Customer" },
  { value: "SYSTEM", label: "System Console" },
];
// Rows may name a portal without a card here (the backend also tracks POS).
const EXTRA_LABELS = { POS: "POS" };
export const portalLabel = (value) => PORTALS.find((p) => p.value === value)?.label ?? EXTRA_LABELS[value] ?? value ?? "—";

// The list's tabs, in the order the screen shows them. OUTDATED also
// covers FAR_BEHIND, NO_BUILD and BELOW_MINIMUM, and an idle tab counts
// only under IDLE (the backend's grouping).
export const TABS = ["ALL", "OUTDATED", "LATEST", "IDLE"];

export const STATUS = {
  LATEST: { label: "Latest", tone: "active", hint: "On the newest build" },
  OUTDATED: { label: "Outdated", tone: "pending", hint: "1–2 builds behind" },
  FAR_BEHIND: { label: "Far behind", tone: "rejected", hint: "3 or more builds behind" },
  BELOW_MINIMUM: { label: "Below minimum", tone: "rejected", hint: "Older than the portal's minimum build: blocked until it reloads" },
  NO_BUILD: { label: "No build", tone: "rejected-outline", hint: "The tab sends no build: an old build" },
  UNREGISTERED: { label: "Unregistered", tone: "inactive", hint: "A build CI never registered, e.g. a developer's own" },
};

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const UNITS = [
  ["day", 86400],
  ["hour", 3600],
  ["min", 60],
];

/** "2 days", "3 hours", "5 mins", "just now"; "—" for no time. */
export function timeSince(value, now = Date.now()) {
  if (!value) return "—";
  const seconds = Math.max(0, (now - new Date(value).getTime()) / 1000);
  if (Number.isNaN(seconds)) return "—";
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return plural(Math.floor(seconds / size), unit);
  }
  return "just now";
}

export const ago = (value, now) => {
  const since = timeSince(value, now);
  return since === "—" || since === "just now" ? since : `${since} ago`;
};

/** Open tabs that a minimum at `commit` sends to reload: those on every older release (the list is newest first). */
export function tabsBelow(releases, commit) {
  const at = releases.findIndex((r) => r.commit === commit);
  if (!commit || at < 0) return 0;
  return releases.slice(at + 1).reduce((sum, r) => sum + (Number(r.sessions) || 0), 0);
}

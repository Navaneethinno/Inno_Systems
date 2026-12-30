// Shared wording and formatting for the Portal Versions screen.

// In the order the cards show. web: a web portal, with builds behind and a
// minimum set here; the apps' minimum is per institution (App Versions) and
// POS has none.
export const PORTALS = [
  { value: "ADMIN", label: "Admin", using: "Admin portal", icon: "monitor", web: true },
  { value: "SYSTEM", label: "System Console", using: "System Console", icon: "monitor", web: true },
  { value: "CUSTOMER", label: "Customer web", using: "Customer web", icon: "globe", web: true },
  { value: "MERCHANT", label: "Merchant web", using: "Merchant web", icon: "globe", web: true },
  { value: "CUSTOMER_APP", label: "Customer App", using: "Customer app", icon: "smartphone" },
  { value: "MERCHANT_APP", label: "Merchant App", using: "Merchant app", icon: "smartphone" },
  { value: "POS", label: "POS", using: "POS", icon: "receipt" },
];
const portalOf = (value) => PORTALS.find((p) => p.value === value);
export const portalLabel = (value) => portalOf(value)?.label ?? value ?? "—";
export const isWebPortal = (value) => Boolean(portalOf(value)?.web);
export const isAppPortal = (value) => value === "CUSTOMER_APP" || value === "MERCHANT_APP";
export const usingOf = (value) => portalOf(value) ?? { using: value || "—", icon: "monitor" };

export const PLATFORMS = { ANDROID: "Android", IOS: "iOS", POS: "POS" };

/** user_kind in plain words: Staff, System, Customer, Merchant or POS terminal. */
export function kindLabel(kind = "") {
  const k = kind.toUpperCase();
  if (k === "STAFF") return "Staff";
  if (k === "SYSTEM") return "System";
  if (k.startsWith("CUST")) return "Customer";
  if (k.startsWith("MERCHANT")) return "Merchant";
  if (k.startsWith("POS")) return "POS terminal";
  return kind;
}

// The list's tabs, in the order the screen shows them, with the backend's
// tab for each. "Behind" (OUTDATED) also covers FAR_BEHIND, NO_BUILD and
// BELOW_MINIMUM; an idle tab counts only under Idle.
export const TABS = [
  { key: "all", tab: "ALL", label: "Everyone" },
  { key: "latest", tab: "LATEST", label: "Up to date" },
  { key: "outdated", tab: "OUTDATED", label: "Behind" },
  { key: "idle", tab: "IDLE", label: "Idle" },
];

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The "How far behind" badge for a row: { label, tone, hint }. */
export function standing(row) {
  const n = Number(row.builds_behind) || 0;
  const web = isWebPortal(row.portal);
  switch (row.build_status) {
    case "LATEST":
      return { label: "Up to date", tone: "active" };
    case "OUTDATED":
      return { label: web && n > 0 ? `${plural(n, "build")} behind` : "Update available", tone: "pending" };
    case "FAR_BEHIND":
      return { label: web && n > 0 ? `${plural(n, "build")} behind: old` : "Update available: old", tone: "rejected" };
    case "BELOW_MINIMUM":
      return { label: "Blocked: must update", tone: "rejected" };
    case "NO_BUILD":
      return { label: "Very old: before version tracking", tone: "rejected" };
    case "UNREGISTERED":
      return { label: "Unknown build", tone: "inactive", hint: UNKNOWN_HINT };
    default:
      return { label: row.build_status || "—", tone: "inactive" };
  }
}
const UNKNOWN_HINT = "This build was never registered by CI, so we can't tell how old it is.";

// The legend under the tabs: one line per badge.
export const LEGEND = [
  { label: "Up to date", tone: "active", text: "On the newest build." },
  { label: "N builds behind", tone: "pending", text: "A newer build is out. Apps and POS say \"Update available\"." },
  { label: "N builds behind: old", tone: "rejected", text: "3 or more builds behind." },
  { label: "Blocked: must update", tone: "rejected", text: "Older than the minimum build: refused until it updates." },
  { label: "Very old", tone: "rejected", text: "From before version tracking: sends no build at all." },
  { label: "Unknown build", tone: "inactive", text: UNKNOWN_HINT },
];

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

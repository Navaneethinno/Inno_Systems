import { describe, expect, it } from "vitest";
import { ago, kindLabel, standing, tabsBelow, timeSince } from "../features/builds/components/portalVersions";

const NOW = Date.parse("2026-12-30T12:00:00Z");

describe("timeSince", () => {
  it("names the largest whole unit", () => {
    expect(timeSince("2026-12-28T11:00:00Z", NOW)).toBe("2 days");
    expect(timeSince("2026-12-30T11:00:00Z", NOW)).toBe("1 hour");
    expect(timeSince("2026-12-30T11:55:00Z", NOW)).toBe("5 mins");
    expect(timeSince("2026-12-30T11:59:30Z", NOW)).toBe("just now");
  });
  it("has a dash for no time", () => {
    expect(timeSince(null, NOW)).toBe("—");
    expect(ago("", NOW)).toBe("—");
    expect(ago("2026-12-30T11:00:00Z", NOW)).toBe("1 hour ago");
  });
});

describe("tabsBelow", () => {
  // Newest first, as release_list returns them.
  const releases = [
    { commit: "c3", sessions: 5 },
    { commit: "c2", sessions: 2 },
    { commit: "c1", sessions: 4 },
  ];
  it("adds up the tabs on every older release", () => {
    expect(tabsBelow(releases, "c3")).toBe(6);
    expect(tabsBelow(releases, "c2")).toBe(4);
    expect(tabsBelow(releases, "c1")).toBe(0);
  });
  it("is 0 with no minimum or an unknown commit", () => {
    expect(tabsBelow(releases, "")).toBe(0);
    expect(tabsBelow(releases, "zz")).toBe(0);
  });
});

describe("standing", () => {
  it("words a web row by builds behind", () => {
    expect(standing({ portal: "ADMIN", build_status: "OUTDATED", builds_behind: 2 }).label).toBe("2 builds behind");
    expect(standing({ portal: "ADMIN", build_status: "FAR_BEHIND", builds_behind: 4 }).label).toBe("4 builds behind: old");
  });
  it("says Update available for apps and POS", () => {
    expect(standing({ portal: "CUSTOMER_APP", build_status: "OUTDATED", builds_behind: 0 }).label).toBe("Update available");
    expect(standing({ portal: "POS", build_status: "OUTDATED" }).label).toBe("Update available");
  });
  it("words the other statuses", () => {
    expect(standing({ build_status: "LATEST" }).label).toBe("Up to date");
    expect(standing({ build_status: "BELOW_MINIMUM" }).label).toBe("Blocked: must update");
    expect(standing({ build_status: "NO_BUILD" }).label).toBe("Very old: before version tracking");
    expect(standing({ build_status: "UNREGISTERED" }).hint).toMatch(/never registered by CI/);
  });
});

describe("kindLabel", () => {
  it("puts user_kind in plain words", () => {
    expect(["STAFF", "SYSTEM", "CUST_INDV", "MERCHANT_USER", "POS_TERMINAL"].map(kindLabel)).toEqual([
      "Staff",
      "System",
      "Customer",
      "Merchant",
      "POS terminal",
    ]);
  });
});

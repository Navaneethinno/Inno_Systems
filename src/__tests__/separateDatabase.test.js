import { describe, expect, it } from "vitest";
import { mergeSummaries } from "../features/usage/services/usageService";
import { findDatabaseField } from "../features/system/services/databaseService";

describe("findDatabaseField", () => {
  it("finds the database field in the platform section", () => {
    const field = { key: "database", default: "postgres", options: [] };
    expect(findDatabaseField({ sections: [{ key: "identity", fields: [] }, { key: "platform", fields: [{ key: "x" }, field] }] })).toBe(field);
  });
  it("is null with one database", () => {
    expect(findDatabaseField({ sections: [{ key: "platform", fields: [{ key: "timezone" }] }] })).toBeNull();
    expect(findDatabaseField({})).toBeNull();
  });
});

describe("mergeSummaries", () => {
  const base = {
    institutions: [{ inst_profile_id: 1, calls: 10 }],
    daily: [{ day: "2026-12-23", logins: 2, users: 1, calls: 10, errors: 1, active_minutes: 5 }],
    countries: [{ country: "IN", ips: 3, users: 2, calls: 10 }],
  };
  const extra = {
    institutions: [{ inst_profile_id: 19, calls: 1094 }],
    daily: [{ day: "2026-12-23", logins: 83, users: 12, calls: 1094, errors: 107, active_minutes: 126.1 }],
    countries: [
      { country: "IN", ips: 6, users: 13, calls: 1261 },
      { country: "NG", ips: 1, users: 1, calls: 4 },
    ],
  };
  const out = mergeSummaries(base, [extra]);
  it("joins institutions", () => expect(out.institutions.map((i) => i.inst_profile_id)).toEqual([1, 19]));
  it("sums daily by day", () => {
    expect(out.daily).toHaveLength(1);
    expect(out.daily[0]).toMatchObject({ logins: 85, users: 13, calls: 1104, errors: 108 });
  });
  it("sums countries but not ips", () => {
    const india = out.countries.find((c) => c.country === "IN");
    expect(india).toMatchObject({ users: 15, calls: 1271, ips: 6 });
    expect(out.countries).toHaveLength(2);
  });
  it("leaves the base untouched", () => expect(base.daily[0].logins).toBe(2));
});

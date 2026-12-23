import { httpClient } from "../../../api/httpClient";
import { API } from "../../../api/endpoints";
import { extractOne } from "../../../lib/extractList";

/**
 * Usage (System_Console_Usage.md): how each institution's staff use the
 * admin portal: sign-ins, sessions, screens, actions, errors, users and one
 * user's journey. System token only. Every body takes inst_profile_id,
 * user_id, from / to (YYYY-MM-DD, platform time) and include_system; the
 * paged lists take page / limit. Every reply carries the period it covered.
 */
export const usageService = {
  async view(call, body = {}) {
    const { data: envelope } = await httpClient.post(API.SYSTEM.USAGE.call(call), body);
    return extractOne(envelope.data) ?? {};
  },
  // The Country filter's choices, most calls first: same body as the reports.
  async countries(body = {}) {
    const { data: envelope } = await httpClient.post(API.SYSTEM.USAGE.call("countries"), body);
    return Array.isArray(envelope.data) ? envelope.data : [];
  },
};

const add = (a, b) => (Number(a) || 0) + (Number(b) || 0);

/**
 * Admin 50: summary without inst_profile_id covers the main database's
 * institutions only. It isn't paged, so for "All" it's asked once more per
 * separate institution and the answers are combined: institutions[] joined,
 * daily summed by day, countries' users and calls summed by country (ips is
 * not summed: one address can be in both answers — the larger is kept).
 */
export function mergeSummaries(base, extras) {
  const out = {
    ...base,
    institutions: [...(base?.institutions ?? [])],
    daily: (base?.daily ?? []).map((d) => ({ ...d })),
    countries: (base?.countries ?? []).map((c) => ({ ...c })),
  };
  extras.forEach((extra) => {
    if (!extra) return;
    (extra.institutions ?? []).forEach((i) => {
      if (!out.institutions.some((o) => Number(o.inst_profile_id) === Number(i.inst_profile_id))) out.institutions.push(i);
    });
    (extra.daily ?? []).forEach((d) => {
      const hit = out.daily.find((o) => o.day === d.day);
      if (!hit) out.daily.push({ ...d });
      else ["logins", "users", "calls", "errors", "active_minutes"].forEach((k) => (hit[k] = add(hit[k], d[k])));
    });
    (extra.countries ?? []).forEach((c) => {
      const hit = out.countries.find((o) => o.country === c.country);
      if (!hit) out.countries.push({ ...c });
      else {
        hit.users = add(hit.users, c.users);
        hit.calls = add(hit.calls, c.calls);
        hit.ips = Math.max(Number(hit.ips) || 0, Number(c.ips) || 0);
      }
    });
    out.dropped_since_start = add(out.dropped_since_start, extra.dropped_since_start);
  });
  out.daily.sort((a, b) => String(a.day).localeCompare(String(b.day)));
  out.countries.sort((a, b) => (Number(b.calls) || 0) - (Number(a.calls) || 0));
  return out;
}

usageService.summaryAll = async (body, separateIds) => {
  const [base, ...extras] = await Promise.all([
    usageService.view("summary", body),
    ...separateIds.map((id) => usageService.view("summary", { ...body, inst_profile_id: id }).catch(() => null)),
  ]);
  return mergeSummaries(base, extras);
};

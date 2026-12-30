import { httpClient } from "../../../api/httpClient";
import { API } from "../../../api/endpoints";
import { extractList, extractOne } from "../../../lib/extractList";

/**
 * Portal Versions: which build every signed-in portal tab runs, forcing
 * tabs to reload, and each portal's minimum build. System user only. The
 * backend counts builds behind and decides idle; nothing is worked out here.
 */
export const buildService = {
  /**
   * { tab, portal, inst_profile_id, search, page, limit }, all optional.
   * Returns { items, total, page, limit, summary, idle_after_seconds, far_behind };
   * the summary has all four portals and ignores the filters.
   */
  async listSessions(filters) {
    const { data: envelope } = await httpClient.post(API.BUILD.SESSION_LIST, filters);
    return extractOne(envelope.data) ?? { items: [], total: 0, summary: [] };
  },

  /** { session_ids } or { portal, scope: "OUTDATED" }. Returns { message, reached, grace_seconds }. */
  async forceUpdate(body) {
    const { data: envelope } = await httpClient.post(API.BUILD.FORCE_UPDATE, body);
    return { message: envelope.message, ...(extractOne(envelope.data) ?? {}) };
  },

  /** A portal's releases, newest first: { id, portal, commit, build_time, released_at, sessions }. */
  async listReleases(portal, limit = 50) {
    const { data: envelope } = await httpClient.post(API.BUILD.RELEASE_LIST, { portal, limit });
    return extractList(envelope.data);
  },

  /** One per portal: { portal, min_commit, updated_by, updated_time }; "" min_commit is no minimum. */
  async getMinimums() {
    const { data: envelope } = await httpClient.post(API.BUILD.MIN_GET, {});
    return extractList(envelope.data);
  },

  /** "" clears the minimum. Returns the backend's message. */
  async saveMinimum(portal, minCommit) {
    const { data: envelope } = await httpClient.post(API.BUILD.MIN_SAVE, { portal, min_commit: minCommit });
    return envelope.message;
  },

  heartbeat() {
    return httpClient.post(API.BUILD.HEARTBEAT, {});
  },
};

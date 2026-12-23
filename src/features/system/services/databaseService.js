import { httpClient } from "../../../api/httpClient";
import { API } from "../../../api/endpoints";
import { extractList, extractOne } from "../../../lib/extractList";

/**
 * Institutions on a second database (Admin 50). The server keeps each
 * institution on one of two databases. A call without inst_profile_id
 * answers for the main database's institutions only; a call with it answers
 * for that institution wherever it is. So the console's "All" views have to
 * know which institutions are elsewhere — the "separate institutions".
 *
 * Found once per session, never hard-coded:
 *   1. /institution/profile/options → section "platform", field "database".
 *      No field means one database, and nothing here applies.
 *   2. /institution/profile/get_active → every institution.
 *   3. /institution/profile/get for each → keep those whose database is not
 *      the field's default.
 */

const EMPTY = Object.freeze({ field: null, mainDatabase: null, separate: [] });

let cache = null; // Promise<{ field, mainDatabase, separate: [{ id, name, database }] }>
const listeners = new Set();
let current = EMPTY;

function publish(next) {
  current = next;
  listeners.forEach((fn) => fn(next));
}

export async function getInstitutionOptions() {
  const { data: envelope } = await httpClient.post(API.INSTITUTION.OPTIONS, {});
  return extractOne(envelope.data) ?? {};
}

// The Database field definition, or null when the server has one database.
export function findDatabaseField(options) {
  const sections = Array.isArray(options?.sections) ? options.sections : [];
  const platform = sections.find((s) => s?.key === "platform");
  if (!platform) return null;
  // The section's fields sit in one of its arrays (fields / items / …).
  const fields = Object.values(platform).filter(Array.isArray).flat();
  return fields.find((f) => f?.key === "database") ?? null;
}

export async function getInstitution(id) {
  const { data: envelope } = await httpClient.post(API.INSTITUTION.GET, { id: Number(id) });
  return extractOne(envelope.data) ?? null;
}

async function discover() {
  const field = findDatabaseField(await getInstitutionOptions());
  if (!field) return EMPTY;
  const mainDatabase = field.default ?? null;
  const { data: envelope } = await httpClient.post(API.INSTITUTION.GET_ACTIVE, { view: "dropdown" });
  const institutions = extractList(envelope.data);
  const records = await Promise.all(
    institutions.map((inst) =>
      getInstitution(inst.id)
        .then((rec) => ({ inst, rec }))
        .catch(() => ({ inst, rec: null }))
    )
  );
  const separate = records
    .filter(({ rec }) => rec?.database && rec.database !== mainDatabase)
    .map(({ inst, rec }) => ({
      id: Number(inst.id),
      name: rec.profile?.name ?? inst.name ?? `#${inst.id}`,
      database: rec.database,
    }));
  return { field, mainDatabase, separate };
}

export const databaseService = {
  // Resolves the session's answer; the first call does the work.
  load() {
    if (!cache) {
      cache = discover()
        .then((result) => {
          publish(result);
          return result;
        })
        .catch((err) => {
          cache = null; // try again next time
          throw err;
        });
    }
    return cache;
  },

  snapshot: () => current,

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  // After an institution is added: look it up and keep it if it's elsewhere.
  async noteAdded(id) {
    if (!id) return;
    const base = await this.load().catch(() => null);
    if (!base?.field) return;
    const rec = await getInstitution(id).catch(() => null);
    if (!rec?.database || rec.database === base.mainDatabase) return;
    if (base.separate.some((s) => s.id === Number(id))) return;
    const next = {
      ...base,
      separate: [...base.separate, { id: Number(id), name: rec.profile?.name ?? `#${id}`, database: rec.database }],
    };
    cache = Promise.resolve(next);
    publish(next);
  },

  // A new sign-in starts over.
  reset() {
    cache = null;
    publish(EMPTY);
  },
};

export const isSeparate = (separate, id) => separate.some((s) => s.id === Number(id));

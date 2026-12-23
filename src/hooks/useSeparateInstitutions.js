import { useEffect, useState } from "react";
import { databaseService } from "../features/system/services/databaseService";

/**
 * The session's separate institutions (on a database other than the main
 * one): { ready, field, mainDatabase, separate: [{ id, name, database }] }.
 * `ready` turns true once the lookup has answered (or failed — then
 * `separate` is empty and the page behaves as before).
 */
export function useSeparateInstitutions() {
  const [state, setState] = useState(() => ({ ...databaseService.snapshot(), ready: false }));

  useEffect(() => {
    let cancelled = false;
    const off = databaseService.subscribe((next) => !cancelled && setState({ ...next, ready: true }));
    databaseService
      .load()
      .then((result) => !cancelled && setState({ ...result, ready: true }))
      .catch(() => !cancelled && setState((prev) => ({ ...prev, ready: true })));
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  return state;
}

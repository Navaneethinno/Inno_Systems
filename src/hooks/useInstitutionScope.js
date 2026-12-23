import { useMemo, useState } from "react";
import { ALL_INSTITUTIONS } from "../components/ui/InstitutionScope";
import { useSeparateInstitutions } from "./useSeparateInstitutions";

/**
 * A list page's Institution filter: the chosen id ("" = All), the list
 * params to send, and — while All is chosen — the separate institutions the
 * list leaves out (for SeparateInstitutionsNote).
 */
export function useInstitutionScope(initial = ALL_INSTITUTIONS) {
  const [instProfileId, setInstProfileId] = useState(initial);
  const { separate } = useSeparateInstitutions();
  const isAll = instProfileId === ALL_INSTITUTIONS;
  const params = useMemo(() => (isAll ? undefined : { inst_profile_id: Number(instProfileId) }), [isAll, instProfileId]);
  return { instProfileId, setInstProfileId, isAll, params, missing: isAll ? separate : [] };
}

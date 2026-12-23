import { useEffect, useState } from "react";
import { Select } from "./Select";
import { Alert } from "./Alert";
import { systemService } from "../../features/system/services/systemService";
import { rowLabel, rowValue } from "../../lib/rowLabel";

export const ALL_INSTITUTIONS = "";

/**
 * The "Institution" select for a list page: "All institutions" or one.
 * `value` is "" for All, else the id as a string.
 */
export function InstitutionFilter({ value, onChange, label = "Institution", asField = false }) {
  const [institutions, setInstitutions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    systemService
      .listActiveInstitutions()
      .then((rows) => !cancelled && setInstitutions(rows))
      .catch(() => !cancelled && setInstitutions([]))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const options = [
    { value: ALL_INSTITUTIONS, label: isLoading ? "Loading institutions…" : "All institutions" },
    ...institutions.map((row) => ({ value: String(rowValue(row)), label: rowLabel(row) })),
  ];
  // asField: a labelled select inside a filter row, like its neighbours.
  if (asField) return <Select label={label} options={options} value={value} onChange={(e) => onChange(e.target.value)} />;
  return (
    <div className="field-inline">
      <span className="field-inline__label">{label}</span>
      <Select options={options} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/**
 * Under an "All" list: the institutions a call without inst_profile_id
 * leaves out (they're on another database). Paged lists can't be merged, so
 * the page says so and offers to switch. Renders nothing when none.
 */
export function SeparateInstitutionsNote({ separate, onSelect }) {
  if (!separate?.length) return null;
  return (
    <Alert tone="info" className="scope-note">
      <span>
        Not included:{" "}
        {separate.map((s, i) => (
          <span key={s.id}>
            {i > 0 && ", "}
            {onSelect ? (
              <button type="button" className="scope-note__link" onClick={() => onSelect(String(s.id))}>
                {s.name}
              </button>
            ) : (
              <strong>{s.name}</strong>
            )}
          </span>
        ))}
        . Select {separate.length > 1 ? "one" : "it"} to see its records.
      </span>
    </Alert>
  );
}

import { useState } from "react";
import { Modal } from "../../../components/ui/Modal";
import { Button } from "../../../components/ui/Button";
import { Select } from "../../../components/ui/Select";
import { Alert } from "../../../components/ui/Alert";
import { formatIst } from "../../../lib/istTime";
import { showNotice } from "../../../lib/notice";
import { buildService } from "../services/buildService";
import { plural, portalLabel, tabsBelow } from "./portalVersions";

/**
 * A portal's minimum build: one of its released commits, or none. Every
 * tab on an older build is refused (426) until it reloads.
 * `minimum` is min_get's entry for the portal, `releases` its release list.
 */
export function MinimumBuildModal({ portal, minimum, releases, onClose, onSaved }) {
  const current = minimum?.min_commit ?? "";
  const [commit, setCommit] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const options = [
    { value: "", label: "No minimum: every build may connect" },
    ...releases.map((r) => ({
      value: r.commit,
      label: `${r.commit} · built ${r.build_time ? formatIst(r.build_time) : "—"} · ${plural(Number(r.sessions) || 0, "open tab")}`,
    })),
  ];
  // A minimum older than the 50 releases listed still shows as itself.
  if (current && !releases.some((r) => r.commit === current)) options.push({ value: current, label: `${current} (older release)` });

  const blocked = tabsBelow(releases, commit);
  const changed = commit !== current;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      showNotice(await buildService.saveMinimum(portal, commit));
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Minimum build · ${portalLabel(portal)}`}
      subtitle="The oldest build of this portal that may still connect."
      onClose={onClose}
      width={560}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving} disabled={!changed}>
            {commit ? "Set minimum" : "Clear minimum"}
          </Button>
        </>
      }
    >
      <div className="pv-modal">
        <Select label="Minimum build" options={options} value={commit} error={error} onChange={(e) => setCommit(e.target.value)} />
        {minimum?.updated_by && (
          <p className="muted pv-modal__meta">
            Last set by {minimum.updated_by}
            {minimum.updated_time ? ` on ${formatIst(minimum.updated_time)}` : ""}.
          </p>
        )}
        {commit && changed && (
          <Alert tone="warning">
            Every session on a build older than <span className="mono">{commit}</span> will be blocked until it reloads.{" "}
            {blocked > 0 ? `${plural(blocked, "open tab")} on older builds will be asked to reload.` : "No open tabs are on an older build right now."}
          </Alert>
        )}
      </div>
    </Modal>
  );
}

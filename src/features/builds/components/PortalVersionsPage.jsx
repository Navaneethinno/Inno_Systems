import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { DataTable } from "../../../components/ui/DataTable";
import { Select } from "../../../components/ui/Select";
import { Modal } from "../../../components/ui/Modal";
import { TonePill } from "../../../components/ui/StatusBadge";
import { StatusFilterTabs } from "../../../components/ui/StatusFilterTabs";
import { TableSearchBar } from "../../../components/ui/TableSearchBar";
import { InstitutionFilter, ALL_INSTITUTIONS } from "../../../components/ui/InstitutionScope";
import { Alert } from "../../../components/ui/Alert";
import { formatIst } from "../../../lib/istTime";
import { showNotice } from "../../../lib/notice";
import { buildService } from "../services/buildService";
import { MinimumBuildModal } from "./MinimumBuildModal";
import { PLATFORMS, PORTALS, STATUS, TABS, ago, isAppPortal, isWebPortal, plural, portalLabel, timeSince } from "./portalVersions";
import "./PortalVersionsPage.css";

const LIMIT = 50;
const REFRESH_MS = 30000;
const SEARCH_DELAY_MS = 400;
// Shown in the confirm before any force update has answered; after one, the backend's grace_seconds.
const DEFAULT_GRACE = 30;

function BuildStatus({ row }) {
  const status = STATUS[row.build_status] ?? { label: row.build_status || "—", tone: "inactive" };
  return (
    <span className="pv-status" title={status.hint}>
      <TonePill tone={status.tone}>{status.label}</TonePill>
      {row.idle && <span className="pv-idle">Idle</span>}
    </span>
  );
}

function PortalCard({ summary, release, active, onSelect, onEditMinimum }) {
  const latest = summary?.latest_commit;
  return (
    <div className={`card pv-portal ${active ? "pv-portal--active" : ""}`}>
      <button type="button" className="pv-portal__main" onClick={onSelect} aria-pressed={active}>
        <span className="pv-portal__name">{portalLabel(summary.portal)}</span>
        <span className="pv-portal__commit mono">{latest || "No release yet"}</span>
        <span className="pv-portal__hint muted">{release?.released_at ? `Deployed ${ago(release.released_at)}` : "No deploy recorded"}</span>
        <span className="pv-portal__counts">
          <span className="pv-count pv-count--ok">
            <b>{summary.latest ?? 0}</b> latest
          </span>
          <span className="pv-count pv-count--warn">
            <b>{summary.outdated ?? 0}</b> outdated
          </span>
          <span className="pv-count">
            <b>{summary.idle ?? 0}</b> idle
          </span>
        </span>
      </button>
      {isWebPortal(summary.portal) && (
        <div className="pv-portal__min">
          <span>
            <span className="muted">Minimum</span> <span className="mono">{summary.min_commit || "none"}</span>
          </span>
          <Button size="sm" variant="ghost" icon="edit" onClick={onEditMinimum}>
            Edit
          </Button>
        </div>
      )}
    </div>
  );
}

export function PortalVersionsPage() {
  const [tab, setTab] = useState("all");
  const [portal, setPortal] = useState("");
  const [inst, setInst] = useState(ALL_INSTITUTIONS);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [releases, setReleases] = useState({});
  const [minimums, setMinimums] = useState({});
  const [releaseTick, setReleaseTick] = useState(0);
  const [confirm, setConfirm] = useState(null); // { body, count, user? }
  const [sending, setSending] = useState(false);
  const [grace, setGrace] = useState(DEFAULT_GRACE);
  const [editing, setEditing] = useState(null); // a portal
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [query]);

  // Every 30 s while the screen is open and visible; there are no live events for this list.
  useEffect(() => {
    const timer = setInterval(() => !document.hidden && setTick((t) => t + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const filters = useMemo(() => {
    const body = {};
    if (portal) body.portal = portal;
    if (inst) body.inst_profile_id = Number(inst);
    if (search) body.search = search;
    return body;
  }, [portal, inst, search]);

  useEffect(() => {
    let cancelled = false;
    buildService
      .listSessions({ ...filters, tab: tab.toUpperCase(), page, limit: LIMIT })
      .then((data) => {
        if (cancelled) return;
        setResult(data);
        setError(null);
        setNow(Date.now());
      })
      .catch((err) => !cancelled && (setResult((prev) => prev ?? { items: [], total: 0, summary: [] }), setError(err.message)));
    return () => {
      cancelled = true;
    };
  }, [filters, tab, page, tick]);

  // Each tab's count for the same filters: one row is enough to read its total.
  useEffect(() => {
    let cancelled = false;
    Promise.all(TABS.map((t) => buildService.listSessions({ ...filters, tab: t, page: 1, limit: 1 })))
      .then((all) => !cancelled && setCounts(Object.fromEntries(all.map((r, i) => [TABS[i].toLowerCase(), r.total ?? 0]))))
      .catch(() => !cancelled && setCounts(null));
    return () => {
      cancelled = true;
    };
  }, [filters, tick]);

  // Releases (for deploy times and the minimum picker) and the minimums' history: on open, Reload and after a save.
  useEffect(() => {
    let cancelled = false;
    const web = PORTALS.filter((p) => p.web);
    Promise.all(web.map((p) => buildService.listReleases(p.value).catch(() => [])))
      .then((lists) => !cancelled && setReleases(Object.fromEntries(lists.map((l, i) => [web[i].value, l]))));
    buildService
      .getMinimums()
      .then((rows) => !cancelled && setMinimums(Object.fromEntries(rows.map((m) => [m.portal, m]))))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [releaseTick]);

  const reload = () => {
    setTick((t) => t + 1);
    setReleaseTick((t) => t + 1);
  };
  const changeTab = (next) => {
    setTab(next);
    setPage(1);
  };
  const changePortal = (next) => {
    setPortal(next);
    setPage(1);
  };
  const changeInst = (next) => {
    setInst(next);
    setPage(1);
  };

  const summaries = useMemo(() => {
    const byPortal = Object.fromEntries((result?.summary ?? []).map((s) => [s.portal, s]));
    return PORTALS.map((p) => byPortal[p.value] ?? { portal: p.value });
  }, [result]);
  const outdatedHere = portal ? (summaries.find((s) => s.portal === portal)?.outdated ?? 0) : 0;

  const sendForce = async () => {
    setSending(true);
    try {
      const res = await buildService.forceUpdate(confirm.body);
      if (Number.isFinite(Number(res.grace_seconds))) setGrace(Number(res.grace_seconds));
      showNotice(res.message);
      setConfirm(null);
      setTick((t) => t + 1);
    } catch {
      // The toaster already shows the backend's message; the window stays open to retry.
    } finally {
      setSending(false);
    }
  };

  const forceRow = useCallback(
    (row) => setConfirm({ body: { session_ids: [row.session_id] }, count: 1, user: row.user_name, portal: row.portal }),
    []
  );

  const columns = [
    {
      key: "user_name",
      label: "User",
      render: (r) => (
        <span className="pv-user">
          <span>{r.user_name || "—"}</span>
          {r.user_kind && <span className="cell-sub">{r.user_kind}</span>}
        </span>
      ),
    },
    { key: "inst_profile_name", label: "Institution", render: (r) => r.inst_profile_name || "—" },
    {
      key: "client_ip",
      label: "IP",
      render: (r) => (
        <span className="mono nowrap" title={r.user_agent || undefined}>
          {r.client_ip || "—"}
        </span>
      ),
    },
    { key: "portal", label: "Portal", render: (r) => portalLabel(r.portal) },
    { key: "platform", label: "Platform", render: (r) => PLATFORMS[r.platform] ?? (r.platform || "—") },
    {
      key: "device_id",
      label: "Device",
      render: (r) =>
        r.device_id ? (
          <span className="mono pv-device" title={r.device_id}>
            {r.device_id}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "commit",
      label: "Build",
      render: (r) =>
        r.commit ? (
          <span className="mono" title={r.build_time ? `Built ${formatIst(r.build_time)}` : "Build time not sent"}>
            {r.commit}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "min_version",
      label: "Minimum version",
      render: (r) => (isAppPortal(r.portal) && r.min_version ? <span className="mono">{r.min_version}</span> : "—"),
    },
    { key: "build_status", label: "Status", render: (r) => <BuildStatus row={r} /> },
    {
      key: "builds_behind",
      label: "Behind by",
      render: (r) => (isWebPortal(r.portal) && r.builds_behind > 0 ? plural(r.builds_behind, "build") : "—"),
    },
    {
      key: "on_build_since",
      label: "On this build since",
      render: (r) => (
        <span className="nowrap" title={r.on_build_since ? formatIst(r.on_build_since) : undefined}>
          {timeSince(r.on_build_since, now)}
        </span>
      ),
    },
    {
      key: "last_seen",
      label: "Last seen",
      render: (r) => (
        <span className="nowrap" title={r.last_seen ? formatIst(r.last_seen) : undefined}>
          {ago(r.last_seen, now)}
        </span>
      ),
    },
  ];

  // Only rows the backend allows (never LATEST, never POS) get the button.
  const rowActions = (row) =>
    row.actions?.includes("FORCE_UPDATE") ? (
      <IconButton icon="refresh" label="Force update: reload this user's tabs on the newest build" onClick={() => forceRow(row)} />
    ) : null;

  const total = result?.total ?? 0;
  const filtered = Boolean(portal || inst || search);
  const editingPortal = editing && summaries.find((s) => s.portal === editing);

  return (
    <div className="page">
      <PageHeader
        eyebrow="System"
        title="Portal Versions"
        subtitle="Which build every signed-in portal tab is running, from the last 24 hours. Refreshes every 30 seconds."
        actions={
          <Button variant="secondary" icon="refresh" onClick={reload}>
            Reload
          </Button>
        }
      />

      {error && result?.items?.length > 0 && <Alert>{error}</Alert>}

      <div className="pv-portals">
        {summaries.map((s) => (
          <PortalCard
            key={s.portal}
            summary={s}
            release={releases[s.portal]?.[0]}
            active={portal === s.portal}
            onSelect={() => changePortal(portal === s.portal ? "" : s.portal)}
            onEditMinimum={() => setEditing(s.portal)}
          />
        ))}
      </div>

      <div className="pv-toolbar">
        <StatusFilterTabs filter={tab} onChange={changeTab} counts={counts ?? { all: 0, outdated: 0, latest: 0, idle: 0 }} />
        <span
          title={
            !portal ? "Choose a portal first" : portal === "POS" ? "POS terminals can't be forced to update" : outdatedHere === 0 ? `No outdated tabs on ${portalLabel(portal)}` : undefined
          }
        >
          <Button
            icon="refresh"
            disabled={!portal || portal === "POS" || outdatedHere === 0}
            onClick={() => setConfirm({ body: { portal, scope: "OUTDATED" }, count: outdatedHere, portal })}
          >
            Force update all outdated
          </Button>
        </span>
      </div>

      <div className="filter-bar">
        <TableSearchBar value={query} onChange={setQuery} placeholder="Search by user or IP…" />
        <Select label="Portal" placeholder="All portals" value={portal} onChange={(e) => changePortal(e.target.value)} options={PORTALS} />
        <InstitutionFilter asField value={inst} onChange={changeInst} />
        {filtered && (
          <Button
            variant="ghost"
            icon="close"
            onClick={() => {
              setQuery("");
              setSearch("");
              changePortal("");
              changeInst(ALL_INSTITUTIONS);
            }}
          >
            Clear
          </Button>
        )}
      </div>

      <DataTable
        error={error}
        columns={columns}
        rows={result?.items}
        actions={rowActions}
        isLoading={result === null}
        density="compact"
        emptyMessage={filtered || tab !== "all" ? "No tabs match these filters." : "No portal tabs in the last 24 hours."}
        page={page}
        onPageChange={setPage}
        pagination={{ totalRecords: total, totalPages: Math.ceil(total / LIMIT), currentPage: page, limit: LIMIT }}
      />

      {confirm && (
        <Modal
          title={`Force ${plural(confirm.count, "session")} to reload?`}
          onClose={() => !sending && setConfirm(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(null)} disabled={sending}>
                Cancel
              </Button>
              <Button onClick={sendForce} loading={sending}>
                Force update
              </Button>
            </>
          }
        >
          <p>
            Unsaved work in those tabs will be lost after {grace} seconds.
            {confirm.user
              ? ` This reaches every open tab of ${confirm.user} on ${portalLabel(confirm.portal)}, not only this one.`
              : ` Every outdated tab on ${portalLabel(confirm.portal)} reloads on the newest build.`}
          </p>
        </Modal>
      )}

      {editingPortal && (
        <MinimumBuildModal
          portal={editing}
          minimum={minimums[editing] ?? { min_commit: editingPortal.min_commit }}
          releases={releases[editing] ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

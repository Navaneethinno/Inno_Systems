import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Button } from "../../../components/ui/Button";
import { DataTable } from "../../../components/ui/DataTable";
import { Select } from "../../../components/ui/Select";
import { TextField } from "../../../components/ui/TextField";
import { Modal } from "../../../components/ui/Modal";
import { TonePill } from "../../../components/ui/StatusBadge";
import { StatusFilterTabs } from "../../../components/ui/StatusFilterTabs";
import { TableSearchBar } from "../../../components/ui/TableSearchBar";
import { InstitutionFilter, ALL_INSTITUTIONS } from "../../../components/ui/InstitutionScope";
import { Alert } from "../../../components/ui/Alert";
import { Icon } from "../../../components/icons/Icon";
import { formatIst } from "../../../lib/istTime";
import { showNotice } from "../../../lib/notice";
import { buildService } from "../services/buildService";
import { MinimumBuildModal } from "./MinimumBuildModal";
import {
  LEGEND,
  PLATFORMS,
  PORTALS,
  TABS,
  ago,
  isAppPortal,
  isWebPortal,
  kindLabel,
  plural,
  portalLabel,
  standing,
  timeSince,
  usingOf,
} from "./portalVersions";
import "./PortalVersionsPage.css";

const LIMIT = 50;
const REFRESH_MS = 30000;
const SEARCH_DELAY_MS = 400;
// Shown in the confirm before any update has answered; after one, the backend's grace_seconds.
const DEFAULT_GRACE = 30;
const TAB_LABELS = Object.fromEntries(TABS.map((t) => [t.key, t.label]));

function Standing({ row }) {
  const s = standing(row);
  return (
    <span title={s.hint}>
      <TonePill tone={s.tone}>{s.label}</TonePill>
    </span>
  );
}

function Using({ row }) {
  const u = usingOf(row.portal);
  const extra = isAppPortal(row.portal) ? (PLATFORMS[row.platform] ?? row.platform) : row.portal === "POS" ? row.device_id : "";
  return (
    <span className="pv-using">
      <Icon name={u.icon} size={16} className="pv-using__icon" />
      <span>
        {u.using}
        {extra && <span className="cell-sub">{extra}</span>}
      </span>
    </span>
  );
}

function Activity({ row, now }) {
  const title = row.last_seen ? `Last seen ${formatIst(row.last_seen)}` : undefined;
  return row.idle ? (
    <span className="pv-active pv-active--idle" title={title}>
      Idle · {timeSince(row.last_seen, now)}
    </span>
  ) : (
    <span className="pv-active" title={title}>
      Online <span className="pv-active__when">{ago(row.last_seen, now)}</span>
    </span>
  );
}

function PortalCard({ summary, release, active, onSelect, onEditMinimum }) {
  const total = Number(summary.total) || 0;
  const idle = Number(summary.idle) || 0;
  const latest = Number(summary.latest) || 0;
  const outdated = Number(summary.outdated) || 0;
  const share = (n) => (total ? `${(n / total) * 100}%` : "0%");
  const u = usingOf(summary.portal);
  return (
    <div className={`card pv-portal ${active ? "pv-portal--active" : ""}`}>
      <button type="button" className="pv-portal__main" onClick={onSelect} aria-pressed={active}>
        <span className="pv-portal__name">
          <Icon name={u.icon} size={14} />
          {portalLabel(summary.portal)}
        </span>
        <span className="pv-portal__online">
          <b>{Math.max(0, total - idle)}</b> online
        </span>
        <span
          className="pv-bar"
          role="img"
          aria-label={`${latest} up to date, ${outdated} behind, ${idle} idle`}
          title={`${latest} up to date · ${outdated} behind · ${idle} idle`}
        >
          <span className="pv-bar__ok" style={{ width: share(latest) }} />
          <span className="pv-bar__warn" style={{ width: share(outdated) }} />
          <span className="pv-bar__idle" style={{ width: share(idle) }} />
        </span>
        <span className="pv-portal__foot muted">
          {summary.latest_commit ? (
            <>
              Latest build: <span className="mono">{summary.latest_commit}</span>
              {release?.released_at && ` · deployed ${ago(release.released_at)}`}
            </>
          ) : (
            "Builds not registered yet"
          )}
        </span>
      </button>
      {isWebPortal(summary.portal) && (
        <div className="pv-portal__min">
          <span className="muted">
            Minimum <span className="mono">{summary.min_commit || "none"}</span>
          </span>
          <Button size="sm" variant="ghost" icon="edit" onClick={onEditMinimum}>
            Edit
          </Button>
        </div>
      )}
    </div>
  );
}

// The details the table leaves out: IP, browser, device and times.
function SessionDetails({ row, onClose }) {
  const items = [
    ["Using", `${usingOf(row.portal).using}${row.platform ? ` · ${PLATFORMS[row.platform] ?? row.platform}` : ""}`],
    ["Device", row.device_id],
    ["IP", row.client_ip],
    ["Browser / app", row.user_agent],
    ["Running", row.commit],
    ["Built", row.build_time && formatIst(row.build_time)],
    ["Latest", row.latest_commit],
    ["Minimum version", isAppPortal(row.portal) ? row.min_version : null],
    ["On this build since", row.on_build_since && `${formatIst(row.on_build_since)} (${ago(row.on_build_since)})`],
    ["First seen", row.first_seen && formatIst(row.first_seen)],
    ["Last seen", row.last_seen && formatIst(row.last_seen)],
    ["Last heartbeat", row.last_heartbeat && formatIst(row.last_heartbeat)],
  ];
  return (
    <Modal
      title={row.user_name || "Session"}
      subtitle={`${kindLabel(row.user_kind)} · ${row.inst_profile_name || "—"}`}
      onClose={onClose}
      width={560}
    >
      <dl className="pv-details">
        {items
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="pv-details__row">
              <dt>{k}</dt>
              <dd className={k === "Browser / app" || k === "Using" ? "" : "mono"}>{v}</dd>
            </div>
          ))}
      </dl>
    </Modal>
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
  const [confirm, setConfirm] = useState(null); // { body, user?, count?, portal }
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [grace, setGrace] = useState(DEFAULT_GRACE);
  const [editing, setEditing] = useState(null); // a portal
  const [details, setDetails] = useState(null); // a row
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
    const backendTab = TABS.find((t) => t.key === tab)?.tab ?? "ALL";
    buildService
      .listSessions({ ...filters, tab: backendTab, page, limit: LIMIT })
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
    Promise.all(TABS.map((t) => buildService.listSessions({ ...filters, tab: t.tab, page: 1, limit: 1 })))
      .then((all) => !cancelled && setCounts(Object.fromEntries(all.map((r, i) => [TABS[i].key, r.total ?? 0]))))
      .catch(() => !cancelled && setCounts(null));
    return () => {
      cancelled = true;
    };
  }, [filters, tick]);

  // Web releases (deploy times, the minimum picker) and the minimums: on open, Reload and after a save.
  useEffect(() => {
    let cancelled = false;
    const web = PORTALS.filter((p) => p.web);
    Promise.all(web.map((p) => buildService.listReleases(p.value).catch(() => []))).then(
      (lists) => !cancelled && setReleases(Object.fromEntries(lists.map((l, i) => [web[i].value, l])))
    );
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
  const behindHere = portal ? Number(summaries.find((s) => s.portal === portal)?.outdated) || 0 : 0;

  const openConfirm = (next) => {
    setNote("");
    setConfirm(next);
  };

  const sendUpdate = async () => {
    setSending(true);
    try {
      const message = note.trim();
      // message: shown on the user's notice once the backend passes it on; ignored until then.
      const res = await buildService.forceUpdate({ ...confirm.body, ...(message ? { message } : {}) });
      if (Number.isFinite(Number(res.grace_seconds))) setGrace(Number(res.grace_seconds));
      showNotice(Number.isFinite(Number(res.reached)) ? `Update sent to ${plural(Number(res.reached), "user")}` : res.message);
      setConfirm(null);
      setTick((t) => t + 1);
    } catch {
      // The toaster already shows the backend's message; the window stays open to retry.
    } finally {
      setSending(false);
    }
  };

  const columns = [
    {
      key: "user_name",
      label: "User",
      render: (r) => (
        <button type="button" className="pv-user" onClick={() => setDetails(r)} title="Show IP, device and times">
          <b>{r.user_name || "—"}</b>
          {r.user_kind && <span className="cell-sub">{kindLabel(r.user_kind)}</span>}
        </button>
      ),
    },
    { key: "inst_profile_name", label: "Institution", render: (r) => r.inst_profile_name || "—" },
    { key: "portal", label: "Using", render: (r) => <Using row={r} /> },
    {
      key: "commit",
      label: "Running",
      render: (r) => (
        <span className="pv-running" title={r.build_time ? `Built ${formatIst(r.build_time)}` : undefined}>
          <span className="mono">{r.commit || "—"}</span>
          {r.latest_commit && r.latest_commit !== r.commit && (
            <span className="cell-sub">
              latest: <span className="mono">{r.latest_commit}</span>
            </span>
          )}
        </span>
      ),
    },
    { key: "build_status", label: "How far behind", render: (r) => <Standing row={r} /> },
    { key: "last_seen", label: "Active", render: (r) => <Activity row={r} now={now} /> },
  ];

  const rowActions = (row) =>
    row.actions?.includes("FORCE_UPDATE") ? (
      <Button
        size="sm"
        variant="secondary"
        icon="refresh"
        onClick={() => openConfirm({ body: { session_ids: [row.session_id] }, user: row.user_name, portal: row.portal })}
      >
        Send update
      </Button>
    ) : null;

  const total = result?.total ?? 0;
  const filtered = Boolean(portal || inst || search);
  const editingPortal = editing && summaries.find((s) => s.portal === editing);
  const bulkWhy = !portal
    ? "Choose a portal first"
    : portal === "POS"
      ? "POS terminals can't be sent an update"
      : behindHere === 0
        ? `Nobody on ${portalLabel(portal)} is behind`
        : undefined;

  return (
    <div className="page">
      <PageHeader
        eyebrow="System"
        title="Portal Versions"
        subtitle="Shows every signed-in user's portal or app and the build they're running. Users on an old build may see bugs that are already fixed: ask them to reload, or send them an update."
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
        <StatusFilterTabs
          filter={tab}
          onChange={changeTab}
          labels={TAB_LABELS}
          counts={counts ?? Object.fromEntries(TABS.map((t) => [t.key, 0]))}
        />
        <span title={bulkWhy}>
          <Button
            icon="refresh"
            disabled={Boolean(bulkWhy)}
            onClick={() => openConfirm({ body: { portal, scope: "OUTDATED" }, count: behindHere, portal })}
          >
            Send update to everyone behind
          </Button>
        </span>
      </div>

      <ul className="pv-legend" aria-label="What the badges mean">
        {LEGEND.map((l) => (
          <li key={l.label}>
            <TonePill tone={l.tone}>{l.label}</TonePill>
            <span>{l.text}</span>
          </li>
        ))}
      </ul>

      <div className="filter-bar">
        <TableSearchBar value={query} onChange={setQuery} placeholder="Search by user or IP…" />
        <Select
          label="Portal"
          placeholder="All portals and apps"
          value={portal}
          onChange={(e) => changePortal(e.target.value)}
          options={PORTALS}
        />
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
        emptyMessage={
          search || inst || tab !== "all"
            ? "Nobody matches these filters right now."
            : portal
              ? "Nobody is signed in on this portal right now."
              : "Nobody is signed in right now."
        }
        page={page}
        onPageChange={setPage}
        pagination={{ totalRecords: total, totalPages: Math.ceil(total / LIMIT), currentPage: page, limit: LIMIT }}
      />

      {confirm && (
        <Modal
          title="Send update?"
          onClose={() => !sending && setConfirm(null)}
          width={520}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(null)} disabled={sending}>
                Cancel
              </Button>
              <Button onClick={sendUpdate} loading={sending}>
                Send update
              </Button>
            </>
          }
        >
          <div className="pv-modal">
            <p className="pv-confirm">
              {confirm.user ? (
                <>
                  <b>{confirm.user}</b> on <b>{portalLabel(confirm.portal)}</b> will get a notice:{" "}
                </>
              ) : (
                <>
                  <b>{plural(confirm.count, "user")}</b> on <b>{portalLabel(confirm.portal)}</b> will get this notice:{" "}
                </>
              )}
              <i>
                A new version is available.{" "}
                {isAppPortal(confirm.portal) ? "Please update the app." : `The page will reload in ${grace} seconds.`}
              </i>
            </p>
            <TextField
              label="Message to the user (optional)"
              placeholder="e.g. Please reload to get the KYC fix"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </Modal>
      )}

      {details && <SessionDetails row={details} onClose={() => setDetails(null)} />}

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

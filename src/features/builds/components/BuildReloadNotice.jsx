import { useCallback, useEffect, useState } from "react";
import { env } from "../../../config/env";
import { API, resolveApiPath } from "../../../api/endpoints";
import { useLiveList } from "../../../hooks/useLiveList";
import { tokenStore } from "../../../lib/tokenStore";
import { BUILD_RELOAD_EVENT, PORTAL, appBuildHeader, reloadDidNotHelp, reloadFresh, requestReload } from "../../../lib/appBuild";
import { Button } from "../../../components/ui/Button";
import "./BuildReloadNotice.css";

const HEARTBEAT_MS = 2 * 60 * 1000;
const CHECK_MS = 5 * 60 * 1000;
// A refused build (426) has no grace from the backend: just long enough to read.
const REFUSED_SECONDS = 5;

const parse = (data) => {
  if (typeof data !== "string") return data ?? {};
  try {
    return JSON.parse(data);
  } catch {
    return {};
  }
};

// The build's entry script, as index.html names it (assets/index-<hash>.js).
const entryOf = (html) => html.match(/assets\/index-[\w-]+\.js/)?.[0] ?? null;

/**
 * The heartbeat: a plain fetch, never the client that renews tokens, so a
 * tab left open still signs out when its session ends. A 426 means this
 * build is below the minimum: the update flow starts.
 */
async function heartbeat() {
  const token = tokenStore.getAccessToken();
  if (!token) return;
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  const build = appBuildHeader();
  if (build) headers["X-App-Build"] = build;
  try {
    const res = await fetch(`${env.apiBaseUrl}${resolveApiPath(API.BUILD.HEARTBEAT)}`, { method: "POST", headers, body: "{}" });
    if (res.status === 426) {
      const body = await res.json().catch(() => ({}));
      requestReload({ message: body.message });
    }
  } catch {
    // Offline for a moment: the next beat tries again.
  }
}

/**
 * This console's side of Portal Versions, mounted once in the shell:
 * - a heartbeat every 2 minutes while signed in;
 * - the forced update: on build.force_update (/config/build/live) or a 426,
 *   a window that can't be closed counts down and reloads past the cache;
 *   if a reload a moment ago still brought back this build, it asks the
 *   user to clear the browser's cache instead of looping;
 * - a "new version" bar when index.html names another build (checked every
 *   5 minutes and when the tab comes back into view).
 */
export function BuildReloadNotice() {
  const [forced, setForced] = useState(null); // { left, message, stuck }
  const [stale, setStale] = useState(false);

  useEffect(() => {
    const timer = setInterval(heartbeat, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) return undefined;
    const current = entryOf(document.documentElement.innerHTML);
    if (!current) return undefined;
    const check = () =>
      fetch(`/index.html?v=${Date.now()}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.text() : ""))
        .then((html) => {
          const live = entryOf(html);
          if (live && live !== current) setStale(true);
        })
        .catch(() => {});
    const timer = setInterval(check, CHECK_MS);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Several channels can carry the same request: the first one counts.
  useEffect(() => {
    const onReload = (e) =>
      setForced((now) => {
        if (now) return now;
        const { seconds, message } = e.detail ?? {};
        const left = Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds) : REFUSED_SECONDS;
        return { left, message, stuck: reloadDidNotHelp() };
      });
    window.addEventListener(BUILD_RELOAD_EVENT, onReload);
    return () => window.removeEventListener(BUILD_RELOAD_EVENT, onReload);
  }, []);

  const onLive = useCallback((message) => {
    if (message?.action !== "build.force_update") return;
    const data = parse(message.data);
    if (data.portal && data.portal !== PORTAL) return;
    requestReload({ seconds: Number(data.grace_seconds), message: data.message });
  }, []);
  useLiveList(API.LIVE.BUILD, onLive);

  const counting = Boolean(forced && !forced.stuck);
  const left = forced?.left;
  useEffect(() => {
    if (!counting) return undefined;
    if (left <= 0) {
      reloadFresh();
      return undefined;
    }
    const timer = setTimeout(() => setForced((now) => ({ ...now, left: now.left - 1 })), 1000);
    return () => clearTimeout(timer);
  }, [counting, left]);

  if (forced) {
    return (
      <div className="build-forced" role="alertdialog" aria-modal="true" aria-labelledby="build-forced-title">
        <div className="build-forced__panel">
          <h2 id="build-forced-title" className="build-forced__title">
            A new version is available
          </h2>
          {forced.message && <p className="build-forced__message">{forced.message}</p>}
          <p className="build-forced__text">
            {forced.stuck ? (
              "Reloading brought back the same version: your browser is holding an old copy. Clear this site's cached files (or press Ctrl+Shift+R), then reload."
            ) : (
              <>
                Reloading in <b>{forced.left} s</b>. Unsaved work on this page will be lost.
              </>
            )}
          </p>
          {env.buildCommit && <p className="build-forced__build">This tab runs build {env.buildCommit}.</p>}
          <div className="build-forced__actions">
            <Button icon="refresh" onClick={reloadFresh}>
              Reload now
            </Button>
          </div>
        </div>
      </div>
    );
  }
  if (!stale) return null;
  return (
    <div className="build-reload" role="status">
      <div className="build-reload__body">
        <strong className="build-reload__title">A new version of Inno System is available</strong>
        <span className="build-reload__text">Reload when you're ready to get it.</span>
      </div>
      <Button size="sm" icon="refresh" onClick={reloadFresh}>
        Reload now
      </Button>
    </div>
  );
}

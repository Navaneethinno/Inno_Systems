import { useCallback, useEffect, useState } from "react";
import { API } from "../../../api/endpoints";
import { useLiveList } from "../../../hooks/useLiveList";
import { BUILD_RELOAD_EVENT, PORTAL, requestReload } from "../../../lib/appBuild";
import { Button } from "../../../components/ui/Button";
import { buildService } from "../services/buildService";
import "./BuildReloadNotice.css";

const HEARTBEAT_MS = 2 * 60 * 1000;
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

/**
 * This console's side of Portal Versions, mounted once in the shell: a
 * heartbeat every 2 minutes while the tab is open, and the reload when a
 * System user forces an update (build.force_update on /config/build/live)
 * or the backend refuses this build (426). Either way a countdown shows,
 * then the tab reloads.
 */
export function BuildReloadNotice() {
  const [reload, setReload] = useState(null); // { left, message }

  useEffect(() => {
    const beat = () => buildService.heartbeat().catch(() => {});
    const timer = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onReload = (e) => {
      const { seconds, message } = e.detail ?? {};
      const left = Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds) : REFUSED_SECONDS;
      // A second request never lengthens a countdown already running.
      setReload((prev) => (prev && prev.left <= left ? prev : { left, message }));
    };
    window.addEventListener(BUILD_RELOAD_EVENT, onReload);
    return () => window.removeEventListener(BUILD_RELOAD_EVENT, onReload);
  }, []);

  const onLive = useCallback((message) => {
    if (message?.action !== "build.force_update") return;
    const data = parse(message.data);
    if (data.portal && data.portal !== PORTAL) return;
    requestReload({ seconds: Number(data.grace_seconds) });
  }, []);
  useLiveList(API.LIVE.BUILD, onLive);

  const counting = reload !== null;
  useEffect(() => {
    if (!counting) return undefined;
    const timer = setInterval(() => setReload((prev) => prev && { ...prev, left: prev.left - 1 }), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  useEffect(() => {
    if (reload && reload.left <= 0) window.location.reload();
  }, [reload]);

  if (!reload) return null;
  return (
    <div className="build-reload" role="alertdialog" aria-live="assertive" aria-label="Update required">
      <div className="build-reload__body">
        <strong className="build-reload__title">A new version of Inno System is ready</strong>
        <span className="build-reload__text">
          {reload.message ? `${reload.message} ` : "Save anything you're typing. "}
          This page reloads in <b>{Math.max(0, reload.left)}s</b>.
        </span>
      </div>
      <Button size="sm" icon="refresh" onClick={() => window.location.reload()}>
        Reload now
      </Button>
    </div>
  );
}

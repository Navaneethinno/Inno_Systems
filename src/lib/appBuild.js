import { env } from "../config/env";

// This console's portal name in Portal Versions.
export const PORTAL = "SYSTEM";
export const BUILD_RELOAD_EVENT = "build-reload";

/**
 * X-App-Build: "SYSTEM@<commit>@<build time>". Without a commit (git
 * wasn't there at build time) nothing is sent and the tab shows as
 * NO_BUILD, which is what it is.
 */
export function appBuildHeader() {
  if (!env.buildCommit) return "";
  return [PORTAL, env.buildCommit, env.buildTime].filter(Boolean).join("@");
}

/**
 * Asks the shell to reload this tab (BuildReloadNotice shows it): after
 * `seconds`, or at once with only a short notice when the backend refuses
 * this build (426). `message` is the backend's.
 */
export function requestReload({ seconds, message } = {}) {
  window.dispatchEvent(new CustomEvent(BUILD_RELOAD_EVENT, { detail: { seconds, message } }));
}

const RELOAD_KEY = "app-build:reload";
const RELOAD_WINDOW_MS = 2 * 60 * 1000;

/**
 * A plain reload can bring back the old build when the browser kept a copy
 * of index.html, so the page and index.html are fetched again past the
 * cache first; the reload then gets the build that's live now.
 */
export function reloadFresh() {
  try {
    window.sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ from: env.buildCommit, at: Date.now() }));
  } catch {
    // Storage blocked: no loop guard, the reload still happens.
  }
  const again = (url) => fetch(url, { cache: "reload", credentials: "same-origin" }).catch(() => null);
  void Promise.all([again(window.location.href), again("/index.html")]).finally(() => window.location.reload());
}

/**
 * True when this tab reloaded for an update a moment ago and still runs the
 * same build: reloading again would only loop, so the user is asked to
 * clear the browser's cache instead.
 */
export function reloadDidNotHelp() {
  try {
    const last = JSON.parse(window.sessionStorage.getItem(RELOAD_KEY) ?? "null");
    if (!last) return false;
    if (last.from !== env.buildCommit) {
      window.sessionStorage.removeItem(RELOAD_KEY);
      return false;
    }
    return Date.now() - last.at < RELOAD_WINDOW_MS;
  } catch {
    return false;
  }
}

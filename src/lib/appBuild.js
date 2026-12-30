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

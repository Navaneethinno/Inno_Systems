export const NOTICE_EVENT = "app-notice";

// A success toast (ErrorToaster shows it), e.g. a backend's message after an action.
export function showNotice(message) {
  if (message) window.dispatchEvent(new CustomEvent(NOTICE_EVENT, { detail: { message } }));
}

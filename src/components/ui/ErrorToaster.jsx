import { useEffect, useState } from "react";
import { API_ERROR_EVENT } from "../../api/httpClient";
import { NOTICE_EVENT } from "../../lib/notice";
import { Glyph } from "./Glyph";
import { IconButton } from "./IconButton";
import "./ErrorToaster.css";

const SHOW_MS = 6000;
let nextId = 1;

/**
 * Pops up the `message` of every failed API call (httpClient announces
 * them), so an error is visible even when the page's own inline error box
 * is scrolled out of view or hidden behind a modal. A success notice
 * (lib/notice.js) shows the same way, in green.
 */
export function ErrorToaster() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const show = (success) => (e) => {
      const id = nextId++;
      const message = e.detail?.message;
      setToasts((prev) => [...prev.filter((t) => t.message !== message), { id, message, success }]);
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), SHOW_MS);
    };
    const onError = show(false);
    const onNotice = show(true);
    window.addEventListener(API_ERROR_EVENT, onError);
    window.addEventListener(NOTICE_EVENT, onNotice);
    return () => {
      window.removeEventListener(API_ERROR_EVENT, onError);
      window.removeEventListener(NOTICE_EVENT, onNotice);
    };
  }, []);

  if (!toasts.length) return null;

  return (
    <div className="toaster" role="alert" aria-live="assertive">
      {toasts.map((t) => (
        <div key={t.id} className={`toaster__item ${t.success ? "toaster__item--success" : ""}`}>
          <span className="toaster__icon" aria-hidden="true">
            <Glyph name={t.success ? "check" : "alert"} size={18} />
          </span>
          <span className="toaster__content">
            <span className="toaster__title">{t.success ? "Done" : "Request failed"}</span>
            <span className="toaster__text">{t.message}</span>
          </span>
          <IconButton
            icon="close"
            label="Dismiss"
            tone="ghost"
            size={14}
            className="toaster__close"
            onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
          />
          <span className="toaster__timer" style={{ animationDuration: `${SHOW_MS}ms` }} aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

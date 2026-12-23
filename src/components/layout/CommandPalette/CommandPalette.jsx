import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { NAVIGATION } from "../../../config/navigation";
import { childrenOf } from "../../../lib/navTree";
import { Icon } from "../../icons/Icon";
import "./CommandPalette.css";

const RECENT_KEY = "console.recentPages";
const RECENT_MAX = 5;

// Every page in the navigation, with the trail that leads to it.
function flatten(nodes, trail = [], icon) {
  return nodes.flatMap((node) => {
    const ownIcon = node.icon ?? icon;
    const kids = childrenOf(node);
    if (kids) return flatten(kids, [...trail, node.label], ownIcon);
    return node.path ? [{ path: node.path, label: node.label, trail, icon: ownIcon ?? "compass" }] : [];
  });
}

// Matches every word somewhere in the label or trail; label hits rank first.
function score(page, words) {
  const label = page.label.toLowerCase();
  const all = `${label} ${page.trail.join(" ").toLowerCase()}`;
  if (!words.every((w) => all.includes(w))) return -1;
  let s = 0;
  words.forEach((w) => {
    if (label.startsWith(w)) s += 4;
    else if (label.includes(w)) s += 2;
    else s += 1;
  });
  return s;
}

const readRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) ?? [];
  } catch {
    return [];
  }
};

/**
 * Jump to any page from the keyboard: Ctrl/⌘ K or "/" opens it, arrows
 * move, Enter goes, Esc closes. With no query it lists recent pages.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState(readRecent);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pages = useMemo(() => flatten(NAVIGATION), []);

  // Remember where the person has been.
  useEffect(() => {
    if (!pages.some((p) => p.path === pathname)) return;
    setRecent((prev) => {
      const next = [pathname, ...prev.filter((p) => p !== pathname)].slice(0, RECENT_MAX);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  }, [pathname, pages]);

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) {
      const recents = recent.map((p) => pages.find((x) => x.path === p)).filter(Boolean);
      const rest = pages.filter((p) => !recent.includes(p.path));
      return [
        ...recents.map((p) => ({ ...p, group: "Recent" })),
        ...rest.map((p) => ({ ...p, group: "All pages" })),
      ];
    }
    return pages
      .map((p) => ({ p, s: score(p, words) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => b.s - a.s)
      .map(({ p }) => ({ ...p, group: "Pages" }));
  }, [query, pages, recent]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);

  const go = useCallback(
    (page) => {
      if (!page) return;
      close();
      navigate(page.path);
    },
    [close, navigate]
  );

  // Global shortcuts. "/" only when not typing somewhere.
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("command-palette:open", onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("command-palette:open", onOpen);
    };
  }, [open]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => setActive(0), [query]);

  // Keep the highlighted row in view.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  let lastGroup = null;
  return (
    <div className="cmdk" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmdk__panel" role="dialog" aria-modal="true" aria-label="Go to page">
        <div className="cmdk__search">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            className="cmdk__input"
            placeholder="Go to a page…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            aria-activedescendant={results[active] ? `cmdk-${active}` : undefined}
          />
          <kbd className="cmdk__kbd">Esc</kbd>
        </div>
        <ul className="cmdk__list" id="cmdk-list" role="listbox" ref={listRef}>
          {results.length === 0 && <li className="cmdk__empty">No page matches “{query}”.</li>}
          {results.map((page, i) => {
            const header = page.group !== lastGroup ? page.group : null;
            lastGroup = page.group;
            return (
              <li key={`${page.group}:${page.path}`} role="none">
                {header && <div className="cmdk__group">{header}</div>}
                <div
                  id={`cmdk-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  className={`cmdk__item ${i === active ? "cmdk__item--active" : ""}`}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(page)}
                >
                  <span className="cmdk__icon">
                    <Icon name={page.icon} size={16} />
                  </span>
                  <span className="cmdk__label">{page.label}</span>
                  {page.trail.length > 0 && <span className="cmdk__trail">{page.trail.join(" › ")}</span>}
                  {page.path === pathname && <span className="cmdk__here">Current</span>}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="cmdk__foot">
          <span><kbd className="cmdk__kbd">↑</kbd><kbd className="cmdk__kbd">↓</kbd> move</span>
          <span><kbd className="cmdk__kbd">Enter</kbd> open</span>
          <span><kbd className="cmdk__kbd">Ctrl</kbd><kbd className="cmdk__kbd">K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}

export const openCommandPalette = () => window.dispatchEvent(new Event("command-palette:open"));

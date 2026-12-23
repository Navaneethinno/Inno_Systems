import { ThemeToggle } from "../ui/ThemeToggle";
import { Icon } from "../icons/Icon";
import { useSidebar } from "./sidebarContext";
import { PageBreadcrumbs } from "./PageBreadcrumbs";
import { UserMenu } from "./UserMenu";
import { openCommandPalette } from "./CommandPalette/CommandPalette";
import "./Topbar.css";

export function Topbar() {
  const { isMobile, rail, mobileOpen, toggleCollapsed, toggleMobile } = useSidebar();
  const expanded = isMobile ? mobileOpen : !rail;

  return (
    <header className="topbar">
      <button
        type="button"
        className="topbar__nav-toggle"
        onClick={isMobile ? toggleMobile : toggleCollapsed}
        aria-label={expanded ? "Hide navigation" : "Show navigation"}
        aria-expanded={expanded}
        title={expanded ? "Hide navigation" : "Show navigation"}
      >
        <Icon name={isMobile ? "menu" : "sidebar"} />
      </button>

      <PageBreadcrumbs />

      <div className="topbar__actions">
        <button type="button" className="topbar__cmdk" onClick={openCommandPalette} aria-label="Go to a page (Ctrl+K)">
          <Icon name="search" size={16} />
          <span className="topbar__cmdk-text">Go to a page…</span>
          <span className="topbar__cmdk-keys" aria-hidden="true">
            <kbd className="cmdk__kbd">Ctrl</kbd>
            <kbd className="cmdk__kbd">K</kbd>
          </span>
        </button>
        <ThemeToggle />
        <span className="topbar__divider" aria-hidden="true" />
        <UserMenu />
      </div>
    </header>
  );
}

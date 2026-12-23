/**
 * SEASONAL — December snow. Everything for it lives in this folder.
 *
 * To remove it after the season: delete src/seasonal/ and the lines
 * marked "SEASONAL" (LoginPage.jsx, Sidebar.jsx, DashboardPage.jsx).
 * Also: a Santa hat on the logo (hats.css) and on the tab icon, fairy lights
 * on the top bar, and a countdown and Santa's sleigh on the Overview banner
 * (extras.css).
 * It also switches itself off outside 1 Dec – 6 Jan, and for anyone whose
 * system asks for reduced motion.
 */
import { SnowScene } from "./SnowScene";
import { HeroExtras } from "./HeroExtras";
import "./snow.css";
import "./hats.css";
import "./extras.css";
import faviconHat from "./favicon-hat.svg";

export function inSnowSeason(date = new Date()) {
  const m = date.getMonth();
  return m === 11 || (m === 0 && date.getDate() <= 6);
}

// Santa hats (hats.css) hang off this class on <html>.
// ...and the tab icon wears one too.
if (typeof document !== "undefined" && inSnowSeason()) {
  document.documentElement.classList.add("season-december");
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) {
    icon.setAttribute("type", "image/svg+xml");
    icon.setAttribute("href", faviconHat);
  }
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function SeasonalSnow(props) {
  if (!inSnowSeason() || reducedMotion()) return null;
  return <SnowScene {...props} />;
}

// The Overview banner's countdown chip and flying sleigh.
export function SeasonalHeroExtras() {
  if (!inSnowSeason()) return null;
  return <HeroExtras />;
}

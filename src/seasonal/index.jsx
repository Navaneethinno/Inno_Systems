/**
 * SEASONAL — December snow. Everything for it lives in this folder.
 *
 * To remove it after the season: delete src/seasonal/ and the lines
 * marked "SEASONAL" (LoginPage.jsx, Sidebar.jsx, DashboardPage.jsx).
 * It also switches itself off outside 1 Dec – 6 Jan, and for anyone whose
 * system asks for reduced motion.
 */
import { SnowScene } from "./SnowScene";
import "./snow.css";

export function inSnowSeason(date = new Date()) {
  const m = date.getMonth();
  return m === 11 || (m === 0 && date.getDate() <= 6);
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function SeasonalSnow(props) {
  if (!inSnowSeason() || reducedMotion()) return null;
  return <SnowScene {...props} />;
}

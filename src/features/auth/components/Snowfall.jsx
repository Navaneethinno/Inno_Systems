import { useEffect, useRef } from "react";

/**
 * A quiet seasonal snowfall behind the sign-in brand panel: a canvas of
 * slow, drifting flakes in three depths. Only in season (1 Dec – 6 Jan),
 * never when the person asked for reduced motion, and paused while the tab
 * is hidden.
 */
export function inSnowSeason(date = new Date()) {
  const m = date.getMonth();
  return m === 11 || (m === 0 && date.getDate() <= 6);
}

export function Snowfall({ density = 70 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let flakes = [];
    let raf = 0;
    let last = performance.now();

    const make = (top) => {
      const depth = Math.random(); // 0 far … 1 near
      return {
        x: Math.random() * w,
        y: top ? -10 : Math.random() * h,
        r: 0.6 + depth * 2.2,
        vy: 12 + depth * 38, // px / s
        sway: 8 + depth * 18,
        phase: Math.random() * Math.PI * 2,
        freq: 0.3 + Math.random() * 0.6,
        alpha: 0.25 + depth * 0.55,
      };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((density * w * h) / (800 * 800));
      flakes = Array.from({ length: Math.max(20, count) }, () => make(false));
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += f.freq * dt;
        const x = f.x + Math.sin(f.phase) * f.sway;
        if (f.y > h + 10) Object.assign(f, make(true));
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [density]);

  return <canvas ref={ref} className="login__snow" aria-hidden="true" />;
}

import { useEffect, useRef } from "react";

/**
 * SEASONAL (December). A canvas laid over its parent: falling flakes that
 * settle into a drift along the "ground", and a little snowplough that
 * drives across to clear it once it's deep enough.
 *
 * The parent must be positioned (relative/absolute/sticky).
 * `groundSelector` (optional): a child of the parent whose top edge is the
 *   ground, e.g. the sidebar footer. Otherwise the parent's bottom edge.
 * `snowman` (optional): where a snowman stands, as a fraction of the width.
 * `density`: flakes per 800×800 px. `maxDrift`: px the drift may reach.
 */
const COL = 3; // px per drift column

export function SnowScene({ density = 60, maxDrift = 16, groundSelector, plow = true, snowman, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let w = 0;
    let h = 0;
    let ground = 0;
    let flakes = [];
    let drift = new Float32Array(0);
    let puffs = [];
    // The plough is always on screen: parked at one end, it warms up when
    // the bank is deep, drives across clearing it, then parks at the other
    // end. { x: blade, dir: ±1 facing, carried, state, t }
    let plough = null;
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    let sinceClear = 0; // s since the plough last passed

    const newFlake = (top) => {
      const depth = Math.random();
      return {
        x: Math.random() * w,
        y: top ? -8 : Math.random() * ground,
        r: 0.6 + depth * 2,
        vy: 14 + depth * 34,
        sway: 6 + depth * 14,
        phase: Math.random() * Math.PI * 2,
        freq: 0.3 + Math.random() * 0.6,
        alpha: 0.3 + depth * 0.55,
        lands: depth > 0.35, // far flakes melt away instead of settling
      };
    };

    const measure = () => {
      const rect = host.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const groundEl = groundSelector ? host.querySelector(groundSelector) : null;
      ground = groundEl ? groundEl.getBoundingClientRect().top - rect.top : h;
      const cols = Math.ceil(w / COL) + 1;
      if (drift.length !== cols) {
        const old = drift;
        drift = new Float32Array(cols);
        drift.set(old.subarray(0, Math.min(old.length, cols)));
      }
      if (plough?.state === "parked") plough = parkAt(plough.dir);
      const count = Math.max(16, Math.round((density * w * ground) / (800 * 800)));
      if (flakes.length !== count) flakes = Array.from({ length: count }, () => newFlake(false));
    };

    const settle = (x, r) => {
      const c = Math.round(x / COL);
      const amount = 0.9 + r * 1.1;
      // A soft bell over ±5 columns, so the bank builds smoothly.
      for (let k = -5; k <= 5; k += 1) {
        const i = c + k;
        if (i < 0 || i >= drift.length) continue;
        drift[i] = Math.min(maxDrift, drift[i] + amount * 1.7 * (maxDrift / 14) * Math.exp(-(k * k) / 8));
      }
    };

    // Snow slumps: a step steeper than the angle of repose slides down.
    const relax = () => {
      for (let pass = 0; pass < 3; pass += 1) {
        for (let i = 0; i < drift.length - 1; i += 1) {
          const d = drift[i] - drift[i + 1];
          if (Math.abs(d) > 0.45) {
            const move = (d - Math.sign(d) * 0.45) * 0.3;
            drift[i] -= move;
            drift[i + 1] += move;
          }
        }
      }
    };

    const meanDrift = () => {
      let s = 0;
      for (let i = 0; i < drift.length; i += 1) s += drift[i];
      return drift.length ? s / drift.length : 0;
    };

    const PARK = 54; // blade position from the end it's parked at
    const parkAt = (dir) => ({ x: dir > 0 ? PARK : w - PARK, dir, carried: 0, state: "parked", t: 0 });

    const exhaust = (strength) => {
      // A grey puff from the exhaust at the back.
      puffs.push({
        x: plough.x - plough.dir * 31,
        y: ground - 9,
        vx: -plough.dir * (6 + Math.random() * 8),
        vy: -14 - Math.random() * 10 * strength,
        r: 1.4 + Math.random() * 1.2 * strength,
        life: 0.9,
        c: "190,200,215",
        g: -10,
      });
    };

    const stepPlough = (dt) => {
      if (!plough) return;
      plough.t += dt;

      if (plough.state === "parked") {
        // Keep its spot clear, and idle with the odd puff.
        const a = Math.floor(Math.min(plough.x, plough.x - plough.dir * 34) / COL);
        const b = Math.ceil(Math.max(plough.x, plough.x - plough.dir * 34) / COL);
        for (let i = Math.max(0, a); i <= Math.min(drift.length - 1, b); i += 1) drift[i] = Math.min(drift[i], 1.5);
        if (Math.random() < dt * 0.6) exhaust(0.6);
        return;
      }
      if (plough.state === "warming") {
        if (Math.random() < dt * 6) exhaust(1);
        if (plough.t > 1.6) {
          plough.state = "driving";
          plough.t = 0;
        }
        return;
      }

      plough.x += plough.dir * 45 * dt;
      if (Math.random() < dt * 3) exhaust(0.8);
      // The blade scoops the columns it passes over.
      const c = Math.round(plough.x / COL);
      for (let k = 0; k <= 2; k += 1) {
        const i = c + plough.dir * k;
        if (i >= 0 && i < drift.length && drift[i] > 0.4) {
          plough.carried = Math.min(14, plough.carried + drift[i] * 0.06);
          drift[i] *= 0.08;
          if (Math.random() < 0.5) {
            puffs.push({
              x: plough.x + plough.dir * 4,
              y: ground - 6 - Math.random() * 6,
              vx: plough.dir * (30 + Math.random() * 50),
              vy: -40 - Math.random() * 50,
              r: 0.8 + Math.random() * 1.6,
              life: 1,
            });
          }
        }
      }
      // At the far end: dump the load, turn round and park there.
      if ((plough.dir > 0 && plough.x >= w - 6) || (plough.dir < 0 && plough.x <= 6)) {
        for (let n = 0; n < 14; n += 1) {
          puffs.push({
            x: plough.x,
            y: ground - 4 - Math.random() * 8,
            vx: plough.dir * (10 + Math.random() * 40),
            vy: -30 - Math.random() * 60,
            r: 1 + Math.random() * 2,
            life: 1,
          });
        }
        plough = parkAt(-plough.dir);
        sinceClear = 0;
      }
    };

    // A snowman with a scarf and a carrot nose; the drift is drawn over his
    // base, and the plough drives past in front of him.
    const drawSnowman = () => {
      if (snowman == null) return;
      const x = w * snowman;
      const y = ground;
      const ball = (cx, cy, r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.2, cx, cy, r);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(1, "#d5e2f5");
        ctx.fillStyle = g;
        ctx.fill();
      };
      // arms
      ctx.strokeStyle = "#7a4b25";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 22);
      ctx.lineTo(x - 15, y - 28);
      ctx.moveTo(x - 12, y - 26.5);
      ctx.lineTo(x - 14, y - 31);
      ctx.moveTo(x + 6, y - 22);
      ctx.lineTo(x + 15, y - 27 + Math.sin(clock * 2) * 1.5); // a little wave
      ctx.stroke();
      ball(x, y - 8, 10);
      ball(x, y - 22, 7);
      ball(x, y - 33, 5.5);
      // scarf
      ctx.fillStyle = "#e23b3b";
      ctx.fillRect(x - 5.5, y - 29, 11, 2.6);
      ctx.fillRect(x + 2, y - 28, 2.6, 7);
      // eyes, buttons, nose
      ctx.fillStyle = "#1d2433";
      [[-2, -34.5], [2, -34.5], [0, -23], [0, -19]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 0.9, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "#ff8c1a";
      ctx.beginPath();
      ctx.moveTo(x, y - 33);
      ctx.lineTo(x + 6, y - 32);
      ctx.lineTo(x, y - 31.4);
      ctx.closePath();
      ctx.fill();
    };

    const drawDrift = () => {
      if (!drift.length) return;
      // Drawn from a softened copy, so the bank's edge reads as snow.
      const n = drift.length;
      const soft = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        let sum = 0;
        let cnt = 0;
        for (let k = -3; k <= 3; k += 1) {
          const j = i + k;
          if (j >= 0 && j < n) {
            sum += drift[j];
            cnt += 1;
          }
        }
        soft[i] = sum / cnt;
      }
      ctx.beginPath();
      ctx.moveTo(0, ground);
      for (let i = 0; i < n; i += 1) {
        const x = i * COL;
        const y = ground - soft[i];
        if (i === 0) ctx.lineTo(x, y);
        else {
          const px = (i - 1) * COL;
          const py = ground - soft[i - 1];
          ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        }
      }
      ctx.lineTo(w, ground);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, ground - maxDrift, 0, ground);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(1, "rgba(214,228,255,0.85)");
      ctx.fillStyle = g;
      ctx.fill();
    };

    const roundRect = (x, y, rw, rh, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + rw, y, x + rw, y + rh, r);
      ctx.arcTo(x + rw, y + rh, x, y + rh, r);
      ctx.arcTo(x, y + rh, x, y, r);
      ctx.arcTo(x, y, x + rw, y, r);
      ctx.closePath();
    };

    // A small, round, friendly plough. Drawn facing +x with its blade at 0.
    const drawPlough = () => {
      if (!plough) return;
      const { x, dir, carried, state } = plough;
      const busy = state !== "parked";
      ctx.save();
      ctx.translate(x, ground);
      ctx.scale(dir, 1);
      // Rumbles while warming up, bobs while driving, still when parked.
      const bob = state === "driving" ? Math.sin(clock * 18) * 0.5 : state === "warming" ? Math.sin(clock * 60) * 0.6 : 0;

      // snow pushed ahead of the blade
      if (carried > 0.5) {
        ctx.beginPath();
        ctx.ellipse(5, -2, 4 + carried * 0.5, 2 + carried * 0.45, 0, Math.PI, 0);
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.fill();
      }
      // blade
      ctx.fillStyle = "#cfd8e6";
      roundRect(-2, -13 + bob, 5, 12, 1.5);
      ctx.fill();
      ctx.fillStyle = "#8a97ad";
      ctx.fillRect(-6, -8 + bob, 4, 2);
      // body
      ctx.fillStyle = "#ff9f1c";
      roundRect(-30, -15 + bob, 25, 10, 4);
      ctx.fill();
      // cabin
      ctx.fillStyle = "#ffb84d";
      roundRect(-27, -25 + bob, 13, 11, 3);
      ctx.fill();
      // window
      ctx.fillStyle = "#bfe3ff";
      roundRect(-24, -23 + bob, 8, 6, 1.5);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(-23, -22 + bob, 2, 4);
      // stripe
      ctx.fillStyle = "#e07a00";
      ctx.fillRect(-30, -9 + bob, 25, 2);
      // roof beacon, blinking
      const on = busy && Math.floor(clock * 4) % 2 === 0;
      ctx.beginPath();
      ctx.arc(-20.5, -27 + bob, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = on ? "#ff4d4d" : "#ffd166";
      ctx.fill();
      if (on) {
        ctx.beginPath();
        ctx.arc(-20.5, -27 + bob, 6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,77,77,0.18)";
        ctx.fill();
      }
      // wheels
      const spin = state === "driving" ? clock * 12 : 0;
      [-25, -11].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, -4, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#1d2433";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(wx + Math.cos(spin) * 1.2, -4 + Math.sin(spin) * 1.2, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = "#9aa6bb";
        ctx.fill();
      });
      ctx.restore();
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += f.freq * dt;
        const x = f.x + Math.sin(f.phase) * f.sway;
        const c = Math.round(x / COL);
        const surface = ground - (c >= 0 && c < drift.length ? drift[c] : 0);
        if (f.y >= surface) {
          if (f.lands && x > 0 && x < w) settle(x, f.r);
          Object.assign(f, newFlake(true));
          continue;
        }
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
        ctx.fill();
      }

      relax();
      sinceClear += dt;
      // The plough comes by when the drift is deep, or every ~40 s once
      // there's a visible layer — whichever is first.
      if (plow && !plough && w > 120) plough = parkAt(1);
      if (plow && plough?.state === "parked") {
        const mean = meanDrift();
        if (mean > maxDrift * 0.55 || (sinceClear > 75 && mean > maxDrift * 0.3)) {
          plough.state = "warming";
          plough.t = 0;
        }
      }
      stepPlough(dt);
      drawSnowman();
      drawDrift();

      puffs = puffs.filter((p) => p.life > 0);
      for (const p of puffs) {
        p.vy += (p.g ?? 160) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.c ?? "255,255,255"},${Math.max(0, p.life)})`;
        ctx.fill();
      }
      drawPlough();
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    raf = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [density, maxDrift, groundSelector, plow, snowman]);

  return <canvas ref={ref} className={`seasonal-snow ${className}`} aria-hidden="true" />;
}

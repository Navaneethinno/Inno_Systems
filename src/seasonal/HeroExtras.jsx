/**
 * SEASONAL — extras for the Overview banner: a countdown chip (to
 * Christmas, then to the New Year) and Santa's sleigh flying across now
 * and then.
 */
const DAY = 86400000;

export function countdownText(now = new Date()) {
  const y = now.getFullYear();
  const today = new Date(y, now.getMonth(), now.getDate());
  const days = (target) => Math.round((target - today) / DAY);
  if (now.getMonth() === 0) return { icon: "🎆", text: `Happy New Year ${y}!` };
  const toXmas = days(new Date(y, 11, 25));
  if (toXmas > 1) return { icon: "🎄", text: `${toXmas} days to Christmas` };
  if (toXmas === 1) return { icon: "🎄", text: "Christmas is tomorrow" };
  if (toXmas === 0) return { icon: "🎅", text: "Merry Christmas!" };
  const toNewYear = days(new Date(y + 1, 0, 1));
  return { icon: "✨", text: toNewYear === 1 ? "New Year tomorrow" : `${toNewYear} days to the New Year` };
}

export function HeroExtras() {
  const { icon, text } = countdownText();
  return (
    <>
      <span className="seasonal-countdown">
        <span aria-hidden="true">{icon}</span> {text}
      </span>
      <span aria-hidden="true" className="seasonal-santa">
        <svg viewBox="0 0 124 48" className="seasonal-santa__art">
          <path d="M24 20 C38 26 48 26 60 24" stroke="#f2c14e" strokeWidth="1.4" fill="none" />
          <g className="seasonal-santa__deer">
            <path d="M12 9 l-3 -6 M12 9 l2 -6 M10 5 l-3 -1 M13 5 l3 -2" stroke="#8a5a2b" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="25" cy="21" rx="11" ry="6" fill="#b9824f" />
            <circle cx="12" cy="14" r="5" fill="#b9824f" />
            <circle cx="7.2" cy="15.5" r="2.3" fill="#ff3b3b" />
            <circle cx="11" cy="12.5" r="0.9" fill="#2b1a0e" />
            <path d="M18 25 l-4 6 M22 26 l-1 7 M30 26 l2 7 M34 24 l4 5" stroke="#8a5a2b" strokeWidth="2" strokeLinecap="round" />
            <path d="M36 18 l4 -2" stroke="#f4e4cf" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <circle cx="101" cy="15" r="8" fill="#5b7a3a" />
          <path d="M97 8 l4 -3 l4 3" stroke="#f2c14e" strokeWidth="1.6" fill="none" />
          <circle cx="82" cy="20" r="8.5" fill="#e23b3b" />
          <circle cx="79" cy="9" r="5" fill="#ffd9b8" />
          <path d="M74 11 q5 9 10 0 z" fill="#ffffff" />
          <path d="M74 7 q5 -9 11 -1 z" fill="#e23b3b" />
          <circle cx="73.5" cy="6" r="1.8" fill="#ffffff" />
          <rect x="74" y="6" width="11" height="2.4" rx="1.2" fill="#ffffff" />
          <path d="M60 22 h44 c4 0 6 3 5 7 l-2 5 h-38 c-6 0 -9 -5 -9 -12 z" fill="#c81d3a" />
          <path d="M62 24 h40" stroke="#f2c14e" strokeWidth="1.6" />
          <path d="M58 40 h48 c4 0 6 -2 6 -5" stroke="#f2c14e" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M72 34 v6 M98 34 v6" stroke="#f2c14e" strokeWidth="1.6" />
        </svg>
      </span>
    </>
  );
}

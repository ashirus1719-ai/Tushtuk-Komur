import type { CSSProperties } from "react";

// The "Новый год" look: warm bulb light, two pine boughs, a few snowflakes. Purely decorative
// and deterministic: the same markup is rendered on the site and in the admin preview.

type Point = { x: number; y: number };

// A bough is a curved stem with needle pairs along it; a few warm bulbs hang on the tips.
const STEM = { from: { x: -12, y: -6 }, control: { x: 120, y: 18 }, to: { x: 222, y: 112 } } as const;
const NEEDLE_STEPS = 30;

function bezier(t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * STEM.from.x + 2 * u * t * STEM.control.x + t * t * STEM.to.x,
    y: u * u * STEM.from.y + 2 * u * t * STEM.control.y + t * t * STEM.to.y,
  };
}

function buildBough() {
  const shades: string[][] = [[], [], []];
  const bulbs: Point[] = [];
  const round = (value: number) => Math.round(value * 10) / 10;
  for (let step = 1; step <= NEEDLE_STEPS; step += 1) {
    const t = step / NEEDLE_STEPS;
    const here = bezier(t);
    const ahead = bezier(Math.min(1, t + 0.01));
    const angle = Math.atan2(ahead.y - here.y, ahead.x - here.x);
    const length = 34 - t * 20;
    for (const side of [-1, 1]) {
      const spread = angle + side * (0.95 - t * 0.25);
      const tip = { x: here.x + Math.cos(spread) * length, y: here.y + Math.sin(spread) * length };
      shades[(step + (side > 0 ? 1 : 0)) % 3].push(`M${round(here.x)} ${round(here.y)}L${round(tip.x)} ${round(tip.y)}`);
      if (step % 7 === 0 && side > 0) bulbs.push({ x: round(tip.x), y: round(tip.y) });
    }
  }
  return { shades: shades.map((segments) => segments.join("")), bulbs };
}

const BOUGH = buildBough();
const SHADE_COLORS = ["#1c4a37", "#2a6248", "#153b2c"] as const;

function Bough({ side }: { side: "left" | "right" }) {
  return (
    <svg className={`holiday-bough holiday-bough-${side}`} viewBox="0 0 240 160" focusable="false">
      <path d={`M${STEM.from.x} ${STEM.from.y}Q${STEM.control.x} ${STEM.control.y} ${STEM.to.x} ${STEM.to.y}`} fill="none" stroke="#3a2a1a" strokeWidth="4" strokeLinecap="round" />
      {BOUGH.shades.map((d, index) => (
        <path key={SHADE_COLORS[index]} d={d} fill="none" stroke={SHADE_COLORS[index]} strokeWidth="3" strokeLinecap="round" />
      ))}
      {BOUGH.bulbs.map((bulb) => (
        <g key={`${bulb.x}-${bulb.y}`} className="holiday-bulb">
          <circle cx={bulb.x} cy={bulb.y} r="9" fill="#ffd98a" opacity=".22" />
          <circle cx={bulb.x} cy={bulb.y} r="3.2" fill="#ffe3a3" />
        </g>
      ))}
    </svg>
  );
}

// A fixed seed keeps server and client markup identical.
function flakes(count: number) {
  let seed = 20_270_101;
  const next = () => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return seed / 4_294_967_296;
  };
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    x: Math.round(next() * 1000) / 10,
    size: Math.round((2.5 + next() * 3.5) * 10) / 10,
    opacity: Math.round((0.5 + next() * 0.4) * 100) / 100,
    duration: Math.round(15 + next() * 14),
    delay: -Math.round(next() * 28),
    sway: Math.round((next() - 0.5) * 70),
  }));
}

const FLAKES = flakes(26);

export default function NewYear() {
  return (
    <>
      <span className="holiday-glow holiday-glow-left" />
      <span className="holiday-glow holiday-glow-right" />
      <Bough side="left" />
      <Bough side="right" />
      <ul className="holiday-snow">
        {FLAKES.map((flake) => (
          <li
            key={flake.id}
            style={{
              "--x": `${flake.x}%`,
              "--s": `${flake.size}px`,
              "--o": flake.opacity,
              "--t": `${flake.duration}s`,
              "--d": `${flake.delay}s`,
              "--sway": `${flake.sway}px`,
            } as CSSProperties}
          />
        ))}
      </ul>
    </>
  );
}

import type { CSSProperties } from "react";

// A fixed seed keeps the snow positions identical on the server and client.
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

import { useMemo } from "react";
import { MASCOT_INK, type MausColor } from "@/lib/mascot";
import { usePrefersReducedMotion } from "./mascot-clock";

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic animated geometric avatar accent for Silas chats and bot lists; respects prefers-reduced-motion. */
export function GeometricAvatar({
  seed,
  color = "green",
  size = 44,
  busy = false,
  animated = true,
  label,
}: {
  seed: string;
  color?: MausColor;
  size?: number;
  busy?: boolean;
  animated?: boolean;
  label?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const move = animated && !reducedMotion;
  const ink = MASCOT_INK[color] ?? MASCOT_INK.green;

  const shape = useMemo(() => {
    const h = hashSeed(seed || "silas");
    const sides = 3 + (h % 4); // triangle, square, pentagon, hexagon
    const rotation = (h >> 4) % 360;
    const points: string[] = [];
    const r = 17;
    for (let i = 0; i < sides; i += 1) {
      const angle = ((i * 360) / sides + rotation) * (Math.PI / 180);
      points.push(`${(24 + r * Math.cos(angle)).toFixed(1)},${(24 + r * Math.sin(angle)).toFixed(1)}`);
    }
    return { points: points.join(" "), orbitAngle: (h >> 12) % 360 };
  }, [seed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      data-geometric-avatar=""
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="pointer-events-none block shrink-0 overflow-visible"
    >
      <circle
        cx="24"
        cy="24"
        r="22"
        fill="none"
        stroke={ink}
        strokeOpacity="0.18"
        strokeWidth="1.25"
        strokeDasharray="4 4"
        className={move ? (busy ? "silas-geo-spin-fast" : "silas-geo-spin") : undefined}
      />
      <polygon
        points={shape.points}
        fill={ink}
        fillOpacity="0.1"
        stroke={ink}
        strokeOpacity="0.32"
        strokeWidth="1"
        className={move ? "silas-geo-breathe" : undefined}
      />
      <circle
        cx={24 + 22 * Math.cos((shape.orbitAngle * Math.PI) / 180)}
        cy={24 + 22 * Math.sin((shape.orbitAngle * Math.PI) / 180)}
        r="2"
        fill={ink}
        fillOpacity="0.7"
        className={move ? (busy ? "silas-geo-spin-fast" : "silas-geo-spin") : undefined}
      />
    </svg>
  );
}

/** Playful on purpose, and never something a bot could really be doing to the person's work, like "Deploying". */
const WORDS = [
  "Stargazing",
  "Orbiting the problem",
  "Compiling stardust",
  "Aligning the planets",
  "Rubber-ducking",
  "Warming up thrusters",
  "Untangling wormholes",
  "Chasing comets",
  "Refactoring the cosmos",
  "Caching moonlight",
  "Counting semicolons",
  "Bending spacetime",
  "Herding asteroids",
  "Buffering brilliance",
  "Charting constellations",
  "Debugging gravity",
  "Consulting the moon",
  "Spinning up neurons",
  "Dodging black holes",
  "Parsing starlight",
  "Polishing Saturn’s rings",
  "Reticulating nebulae",
  "Launching brainwaves",
  "Looping around Jupiter",
  "Tuning the telescope",
  "Hatching supernovas",
  "Collecting cosmic rays",
  "Overclocking curiosity",
];

const WORD_MS = 3200;

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** The word for this moment of a reply. Every word shows once before any repeats, in an order that varies by reply. */
export function statusWord(startedAt: number, now: number): string {
  const count = WORDS.length;
  const seed = Math.floor(startedAt / 7) % (count * count);
  let stride = 1 + (seed % (count - 1));
  while (gcd(stride, count) !== 1) stride += 1;
  const turn = Math.max(0, Math.floor((now - startedAt) / WORD_MS));
  return WORDS[(Math.floor(seed / count) + turn * stride) % count];
}

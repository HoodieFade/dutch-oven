// A small random generator with a fixed seed, so every run gives the same nights.
export function randomizer(seed: number) {
  let state = seed;
  const next = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (a: number, b: number) => a + (b - a) * next();
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(6.28318530718 * next());
  return { next, between, normal };
}
export type Random = ReturnType<typeof randomizer>;

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const blend = (a: number, b: number, k: number) => a + (b - a) * clamp(k);

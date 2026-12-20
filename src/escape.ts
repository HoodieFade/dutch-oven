// Her. When she notices, where her nose is on every route, and how many breaths catch the smell.
import { type Air, fade, gasLeft, HALF, puff, under, WATCH } from "./air.ts";
import { blend, clamp, type Random } from "./random.ts";

export const SMELL_PPM = 0.008; // median of 26 published detection thresholds for hydrogen sulfide

export type Guess = { smell: number; wake: number }; // what she can smell, and how slowly she wakes up
export const USUAL: Guess = { smell: SMELL_PPM, wake: 1 };

export type Her = {
  slow: number; // 1 is usual, 1.3 is 30% slower
  grip: number; // seconds he holds the blanket
  tangled: number; // seconds she spends inside it if she jumps
  cycle: number; // seconds per breath
  phase: number; // where in the breath she is when it starts
  hold: number; // seconds she can hold her breath
  wall?: boolean; // a wall on her side of the bed
};
export const randomHer = (r: Random): Her => ({
  slow: clamp(1 + 0.22 * r.normal(), 0.65, 1.7),
  grip: r.next() < 0.4 ? r.between(0.3, 1.8) : 0,
  tangled: r.between(0.35, 1.5),
  cycle: r.between(3, 4.6),
  phase: r.next(),
  hold: clamp(42 * Math.exp(0.3 * r.normal()), 18, 95),
});

// The routes are written for a 1.6 m bed. On a wider one everything moves outwards by this much.
const wider = (air: Air) => air.bed.half - HALF;
const atPillow = (air: Air, t: number) => under(air, t, 0.34 + wider(air), -0.72);

// ppm at her nose at time t, when she starts to move at time go
type Route = (air: Air, t: number, go: number, her: Her) => number;

const roll: Route = (air, t, go, her) => {
  const start = go + her.grip * 0.35, a = t - start, edge = 0.42 * her.slow, w = wider(air);
  if (a < edge) return under(air, t, blend(0.34 + w, 0.86 + w, a / edge), -0.72);
  const b = a - edge, out = start + edge;
  const nose = [blend(0.9, 1.3, b / 0.5) + w, blend(0.70, 0.16, (b / 0.38) ** 2), -0.72];
  return puff(gasLeft(air, out) * 0.06, t - out, [0.85 + w, 0.6, -0.6], 0.14, 0.22, 0.22, nose);
};
const jump: Route = (air, t, go, her) => {
  const start = go + her.grip * 0.6, a = t - start, free = 0.35 * her.slow + her.tangled, w = wider(air);
  if (a < 0) return atPillow(air, t);
  if (a < free) return Math.max(atPillow(air, t) * 0.8, 0.5 * under(air, t, 0.2 + w, -0.35) * clamp(a / 0.5));
  const nose = [blend(0.34, 0.9, (a - free - 0.8) / 1) + w, 2.0, blend(-0.45, 0.2, (a - free - 0.8) / 1)];
  return puff(gasLeft(air, start) * 0.55, t - start, [0.3 + w, 0.8, -0.35], 0.26, 0.22, 0.42, nose);
};
const crawl: Route = (air, t, go, her) => {
  const start = go + 0.25, speed = 0.62 / her.slow, z = -0.72 + speed * (t - start), w = wider(air);
  if (t < start) return atPillow(air, t);
  if (z < 1.12) return under(air, t, 0.28 + w - 0.22 * Math.exp(-((z - 0.05) ** 2) / 0.12), z); // right past the source
  const out = start + 1.84 / speed;
  const nose = [0.3 + w, blend(0.6, 1.6, (t - out) / 0.8), blend(1.2, 2.6, (t - out) / 1.6)];
  return puff(gasLeft(air, out) * 0.25, t - out, [0.2 + w, 0.6, 1.1], 0.2, 0.2, 0.25, nose);
};
const toss: Route = (air, t, go, her) => {
  const start = go + 0.35 * her.slow + her.grip, a = t - start;
  if (a < 0) return atPillow(air, t);
  const away = her.wall ? 0 : blend(0, 1, (a - 1.4) / 1.6); // with a wall there she stays and sits
  const nose = [0.34 + wider(air) + 1.6 * away, blend(0.74, 1.3, a / 0.8) + 0.3 * away, blend(-0.72, -0.45, a / 0.8)];
  return puff(gasLeft(air, start), a, [-0.05, 0.72, -0.2], 0.3, 0.2, 0.26, nose);
};
const climb: Route = (air, t, go, her) => {
  const start = go + 0.2, a = t - start, over = 1.35 * her.slow, w = wider(air);
  if (a < 0.3) return atPillow(air, t);
  const b = a - over;
  const nose = a < over
    ? [blend(0.34 + w, -0.9 - w, (a - 0.3) / (over - 0.3)), 1.02, -0.42]
    : [blend(-0.9, -2.2, b / 1.1) - w, blend(1.0, 1.6, b / 0.6), -0.42];
  return puff(gasLeft(air, start + 0.3) * 0.7, a - 0.3, [-0.28 - w, 0.72, -0.1], 0.24, 0.16, 0.3, nose);
};
const stay: Route = (air, t) => t <= WATCH ? atPillow(air, t) : atPillow(air, WATCH) * fade(air, t);

export const ROUTES = {
  roll: { name: "Roll off the bed", nose: roll },
  jump: { name: "Jump up, blanket and all", nose: jump },
  crawl: { name: "Crawl out at the feet", nose: crawl },
  toss: { name: "Throw the blanket off", nose: toss },
  climb: { name: "Climb over him", nose: climb },
  hold: { name: "Hold her breath", nose: stay },
};
export type Way = keyof typeof ROUTES;
export const WAYS = Object.keys(ROUTES) as Way[];

// Breathing in takes 40% of a breath. A breath counts if the smell is above the limit at any moment of it.
export function breaths(ppm: (t: number) => number, her: Her, from: number, to: number, smell: number) {
  let count = 0, first = -1;
  for (let b = -1;; b++) {
    const start = (b + her.phase) * her.cycle;
    if (start > to) break;
    for (let t = Math.max(start, from); t <= Math.min(to, start + 0.4 * her.cycle); t += 0.05) {
      if (ppm(t) > smell) {
        count++;
        if (first < 0) first = t;
        break;
      }
    }
  }
  return { count, first };
}

export const asleep = (air: Air, her: Her, g: Guess = USUAL) =>
  breaths((t) => atPillow(air, t), her, 0, WATCH, g.smell).count;

export function reachesHer(air: Air, smell = SMELL_PPM) {
  for (let t = 0; t < WATCH; t += 0.05) if (atPillow(air, t) > smell) return t;
  return Infinity;
}

// One night on one route. Returns how many breaths of it she took, 0 is a clean escape.
export function night(air: Air, loud: boolean, her: Her, way: Way, r: Random, g: Guess = USUAL) {
  const nose = ROUTES[way].nose;
  let go: number;
  if (loud) go = r.between(0.22, 0.75) * g.wake + 0.02; // her ears wake her up
  else { // nothing to hear, so the first bad breath wakes her up
    const { first } = breaths((t) => atPillow(air, t), her, 0, WATCH, g.smell);
    go = first < 0 ? Infinity : first + 0.15 + r.between(0.22, 0.75) * g.wake + 0.25;
  }
  if (way === "hold") {
    const start = go === Infinity ? WATCH : go, end = start + her.hold;
    const before = breaths((t) => atPillow(air, t), her, 0, Math.min(start, WATCH), g.smell).count;
    return before + (nose(air, end, 0, her) > g.smell ? 1 : 0);
  }
  return breaths((t) => nose(air, t, go, her), her, 0, WATCH, g.smell).count;
}

// He pulls the edge up to his own nose and takes one breath. Returns the strongest ppm in it.
export function hisNose(air: Air, t0: number, cycle: number) {
  let top = 0;
  for (let t = t0; t <= t0 + 0.4 * cycle; t += 0.05) top = Math.max(top, under(air, t, -air.bed.half, -0.62));
  return top;
}

// He only lifts the blanket and sniffs the room.
export const hisRoom = (air: Air, t0: number, him: Her) =>
  breaths(
    (t) =>
      t < t0
        ? 0
        : puff(gasLeft(air, t0) * 0.5, t - t0, [-0.2, 0.72, -0.35], 0.22, 0.2, 0.25, [-air.bed.half, 0.78, -0.7]),
    him,
    t0,
    WATCH,
    SMELL_PPM,
  ).count;

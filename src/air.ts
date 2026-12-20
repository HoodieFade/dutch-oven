// The gas. Under the blanket it moves in a thin layer of air, seen from above as a grid.
// In the room it is a warm puff that rises and grows.
// x runs across the bed, 0 is the middle, he is on the left and she is on the right.
// z runs from the headboard to the feet.
import { clamp, type Random } from "./random.ts";

export const SOURCE_PPM = 26; // hydrogen sulfide in a fart, 1.06 micromol per litre
export const HALF = 0.36; // from the middle of a 1.6 m bed to each of them, m
export const WATCH = 14; // seconds we watch every night
export const FRAME = 0.1; // seconds between saved pictures of the air

const CELL = 0.05, ACROSS = 38, ALONG = 42, LEFT = -0.95, HEAD = -0.95, STEP = 0.01;
const FRAMES = Math.round(WATCH / FRAME) + 1, CELLS = ACROSS * ALONG;
const LAYER = 0.05; // usual height of the air gap, m
export const GRID = { cell: CELL, across: ACROSS, along: ALONG, left: LEFT, head: HEAD, frames: FRAMES };

const cellAt = (x: number, z: number) =>
  clamp(Math.round((z - HEAD) / CELL - 0.5), 0, ALONG - 1) * ACROSS +
  clamp(Math.round((x - LEFT) / CELL - 0.5), 0, ACROSS - 1);

// How high the blanket sits above the sheet, or above the two bodies
const heights = (half: number) =>
  Float64Array.from({ length: CELLS }, (_, c) => {
    const x = LEFT + ((c % ACROSS) + 0.5) * CELL, z = HEAD + (Math.floor(c / ACROSS) + 0.5) * CELL;
    const him = Math.abs(x + half) < 0.21 && z > -0.6, her = Math.abs(x - half) < 0.18 && z > -0.6;
    return z < -0.6 ? 0.1 : him || her ? 0.022 : Math.abs(x) < 0.2 ? 0.075 : 0.05;
  });

export type Bed = {
  half: number; // from the middle of the bed to each of them, m
  spread: number; // how fast the gas mixes, m2/s
  draft: number; // how hard the pulled blanket pushes the air, m/s
  draftTime: number; // how quickly that push dies, s
  leak: number; // how fast gas gets out at the edges, m/s
  x: number; // where he farts
  z: number;
  ml: number;
  seconds: number; // how long the fart is
  pull: number; // when he pulls the blanket over her head, s
};
export type BedChange = { spread?: number; leak?: number; ml?: number; exactMl?: number; half?: number };

const usualMl = (r: Random, exact?: number) => {
  const ml = clamp(90 * Math.exp(0.35 * r.normal()), 33, 180); // 33 to 125 ml were measured, 90 in the middle
  return exact ?? ml;
};
export const randomBed = (r: Random, change: BedChange = {}): Bed => ({
  half: change.half ?? HALF,
  spread: Math.exp(r.between(Math.log(0.008), Math.log(0.028))) * (change.spread ?? 1),
  draft: r.between(0.22, 0.6),
  draftTime: r.between(0.5, 1.2),
  leak: r.between(0.004, 0.02) * (change.leak ?? 1),
  x: -(change.half ?? HALF) + r.between(-0.06, 0.1),
  z: r.between(-0.08, 0.08),
  ml: usualMl(r, change.exactMl) * (change.ml ?? 1),
  seconds: r.between(0.35, 1.3),
  pull: r.between(0.25, 0.7),
});

export type Air = { bed: Bed; ppm: Float32Array; left: number[] };

export function fart(bed: Bed): Air {
  const height = heights(bed.half);
  const gas = new Float64Array(CELLS), next = new Float64Array(CELLS); // ppm x metres of layer
  const ppm = new Float32Array(FRAMES * CELLS), left: number[] = [], source: number[] = [];
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) source.push(cellAt(bed.x + a * CELL, bed.z + b * CELL));
  }
  const perStep = SOURCE_PPM * bed.ml / 1e6 / (CELL * CELL) * STEP / bed.seconds / 9; // 1e6 ml in a cubic metre

  for (let s = 0, f = 0; s <= WATCH / STEP; s++) {
    const t = s * STEP;
    if (t >= f * FRAME - 1e-9 && f < FRAMES) {
      for (let c = 0; c < CELLS; c++) ppm[f * CELLS + c] = gas[c] / height[c];
      left.push(gas.reduce((a, b) => a + b, 0));
      f++;
    }
    if (t < bed.seconds) { for (const c of source) gas[c] += perStep; }

    // The flow is written as volume, speed x height, so air is never squeezed and ppm can only fall.
    const push = t > bed.pull ? bed.draft * Math.exp(-(t - bed.pull) / bed.draftTime) : 0;
    const toHead = -push * LAYER, toHer = 0.55 * push * LAYER;
    const burst = 0.35 * Math.exp(-t / 0.35) * LAYER * CELL;
    const carried = (from: number, to: number, flow: number) => (flow > 0 ? from : to) * flow * STEP / CELL;
    const mixed = (a: number, b: number, from: number, to: number) =>
      bed.spread * Math.min(height[a], height[b]) * (from - to) / CELL / CELL * STEP;

    next.set(gas);
    for (let j = 0; j < ALONG; j++) {
      for (let i = 0; i < ACROSS; i++) {
        const a = j * ACROSS + i, here = gas[a] / height[a];
        if (i < ACROSS - 1) {
          const b = a + 1, there = gas[b] / height[b];
          const x = LEFT + (i + 1) * CELL - bed.x, z = HEAD + (j + 0.5) * CELL - bed.z;
          const r2 = Math.max(CELL * CELL, x * x + z * z);
          const flux = mixed(a, b, here, there) + carried(here, there, toHer + burst * x / r2);
          next[a] -= flux;
          next[b] += flux;
        }
        if (j < ALONG - 1) {
          const b = a + ACROSS, there = gas[b] / height[b];
          const x = LEFT + (i + 0.5) * CELL - bed.x, z = HEAD + (j + 1) * CELL - bed.z;
          const r2 = Math.max(CELL * CELL, x * x + z * z);
          const flux = mixed(a, b, here, there) + carried(here, there, toHead + burst * z / r2);
          next[a] -= flux;
          next[b] += flux;
        }
        if (j === 0) next[a] -= here * -toHead * STEP / CELL;
        if (i === ACROSS - 1) next[a] -= here * toHer * STEP / CELL;
        if (i === 0 || i === ACROSS - 1 || j === ALONG - 1 || j === 0) {
          next[a] -= gas[a] * Math.min(0.9, bed.leak * STEP / CELL);
        }
      }
    }
    for (let c = 0; c < CELLS; c++) gas[c] = Math.max(0, next[c]);
  }
  return { bed, ppm, left };
}

// ppm under the blanket at a point
export function under(air: Air, t: number, x: number, z: number) {
  const f = clamp(t / FRAME, 0, FRAMES - 1), a = f | 0, b = Math.min(FRAMES - 1, a + 1), k = f - a;
  const c = cellAt(x, z);
  return air.ppm[a * CELLS + c] * (1 - k) + air.ppm[b * CELLS + c] * k;
}

// gas still under the blanket, ppm x cubic metres
export const gasLeft = (air: Air, t: number) => air.left[Math.min(FRAMES - 1, Math.round(t / FRAME))] * CELL * CELL;

// how much of it is left after we stop watching, the last 4 seconds tell how fast it fades
export const fade = (air: Air, t: number) => Math.pow(air.left[FRAMES - 1] / air.left[FRAMES - 41], (t - WATCH) / 4);

// ppm at a nose from a puff in the room
export function puff(
  gas: number,
  age: number,
  from: number[],
  size: number,
  grows: number,
  rises: number,
  nose: number[],
) {
  const s = size + grows * age, dy = nose[1] - from[1] - rises * age;
  const far = (nose[0] - from[0]) ** 2 + dy * dy + (nose[2] - from[2]) ** 2;
  return gas / (15.75 * s * s * s) * Math.exp(-far / (2 * s * s));
}

// A bedroom seen from above, in metres. x goes right from the left wall, y goes down from the top wall.
// The bed can stand anywhere and be turned. At turn 0 the headboard looks at the top wall, 90 is the right wall.
import { HALF } from "./air.ts";
import type { Way } from "./escape.ts";

export type Wall = "top" | "right" | "bottom" | "left";
export type Opening = { wall: Wall; center_m: number };
export type RoomFile = {
  room: { width_m: number; length_m: number };
  bed: { width_m: number; center_m: [number, number]; turn_deg: number };
  she_sleeps: "left" | "right"; // as seen from above with the headboard at the top
  windows: Opening[];
  doors: Opening[];
  fart_ml: number | "usual";
};
export type Point = [number, number];
export type Exit = { name: string; kind: "window" | "door"; wall: Wall; at: Point };
export type Plan = {
  width: number;
  length: number;
  bed: { width: number; center: Point; turn: number };
  side: 1 | -1; // 1 if she is on the right
  half: number; // from the middle of the bed to each of them
  exits: Exit[];
};

export const BED_LENGTH = 2.3; // with the headboard
export const WALLS: Wall[] = ["top", "right", "bottom", "left"];
export const INWARD: Record<Wall, Point> = { top: [0, 1], right: [-1, 0], bottom: [0, -1], left: [1, 0] };
const STEP = 0.3, BODY = 0.2; // she lands 0.3 m from the bed and needs 0.2 m to the wall

export const wallPoint = (w: Wall, c: number, width: number, length: number): Point =>
  w === "top" ? [c, 0] : w === "bottom" ? [c, length] : w === "left" ? [0, c] : [width, c];

// a point given from the middle of the bed, x across it and z from the headboard to the feet
export function inRoom(p: Plan, [x, z]: Point): Point {
  const a = p.bed.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [p.bed.center[0] + c * x - s * z, p.bed.center[1] + s * x + c * z];
}
export function inBed(p: Plan, [x, y]: Point): Point {
  const a = p.bed.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const dx = x - p.bed.center[0], dy = y - p.bed.center[1];
  return [c * dx + s * dy, -s * dx + c * dy];
}
export const corners = (p: Plan, more = 0): Point[] => {
  const w = p.bed.width / 2 + more, l = BED_LENGTH / 2 + more;
  return ([[-w, -l], [w, -l], [w, l], [-w, l]] as Point[]).map((c) => inRoom(p, c));
};
const within = (p: Plan, [x, y]: Point, margin: number) =>
  x >= margin && y >= margin && x <= p.width - margin && y <= p.length - margin;
export const fits = (p: Plan) => corners(p).every((c) => within(p, c, -0.011));

export function makePlan(file: RoomFile): Plan {
  const { width_m: width, length_m: length } = file.room;
  const exits = (list: Opening[], kind: "window" | "door") =>
    list.map((o, i): Exit => ({
      name: `${kind} ${i + 1}`,
      kind,
      wall: o.wall,
      at: wallPoint(o.wall, o.center_m, width, length),
    }));
  return {
    width,
    length,
    bed: { width: file.bed.width_m, center: file.bed.center_m, turn: file.bed.turn_deg },
    side: file.she_sleeps === "right" ? 1 : -1,
    half: HALF * file.bed.width_m / 1.6,
    exits: [...exits(file.windows, "window"), ...exits(file.doors, "door")],
  };
}

export function readRoom(text: string): { plan: Plan; ml?: number } {
  const file = JSON.parse(text) as RoomFile, wrong: string[] = [];
  const number = (v: unknown, name: string, min: number, max: number) => {
    if (typeof v !== "number" || !(v >= min && v <= max)) {
      wrong.push(`${name} has to be a number from ${min} to ${max}`);
    }
  };
  number(file.room?.width_m, "room.width_m", 2, 15);
  number(file.room?.length_m, "room.length_m", 2, 15);
  number(file.bed?.width_m, "bed.width_m", 1.2, 2.2);
  number(file.bed?.center_m?.[0], "bed.center_m, the first number,", 0, 15);
  number(file.bed?.center_m?.[1], "bed.center_m, the second number,", 0, 15);
  number(file.bed?.turn_deg, "bed.turn_deg", -360, 360);
  if (file.she_sleeps !== "left" && file.she_sleeps !== "right") wrong.push('she_sleeps has to be "left" or "right"');
  if (file.fart_ml !== "usual") number(file.fart_ml, 'fart_ml, or the word "usual",', 10, 400);
  for (const [kind, list] of [["window", file.windows ?? []], ["door", file.doors ?? []]] as [string, Opening[]][]) {
    list.forEach((o, i) => {
      if (!WALLS.includes(o.wall)) wrong.push(`${kind} ${i + 1}, wall has to be one of ${WALLS.join(", ")}`);
      const along = o.wall === "left" || o.wall === "right" ? file.room?.length_m : file.room?.width_m;
      number(o.center_m, `${kind} ${i + 1}, center_m`, 0, along);
    });
  }
  if (!wrong.length && !fits(makePlan({ ...file, windows: [], doors: [] }))) {
    wrong.push(`the bed sticks out of the room, it is ${BED_LENGTH} m long with the headboard`);
  }
  if (wrong.length) throw new Error("your room file needs a fix\n  " + wrong.join("\n  "));
  return {
    plan: makePlan({ ...file, windows: file.windows ?? [], doors: file.doors ?? [] }),
    ml: file.fart_ml === "usual" ? undefined : file.fart_ml,
  };
}

// Where she lands on every way out, in bed coordinates, the best place first
function places(p: Plan, way: Way): Point[] {
  const edge = p.bed.width / 2 + STEP, foot = BED_LENGTH / 2 + STEP, s = p.side;
  const her = [0.2, 0.6, -0.1, -0.5].map((z): Point => [s * edge, z]);
  const him = [0.2, 0.6, -0.1, -0.5].map((z): Point => [-s * edge, z]);
  const feet = [s * p.half, 0, -s * p.half].map((x): Point => [x, foot]);
  if (way === "roll") return her;
  if (way === "climb") return him;
  if (way === "crawl") return feet;
  if (way === "jump") return [her[1], her[0], feet[0], feet[1], her[2]];
  if (way === "toss") return [...her, ...feet, ...him];
  return [];
}
export function landing(p: Plan, way: Way): Point | null {
  return places(p, way).map((q) => inRoom(p, q)).find((q) => within(p, q, BODY)) ?? null;
}
// Why she cannot take this way in this room, empty if she can
export function blocked(p: Plan, way: Way): string {
  if (way === "toss" || way === "hold" || landing(p, way)) return "";
  return {
    roll: "a wall on her side",
    climb: "a wall on his side",
    crawl: "a wall at the feet",
    jump: "no floor to land on",
  }[
    way
  ];
}

const bedHas = (p: Plan, q: Point, more: number) => {
  const [x, z] = inBed(p, q);
  return Math.abs(x) < p.bed.width / 2 + more && Math.abs(z) < BED_LENGTH / 2 + more;
};
export const doorBlocked = (p: Plan, e: Exit) =>
  e.kind === "door" && bedHas(p, [e.at[0] + INWARD[e.wall][0] * 0.35, e.at[1] + INWARD[e.wall][1] * 0.35], 0.05);

// The shortest walk around the bed to the nearest window or door
export function walk(p: Plan, from: Point): { exit: Exit; path: Point[]; metres: number } | null {
  const AIR = 0.15, far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const free = (a: Point, b: Point) => {
    const n = Math.ceil(far(a, b) / 0.04) + 1;
    for (let i = 0; i <= n; i++) {
      if (bedHas(p, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], AIR)) return false;
    }
    return true;
  };
  const turns = corners(p, AIR + 0.03).filter((c) => within(p, c, 0.1));
  let best: { exit: Exit; path: Point[]; metres: number } | null = null;
  for (const exit of p.exits) {
    if (doorBlocked(p, exit)) continue;
    const n = INWARD[exit.wall], aim: Point = [exit.at[0] + n[0] * 0.3, exit.at[1] + n[1] * 0.3];
    let ends: Point[] = [aim];
    if (bedHas(p, aim, AIR)) { // a window behind the bed, she leans over from the side
      const w = p.bed.width / 2 + AIR + 0.03, l = BED_LENGTH / 2 + AIR + 0.03;
      ends = [];
      for (let k = -1; k <= 1.001; k += 0.1) {
        ends.push(...([[-w, k * l], [w, k * l], [k * w, l], [k * w, -l]] as Point[]).map((q) => inRoom(p, q)));
      }
      ends = ends.filter((q) => within(p, q, 0.1) && far(q, exit.at) < 1.1);
    }
    for (const end of ends) {
      const nodes = [from, ...turns, end],
        cost = nodes.map(() => Infinity),
        back = nodes.map(() => -1),
        done = new Set<number>();
      cost[0] = 0;
      while (done.size < nodes.length) {
        let a = -1;
        for (let i = 0; i < nodes.length; i++) if (!done.has(i) && (a < 0 || cost[i] < cost[a])) a = i;
        if (cost[a] === Infinity) break;
        done.add(a);
        for (let b = 0; b < nodes.length; b++) {
          const d = cost[a] + far(nodes[a], nodes[b]);
          if (!done.has(b) && d < cost[b] && free(nodes[a], nodes[b])) (cost[b] = d, back[b] = a);
        }
      }
      const last = nodes.length - 1, metres = cost[last] + far(end, exit.at) - 0.3;
      if (cost[last] === Infinity || (best && metres >= best.metres)) continue;
      const path: Point[] = [];
      for (let i = last; i >= 0; i = back[i]) path.unshift(nodes[i]);
      best = { exit, path, metres: Math.max(0, metres) };
    }
  }
  return best;
}

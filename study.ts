// Runs every night and saves it to data/.
// deno run --allow-read --allow-write study.ts
import { type Air, type BedChange, fart, randomBed } from "./src/air.ts";
import {
  asleep,
  type Guess,
  hisNose,
  hisRoom,
  night,
  randomHer,
  reachesHer,
  SMELL_PPM,
  USUAL,
  type Way,
  WAYS,
} from "./src/escape.ts";
import { randomizer } from "./src/random.ts";

const started = performance.now();
const NIGHTS = 10_000, AIRS = 400;
const percent = (a: number, b: number) => (a / b * 100).toFixed(1) + "%";
const save = (name: string, head: string[], rows: (string | number)[][]) =>
  Deno.writeTextFile(`data/${name}.csv`, [head, ...rows].map((r) => r.join(",")).join("\n") + "\n");
const breathsHead = WAYS.map((w) => "breaths_" + w);
await Deno.mkdir("data", { recursive: true });

// 400 farts under a blanket, every night picks one of them
const r = randomizer(20261220);
console.log(`letting ${AIRS} farts spread under a blanket`);
const airs = Array.from({ length: AIRS }, () => fart(randomBed(r)));
await save(
  "0-farts",
  ["fart", "ml", "fart_s", "blanket_pulled_s", "spread_m2_s", "draft_m_s", "leak_m_s", "reaches_her_nose_s"],
  airs.map((a, i) => [
    i + 1,
    a.bed.ml.toFixed(0),
    a.bed.seconds.toFixed(2),
    a.bed.pull.toFixed(2),
    a.bed.spread.toFixed(4),
    a.bed.draft.toFixed(2),
    a.bed.leak.toFixed(4),
    reachesHer(a) === Infinity ? "never" : reachesHer(a).toFixed(2),
  ]),
);

// 1. 10,000 nights, all six ways out on each of them
const rows: (string | number)[][] = [];
const clean = { loud: {} as Record<Way, number>, silent: {} as Record<Way, number> };
const nights = { loud: 0, silent: 0 };
for (const w of WAYS) clean.loud[w] = clean.silent[w] = 0;
for (let i = 0; i < NIGHTS; i++) {
  const which = Math.floor(r.next() * airs.length), air = airs[which], her = randomHer(r);
  const sound = r.next() < 0.5 ? "loud" : "silent";
  nights[sound]++;
  const took = WAYS.map((w) => night(air, sound === "loud", her, w, r));
  WAYS.forEach((w, k) => clean[sound][w] += took[k] === 0 ? 1 : 0);
  rows.push([
    i + 1,
    sound,
    which + 1,
    her.slow.toFixed(2),
    her.cycle.toFixed(2),
    her.hold.toFixed(0),
    ...took,
    asleep(air, her),
  ]);
}
await save("1-nights", [
  "night",
  "sound",
  "fart",
  "slowness",
  "breath_s",
  "can_hold_s",
  ...breathsHead,
  "breaths_asleep",
], rows);
console.log(`\n${NIGHTS.toLocaleString("en-US")} nights, ${nights.loud} loud and ${nights.silent} silent`);
for (const w of WAYS) {
  console.log(
    `  ${w.padEnd(6)} loud ${percent(clean.loud[w], nights.loud).padStart(6)}   silent ${
      percent(clean.silent[w], nights.silent).padStart(6)
    }`,
  );
}

// 2. then he checks what he did
const room = Array.from({ length: NIGHTS }, () => {
  const air = airs[Math.floor(r.next() * airs.length)], him = randomHer(r);
  return hisRoom(air, r.between(4, 7), him);
});
const nose = Array.from({ length: NIGHTS }, () => {
  const air = airs[Math.floor(r.next() * airs.length)], him = randomHer(r);
  return hisNose(air, r.between(4, 7), him.cycle);
});
await save(
  "2-his-nose",
  ["night", "breaths_lifting_it", "ppb_with_his_nose_under_it"],
  room.map((b, i) => [i + 1, b, (nose[i] * 1000).toFixed(2)]),
);
console.log(`\nhe lifts the blanket and sniffs the room, smells it on ${room.filter((b) => b > 0).length} nights`);
console.log(`he puts his nose under the edge, smells it on ${nose.filter((p) => p > SMELL_PPM).length} nights`);

// 3. every guess broken on purpose, the same 2,000 nights each time
const GUESSES: { name: string; her?: Partial<Guess>; bed?: BedChange }[] = [
  { name: "as in the study" },
  { name: "she has a better nose (2 ppb)", her: { smell: 0.002 } },
  { name: "she has a worse nose (16 ppb)", her: { smell: 0.016 } },
  { name: "she wakes up twice as slowly", her: { wake: 2 } },
  { name: "she wakes up 4 times as slowly", her: { wake: 4 } },
  { name: "the gas spreads twice as fast", bed: { spread: 2 } },
  { name: "the gas spreads twice as slowly", bed: { spread: 0.5 } },
  { name: "the blanket leaks 3 times more", bed: { leak: 3 } },
  { name: "the fart is twice as big", bed: { ml: 2 } },
  { name: "the fart is half as big", bed: { ml: 0.5 } },
];
const ready = new Map<string, Air[]>(), table: (string | number)[][] = [], all: (string | number)[][] = [];
console.log("\nclean escapes with every guess changed, roll off the bed");
GUESSES.forEach(({ name, her = {}, bed = {} }, g) => {
  const random = randomizer(7), key = JSON.stringify(bed);
  const beds = Array.from({ length: 100 }, () => randomBed(random, bed));
  if (!ready.has(key)) ready.set(key, beds.map(fart));
  const pool = ready.get(key)!, guess = { ...USUAL, ...her };
  const got = { loud: 0, silent: 0 }, of = { loud: 0, silent: 0 };
  for (let i = 0; i < 2000; i++) {
    const air = pool[Math.floor(random.next() * pool.length)], who = randomHer(random);
    const sound = random.next() < 0.5 ? "loud" : "silent";
    const took = WAYS.map((w) => night(air, sound === "loud", who, w, random, guess));
    of[sound]++;
    got[sound] += took[0] === 0 ? 1 : 0;
    all.push([g + 1, i + 1, sound, ...took]);
  }
  table.push([g + 1, name, of.loud, got.loud, of.silent, got.silent]);
  console.log(
    `  ${name.padEnd(34)} loud ${percent(got.loud, of.loud).padStart(6)}   silent ${
      percent(got.silent, of.silent).padStart(6)
    }`,
  );
});
await save(
  "3-what-if",
  ["guess", "name", "loud_nights", "loud_roll_clean", "silent_nights", "silent_roll_clean"],
  table,
);
await save("3-what-if-nights", ["guess", "night", "sound", ...breathsHead], all);
console.log(`\ndone in ${((performance.now() - started) / 1000).toFixed(0)} s`);

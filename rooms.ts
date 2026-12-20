// 10,000 nights in every kind of bed, for the game. The walls, windows and doors are added later.
// deno run --allow-write=data rooms.ts     takes about five minutes
import { fart, randomBed } from "./src/air.ts";
import { night, randomHer, WAYS } from "./src/escape.ts";
import { randomizer } from "./src/random.ts";

const BEDS = [1.4, 1.6, 1.8, 2], FARTS = ["33", "usual", "180", "300"], NIGHTS = 10_000, FARTS_EACH = 400;
const lines: string[] = [];
for (const width of BEDS) {
  for (const size of FARTS) {
    const r = randomizer(20261220), r2 = randomizer(99);
    const bed = { half: 0.36 * width / 1.6, exactMl: size === "usual" ? undefined : Number(size) };
    const airs = Array.from({ length: FARTS_EACH }, () => fart(randomBed(r, bed)));
    const of = { loud: 0, silent: 0 };
    const clean = Object.fromEntries(["tossAtWall", ...WAYS].map((w) => [w, { loud: 0, silent: 0 }]));
    for (let i = 0; i < NIGHTS; i++) {
      const air = airs[Math.floor(r.next() * airs.length)], her = randomHer(r);
      const sound = r.next() < 0.5 ? "loud" : "silent", loud = sound === "loud";
      of[sound]++;
      for (const w of WAYS) clean[w][sound] += night(air, loud, her, w, r) === 0 ? 1 : 0;
      clean.tossAtWall[sound] += night(air, loud, { ...her, wall: true }, "toss", r2) === 0 ? 1 : 0;
    }
    for (const c of Object.values(clean)) {
      c.loud = Number((c.loud / of.loud).toFixed(4));
      c.silent = Number((c.silent / of.silent).toFixed(4));
    }
    lines.push(
      `  "${width}|${size}": ${JSON.stringify({ loudNights: of.loud, silentNights: of.silent, ways: clean })}`,
    );
    console.log(`${width} m bed, ${size} ml, roll ${clean.roll.loud} loud, ${clean.roll.silent} silent`);
  }
}
await Deno.writeTextFile("data/4-rooms.json", `{\n${lines.join(",\n")}\n}\n`);

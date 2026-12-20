// Runs the Dutch oven in your own bedroom and draws the map.
// deno run --allow-read --allow-write try.ts            uses room.json
// deno run --allow-read --allow-write try.ts mine.json  uses your file, the map goes to mine.svg
import { fart, randomBed, SOURCE_PPM } from "./src/air.ts";
import { hisNose, night, randomHer, reachesHer, ROUTES, SMELL_PPM, WAYS } from "./src/escape.ts";
import { draw } from "./src/map.ts";
import { randomizer } from "./src/random.ts";
import { readRoom } from "./src/room.ts";
import { judge, type Nights } from "./src/score.ts";

const file = Deno.args[0] ?? "room.json", NIGHTS = 10_000;
let room: ReturnType<typeof readRoom>;
try {
  room = readRoom(await Deno.readTextFile(file));
} catch (e) {
  console.error(
    e instanceof Deno.errors.NotFound
      ? `there is no file ${file} here`
      : e instanceof SyntaxError
      ? `${file} is not valid JSON, look for a missing comma or quote`
      : (e as Error).message,
  );
  Deno.exit(1);
}
const { plan, ml } = room;
console.log("running 10,000 nights in your bedroom, it takes under a minute\n");

const r = randomizer(20261220), r2 = randomizer(99);
const airs = Array.from({ length: 400 }, () => fart(randomBed(r, { half: plan.half, exactMl: ml })));
const of = { loud: 0, silent: 0 };
const nights = Object.fromEntries([...WAYS, "tossAtWall"].map((w) => [w, { loud: 0, silent: 0 }])) as Nights;
for (let i = 0; i < NIGHTS; i++) {
  const air = airs[Math.floor(r.next() * airs.length)], her = randomHer(r);
  const sound = r.next() < 0.5 ? "loud" : "silent", loud = sound === "loud";
  of[sound]++;
  for (const w of WAYS) nights[w][sound] += night(air, loud, her, w, r) === 0 ? 1 : 0;
  nights.tossAtWall[sound] += night(air, loud, { ...her, wall: true }, "toss", r2) === 0 ? 1 : 0;
}
for (const n of Object.values(nights)) n.loud /= of.loud, n.silent /= of.silent;
let caught = 0;
for (let i = 0; i < NIGHTS; i++) {
  const air = airs[Math.floor(r.next() * airs.length)], him = randomHer(r);
  if (hisNose(air, r.between(4, 7), him.cycle) > SMELL_PPM) caught++;
}

const { score, parts, ways } = judge(plan, nights);
const times = airs.map((a) => reachesHer(a)).sort((a, b) => a - b), middle = times[times.length / 2];
const size = `${plan.width} x ${plan.length} m`;
console.log(`${size}, she sleeps on the ${plan.side > 0 ? "right" : "left"}, vulnerability ${score} out of 100`);
console.log(
  middle === Infinity
    ? "on most nights the smell never gets to her nose"
    : `the smell gets to her nose in ${middle.toFixed(1)} s on a typical night`,
);
console.log(`\n   ${"way out".padEnd(26)}${"loud".padStart(6)}${"silent".padStart(8)}   then`);
ways.forEach((w, i) => {
  const name = ` ${w.why ? "-" : i + 1} ${ROUTES[w.way].name.padEnd(26)}`;
  if (w.why) return console.log(`${name}blocked, ${w.why}`);
  const then = w.walk
    ? `${w.walk.metres.toFixed(1)} m to ${w.walk.exit.name}`
    : w.spot
    ? "on the floor"
    : "still in bed";
  console.log(
    `${name}${((w.loud * 100).toFixed(0) + "%").padStart(6)}${
      ((w.silent * 100).toFixed(0) + "%").padStart(8)
    }   ${then}`,
  );
});

const litres = (ml ?? 90) / 1000, cube = plan.width * plan.length * 2.6 * 1000;
const weaker = SMELL_PPM / (SOURCE_PPM * litres / cube);
console.log(
  `\nwhat the score is made of, under the blanket ${parts.blanket.toFixed(0)} of 40, ways out that are blocked ${
    parts.trapped.toFixed(0)
  } of 35, way to fresh air ${parts.air.toFixed(0)} of 25`,
);
console.log(`\nbest for her, ${ROUTES[ways[0].way].name.toLowerCase()}`);
console.log(
  `if he looks under the blanket to check, he smells it himself on ${(caught / NIGHTS * 100).toFixed(0)}% of nights`,
);
console.log(
  `spread over the whole room it is ${
    weaker.toFixed(0)
  } times too weak to smell, so the danger is only under the blanket`,
);

const out = file.replace(/\.json$/i, "") + ".svg";
await Deno.writeTextFile(out, draw(plan, ways, size, score));
console.log(`\nthe map of your escape is in ${out}`);

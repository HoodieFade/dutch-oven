// One single night in detail, for the game on the site. The same farts, the same her, the same ways out.
import { type Air, fart, randomBed } from "./air.ts";
import { breaths, type Her, night, randomHer, reachesHer, ROUTES, SMELL_PPM, type Way } from "./escape.ts";
import { randomizer } from "./random.ts";
import type { Plan } from "./room.ts";

export type Night = {
  air: Air;
  her: Her;
  go: number; // when she starts to move, seconds after the fart
  bad: number; // breaths that caught the smell
  reaches: number; // when the smell gets to her pillow
  nose: (t: number) => number; // ppm at her nose
};

export function oneNight(p: Plan, way: Way, loud: boolean, seed: number, wall: boolean, ml?: number): Night {
  const r = randomizer(seed), air = fart(randomBed(r, { half: p.half, exactMl: ml }));
  const her = { ...randomHer(r), wall }, after = r.next();
  const pillow = ROUTES.hold.nose;
  const first = breaths((t) => pillow(air, t, 0, her), her, 0, 14, SMELL_PPM).first;
  const wake = 0.22 + 0.53 * after;
  const go = loud ? wake + 0.02 : first < 0 ? Infinity : first + 0.4 + wake;
  const same = { ...r, between: () => wake }; // night() gets the same reaction time
  return {
    air,
    her,
    go,
    bad: night(air, loud, her, way, same),
    reaches: reachesHer(air),
    nose: (t) => go === Infinity ? pillow(air, t, 0, her) : ROUTES[way].nose(air, t, go, her),
  };
}

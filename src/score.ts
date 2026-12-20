// How vulnerable a bedroom is, from 0 to 100. The percentages come from the simulated nights,
// the rest is the room itself, how many ways out are blocked and how far the fresh air is.
import { type Way, WAYS } from "./escape.ts";
import { blocked, landing, type Plan, type Point, walk } from "./room.ts";

export type Share = { loud: number; silent: number }; // share of nights without one breath of it, 0 to 1
export type Nights = Record<Way, Share> & { tossAtWall: Share };
export type Row = Share & {
  way: Way;
  why: string; // empty if this way is open
  spot: Point | null;
  walk: ReturnType<typeof walk>;
};

export function judge(p: Plan, nights: Nights) {
  const ways = WAYS.map((way): Row => {
    const why = blocked(p, way), spot = why ? null : landing(p, way);
    const share = way === "toss" && blocked(p, "roll") ? nights.tossAtWall : nights[way];
    return { way, why, ...share, spot, walk: spot && walk(p, spot) };
  });
  ways.sort((a, b) =>
    Number(!!a.why) - Number(!!b.why) || Math.round(b.loud * 100) - Math.round(a.loud * 100) ||
    (a.walk?.metres ?? (a.spot ? 50 : 99)) - (b.walk?.metres ?? (b.spot ? 50 : 99))
  );
  const best = ways[0], shut = ways.filter((w) => w.why).length;
  const blanket = Math.min(1, (1 - (best.loud + best.silent) / 2) / 0.5) * 40;
  const trapped = shut / 4 * 35;
  const air = (best.walk ? Math.min(1, best.walk.metres / 6) : 1) * 25;
  return { score: Math.round(blanket + trapped + air), parts: { blanket, trapped, air }, ways, best, shut };
}
export type Verdict = ReturnType<typeof judge>;

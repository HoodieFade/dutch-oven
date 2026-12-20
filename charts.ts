// Draws the pictures in images/ from the CSV files in data/ and from one fart under the blanket.
// deno run --allow-read --allow-write charts.ts
import { fart, HALF, randomBed, under } from "./src/air.ts";
import { ROUTES, SMELL_PPM, type Way, WAYS } from "./src/escape.ts";
import { randomizer } from "./src/random.ts";

const table = async (name: string) =>
  (await Deno.readTextFile(`data/${name}.csv`)).trim().split("\n").map((line) => line.split(","));

const BACK = "#071426", WHITE = "#ffffff", SOFT = "#cfe2f7";
const LOUD = "#d98a1f", SILENT = "#1f9bd1";
const FONT = `font-family="system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"`;
const W = 1000;

type Anchor = "start" | "middle" | "end";
const text = (x: number, y: number, s: string, size = 20, anchor: Anchor = "start", weight = 400, fill = WHITE) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${s}</text>`;
// a bar that grows to the right, rounded only at its end
const bar = (x: number, y: number, w: number, h: number, fill: string) => {
  const r = Math.min(4, w);
  return `<path d="M${x} ${y}h${w - r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${
    r - w
  }z" fill="${fill}"/>`;
};
const legend = (x: number, y: number) => [
  `<rect x="${x}" y="${y - 13}" width="15" height="15" rx="3" fill="${LOUD}"/>`,
  text(x + 23, y, "loud", 18, "start", 400, SOFT),
  `<rect x="${x + 82}" y="${y - 13}" width="15" height="15" rx="3" fill="${SILENT}"/>`,
  text(x + 105, y, "silent", 18, "start", 400, SOFT),
];
const save = (name: string, height: number, title: string, note: string, body: string[]) =>
  Deno.writeTextFile(
    `images/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${title}" ${FONT}>
<rect width="${W}" height="${height}" rx="14" fill="${BACK}"/>
${text(40, 58, title, 30, "start", 700)}
${text(40, 90, note, 19, "start", 400, SOFT)}
${body.join("\n")}
</svg>\n`,
  );
await Deno.mkdir("images", { recursive: true });

// one group of two bars, loud on top, silent under it
const pair = (x: number, y: number, full: number, loud: number, silent: number) =>
  [[loud, LOUD], [silent, SILENT]].flatMap(([v, color], i) => {
    const w = Math.max(3, (v as number) * full), top = y + i * 22;
    const share = (v as number) * 100, label = share > 0 && share < 1 ? "under 1%" : share.toFixed(0) + "%";
    return [bar(x, top, w, 20, color as string), text(x + w + 10, top + 16, label, 18, "start", 700)];
  });
const axis = (x: number, y1: number, y2: number) =>
  `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${SOFT}"/>`;

// ---------- six ways out ----------
{
  const [head, ...nights] = await table("1-nights");
  const share = (way: Way, sound: string) => {
    const these = nights.filter((n) => n[1] === sound), c = head.indexOf("breaths_" + way);
    return these.filter((n) => n[c] === "0").length / these.length;
  };
  const ways = WAYS.map((w) => ({ name: ROUTES[w].name, loud: share(w, "loud"), silent: share(w, "silent") }));
  ways.sort((a, b) => b.loud - a.loud);
  const x = 310, top = 136, row = 62;
  await save(
    "ways-out",
    top + ways.length * row + 14,
    "How often she gets out clean",
    "10,000 nights, not one breath of it",
    [
      ...legend(W - 200, 90),
      ...ways.flatMap((w, i) => [
        text(x - 16, top + i * row + 28, w.name, 20, "end"),
        ...pair(x, top + i * row, 590, w.loud, w.silent),
      ]),
      axis(x, top - 8, top + ways.length * row - 12),
    ],
  );
}

// ---------- every guess changed ----------
{
  const rows = (await table("3-what-if")).slice(1), x = 400, top = 136, row = 58;
  await save(
    "what-if",
    top + rows.length * row + 14,
    "What if we guessed wrong",
    "She rolls off the bed, 2,000 nights for every line",
    [
      ...legend(W - 200, 90),
      ...rows.flatMap((r, i) => [
        text(x - 16, top + i * row + 28, r[1], 20, "end", i === 0 ? 700 : 400),
        ...pair(x, top + i * row, 500, +r[3] / +r[2], +r[5] / +r[4]),
      ]),
      axis(x, top - 8, top + rows.length * row - 10),
    ],
  );
}

// ---------- one fart seen from above ----------
{
  const r = randomizer(20261220), farts = (await table("0-farts")).slice(1).map((f) => Number(f[7]));
  const beds = Array.from({ length: farts.length }, () => randomBed(r));
  const middle = farts.filter((t) => t).sort((a, b) => a - b)[Math.floor(farts.length / 2)];
  const which = farts.findIndex((t) => Math.abs(t - middle) < 0.03), air = fart(beds[which]);
  const size = 5, wide = 38 * size, tall = 42 * size, top = 150, gap = (W - 80 - 4 * wide) / 3;
  const COLORS = ["#3b1a5e", "#7a1a78", "#b5179e", "#e0447a", "#ff7a1f", "#ffb02e", "#ffe45c"];
  const LIMITS = [1, 4, 16, 50, 120, 250, 420].map((k) => k * SMELL_PPM);
  const body: string[] = [];
  [0.5, 1.5, +farts[which].toFixed(1), 8].forEach((t, k) => {
    const x0 = 40 + k * (wide + gap);
    body.push(`<rect x="${x0}" y="${top}" width="${wide}" height="${tall}" rx="8" fill="#12304f"/>`);
    for (let j = 0; j < 42; j++) {
      for (let i = 0, from = 0, last = -1; i <= 38; i++) {
        const ppm = i < 38 ? under(air, t, -0.95 + (i + 0.5) * 0.05, -0.95 + (j + 0.5) * 0.05) : -1;
        const level = LIMITS.filter((l) => ppm >= l).length - 1;
        if (i === 38 || level !== last) {
          if (last >= 0) {
            body.push(
              `<rect x="${x0 + from * size}" y="${top + j * size}" width="${
                (i - from) * size
              }" height="${size}" fill="${COLORS[last]}"/>`,
            );
          }
          from = i;
          last = level;
        }
      }
    }
    for (const [x, name] of [[-HALF, "him"], [HALF, "her"]] as [number, string][]) {
      const cx = x0 + (x + 0.95) / 0.05 * size, cy = top + (-0.72 + 0.95) / 0.05 * size;
      body.push(
        `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${WHITE}" stroke-width="2.5"/>`,
        `<rect x="${cx - 19}" y="${cy + 18}" width="38" height="${
          tall - 52
        }" rx="17" fill="none" stroke="${WHITE}" stroke-width="1.5" opacity=".55"/>`,
        text(cx, top - 10, name, 17, "middle", 600, SOFT),
      );
    }
    const note = k === 2
      ? "it gets to her nose"
      : ["he farts", "the blanket pushes it up", "", "everybody is in it"][k];
    body.push(
      text(x0, top + tall + 32, `${t.toFixed(1)} s`, 22, "start", 700),
      text(x0, top + tall + 56, note, 17, "start", 400, SOFT),
    );
  });
  COLORS.forEach((c, i) =>
    body.push(`<rect x="${250 + i * 54}" y="${top + tall + 90}" width="54" height="12" fill="${c}"/>`)
  );
  body.push(
    text(240, top + tall + 102, "she can just smell it", 17, "end", 400, SOFT),
    text(250 + COLORS.length * 54 + 12, top + tall + 102, "over 400 times stronger", 17, "start", 400, SOFT),
  );
  await save(
    "under-the-blanket",
    top + tall + 130,
    "One fart, seen from above",
    `Number ${which + 1} of ${farts.length}, the blanket is cut away`,
    body,
  );
}

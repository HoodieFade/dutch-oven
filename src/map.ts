// Draws the bedroom from above with every way out.
import { BED_LENGTH, inRoom, type Plan, type Point } from "./room.ts";
import type { Row } from "./score.ts";
import { ROUTES } from "./escape.ts";

const BACK = "#071426", WHITE = "#ffffff", SOFT = "#cfe2f7", WALL = "#8fb7dd", GREEN = "#7dffa8", PINK = "#ff5c93";

export function draw(p: Plan, ways: Row[], size: string, score: number) {
  const H = 760, scale = Math.min(520 / p.width, 560 / p.length);
  const x0 = 50 + (520 - p.width * scale) / 2, y0 = 130 + (560 - p.length * scale) / 2;
  const X = (x: number) => +(x0 + x * scale).toFixed(1), Y = (y: number) => +(y0 + y * scale).toFixed(1);
  const m = (v: number) => +(v * scale).toFixed(1);
  const out: string[] = [];
  const text = (x: number, y: number, s: string, px = 20, fill = WHITE, weight = 400, anchor = "start") =>
    out.push(
      `<text x="${x}" y="${y}" font-size="${px}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${s}</text>`,
    );
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = "") =>
    out.push(`<rect x="${X(x)}" y="${Y(y)}" width="${m(w)}" height="${m(h)}" rx="${m(r)}" fill="${fill}" ${extra}/>`);

  text(50, 62, "Her way out of your bedroom", 34, WHITE, 700);
  text(50, 94, `${size}, vulnerability ${score} out of 100, 10,000 simulated nights`, 19, SOFT);
  box(0, 0, p.width, p.length, 0, "#0c2238", `stroke="${WALL}" stroke-width="6"`);

  // the bed and the two of them, drawn from the middle of the bed and then turned
  const her = p.side * p.half, w = p.bed.width / 2, l = BED_LENGTH / 2;
  const part = (x: number, z: number, wide: number, long: number, r: number, fill: string) =>
    `<rect x="${m(x)}" y="${m(z)}" width="${m(wide)}" height="${m(long)}" rx="${m(r)}" fill="${fill}"/>`;
  out.push(
    `<g transform="translate(${X(p.bed.center[0])} ${Y(p.bed.center[1])}) rotate(${p.bed.turn})">`,
    part(-w, -l, p.bed.width, 0.1, 0.04, "#4f86b8"),
    part(-w, -l + 0.1, p.bed.width, BED_LENGTH - 0.1, 0.06, "#dfeafa"),
  );
  for (const [x, body] of [[-her, "#4f8fd0"], [her, PINK]] as [number, string][]) {
    out.push(
      part(x - 0.27, -l + 0.18, 0.54, 0.34, 0.12, WHITE),
      `<circle cx="${m(x)}" cy="${m(-l + 0.38)}" r="${m(0.12)}" fill="${body}"/>`,
    );
  }
  out.push(
    part(-w, -l + 0.6, p.bed.width, BED_LENGTH - 0.6, 0.08, "#a9c4e4"),
    `<ellipse cx="${m(-her * 0.8)}" cy="0" rx="${m(0.46)}" ry="${m(0.5)}" fill="url(#gas)"/></g>`,
  );
  for (const [x, who] of [[-her, "him"], [her, "her"]] as [number, string][]) {
    const [a, b] = inRoom(p, [x, 0.75]);
    text(X(a), Y(b), who, 17, "#0b2038", 700, "middle");
  }

  // windows and doors
  for (const e of p.exits) {
    const side = e.wall === "left" || e.wall === "right", half = e.kind === "window" ? 0.5 : 0.4;
    const [x, y] = e.at, color = e.kind === "window" ? "#5fd4ff" : "#ffb057";
    const a: Point = side ? [x, Math.max(0, y - half)] : [Math.max(0, x - half), y];
    const b: Point = side ? [x, Math.min(p.length, y + half)] : [Math.min(p.width, x + half), y];
    out.push(
      `<line x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${
        Y(b[1])
      }" stroke="${color}" stroke-width="12" stroke-linecap="round"/>`,
    );
    const at: Record<string, [number, number, string]> = {
      left: [X(0) + 14, Y(b[1]) + 14, "start"],
      right: [X(p.width) - 14, Y(b[1]) + 14, "end"],
      top: [X(x), Y(0) - 14, "middle"],
      bottom: [X(x), Y(p.length) + 30, "middle"],
    };
    const [tx, ty, anchor] = at[e.wall];
    text(tx, ty, e.name, 16, color, 600, anchor);
  }

  // ways out, the best one is drawn last and green
  const open = ways.map((w, i) => ({ ...w, n: i + 1 })).filter((w) => !w.why);
  for (const w of [...open].reverse()) {
    if (!w.spot) continue;
    const best = w.n === 1, color = best ? GREEN : WHITE;
    const path: Point[] = [inRoom(p, [her, -0.2]), ...(w.walk ? w.walk.path : [w.spot])];
    const d = path.map((q, i) => `${i ? "L" : "M"}${X(q[0])} ${Y(q[1])}`).join("");
    out.push(
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${best ? 6 : 2.5}" stroke-linejoin="round" ${
        best ? "" : 'stroke-dasharray="3 7" stroke-linecap="round" opacity=".8"'
      }/>`,
    );
  }
  for (const w of open) {
    if (!w.spot) continue;
    const best = w.n === 1;
    out.push(`<circle cx="${X(w.spot[0])}" cy="${Y(w.spot[1])}" r="15" fill="${best ? GREEN : WHITE}"/>`);
    text(X(w.spot[0]), Y(w.spot[1]) + 6, String(w.n), 18, "#04121f", 700, "middle");
  }

  // the table
  const tx = 618, loud = tx + 328, silent = tx + 402;
  text(loud, 150, "loud", 17, "#ffc46b", 600, "end");
  text(silent, 150, "silent", 17, "#7fdcff", 600, "end");
  ways.forEach((w, i) => {
    const y = 196 + i * 78, best = i === 0 && !w.why;
    if (best) {
      out.push(
        `<rect x="${tx - 22}" y="${
          y - 34
        }" width="444" height="68" rx="12" fill="#0f3a35" stroke="${GREEN}" stroke-width="2"/>`,
      );
    }
    text(tx - 4, y, w.why ? "–" : String(i + 1), 21, best ? GREEN : SOFT, 700);
    text(tx + 22, y, ROUTES[w.way].name, 20, w.why ? SOFT : WHITE, 600);
    if (w.why) return text(tx + 22, y + 24, "blocked, " + w.why, 16, PINK);
    text(loud, y, (w.loud * 100).toFixed(0) + "%", 22, best ? GREEN : WHITE, 700, "end");
    text(silent, y, (w.silent * 100).toFixed(0) + "%", 22, PINK, 700, "end");
    const then = w.walk
      ? `then ${w.walk.metres.toFixed(1)} m to ${w.walk.exit.name}`
      : w.spot
      ? "on the floor"
      : "still in bed";
    text(tx + 22, y + 24, then, 16, SOFT);
  });
  text(tx - 4, 690, "% of nights she gets out without one breath of it", 16, SOFT);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 ${H}" role="img" aria-label="Map of the bedroom with every way out" font-family="system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif">
<defs><radialGradient id="gas"><stop offset="0" stop-color="#ffe45c"/><stop offset=".45" stop-color="#ff7a1f" stop-opacity=".85"/><stop offset="1" stop-color="#b5179e" stop-opacity="0"/></radialGradient></defs>
<rect width="1060" height="${H}" rx="16" fill="${BACK}"/>
${out.join("\n")}
</svg>
`;
}

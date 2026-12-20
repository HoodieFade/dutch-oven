// Everything with words, the control panel, the verdict and the prompt.
import { ROUTES } from "../src/escape.ts";
import { doorBlocked } from "../src/room.ts";

const $ = (id) => document.getElementById(id), all = (q) => document.querySelectorAll(q);
export const num = (v) => Math.round(v).toLocaleString("en-US");
const pct = (v) => Math.round(v * 100) + "%";
const feet = (m) => {
  const i = Math.round(m / 0.0254);
  return `${Math.floor(i / 12)}′${i % 12 ? i % 12 + "″" : ""}`;
};

const RANKS = [
  [0, "Bunker", "He can eat anything. She sleeps like a baby."],
  [20, "Safe house", "She is out before he finishes laughing."],
  [35, "Fair fight", "If she hears it, she is gone. He knows that."],
  [50, "Soft target", "One wall, one long walk and one very happy man."],
  [65, "Sitting duck", "Somebody chose this spot for the bed. Ask him why."],
  [80, "Hostage", "This is not a bedroom. This is a plan."],
];
export const rankOf = (score) => RANKS.findLast((r) => score >= r[0]);

function quip({ file, plan, verdict: v }) {
  const air = v.best.walk, atWall = v.ways.find((w) => w.way === "roll").why;
  if (v.shut >= 4) return "The bed is wedged between the walls. The only way out is forgiveness.";
  if (!plan.exits.length) return "No windows and no doors. How did you two get in?";
  if (!air) return "The bed blocks the only door. That is premeditated.";
  if (plan.exits.some((e) => doorBlocked(plan, e))) return "The bed blocks a door. Whose idea was that?";
  if (file.fart_ml === 300) return "300 ml in one go. See a doctor, then come back.";
  if (atWall) return "She sleeps at the wall. Now you know why he insisted.";
  if (!file.windows.length) return "No window. Fresh air is a rumor in this room.";
  if (file.fart_ml === 33) return "33 ml. That is not an attack, that is a draft.";
  if (air.metres < 0.6) return "Fresh air is one step away. Somebody planned ahead.";
  if (air.metres > 4) return `${air.metres.toFixed(1)} m to fresh air. Pack snacks.`;
  if (file.windows.length === 4) return "Four windows. She has been here before.";
  return `And a silent one still gets her on ${100 - Math.round(v.best.silent * 100)}% of nights.`;
}

const PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z" fill="currentColor"/></svg>';
const SHUT =
  '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
function row(w, best, on, run) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = ["way", w.why && "shut", best && "best", on && "on"].filter(Boolean).join(" ");
  b.disabled = !!w.why;
  b.dataset.way = w.way;
  b.innerHTML = `<span class="n">${w.why ? SHUT : PLAY}</span><span class="m"><b>${
    ROUTES[w.way].name
  }</b><small></small></span><span class="p">${w.why ? "" : pct(w.loud)}</span><span class="p s">${
    w.why ? "" : pct(w.silent)
  }</span>`;
  b.querySelector("small").textContent = w.why
    ? `blocked, ${w.why}`
    : w.walk
    ? `then ${w.walk.metres.toFixed(1)} m to the ${w.walk.exit.kind}`
    : w.spot
    ? "then nowhere to run"
    : "still in bed";
  b.onclick = () => run(w.way);
  return b;
}

export function fillPanel(s) {
  const { file, verdict: v, shown, loud, pathWay, run } = s, rank = rankOf(v.score), { best, parts } = v;
  $("nWin").textContent = file.windows.length;
  $("nDoor").textContent = file.doors.length;
  $("winLess").disabled = !file.windows.length;
  $("doorLess").disabled = !file.doors.length;
  $("winMore").disabled = file.windows.length >= 4;
  $("doorMore").disabled = file.doors.length >= 2;
  for (const [id, m] of [["wide", file.room.width_m], ["long", file.room.length_m]]) {
    $(id).value = m;
    $(id).style.setProperty("--p", (m - 2.4) / 4.6 * 100 + "%");
    $(id + "V").textContent = `${m.toFixed(1)} m · ${feet(m)}`;
  }
  for (const b of all("[data-bed]")) b.setAttribute("aria-pressed", Number(b.dataset.bed) === file.bed.width_m);
  for (const b of all("[data-fart]")) b.setAttribute("aria-pressed", b.dataset.fart === String(file.fart_ml));
  for (const b of all("[data-loud]")) b.setAttribute("aria-pressed", (b.dataset.loud === "1") === loud);
  $("stage").classList.toggle("shown", shown);
  $("rank").textContent = rank[1];
  $("line").textContent = rank[2];
  $("quip").textContent = quip(s);
  $("vLoud").textContent = pct(best.loud);
  $("vSilent").textContent = pct(best.silent);
  $("rows").replaceChildren(...v.ways.map((w) => row(w, w === best, w.way === pathWay, run)));
  for (const [id, val, max] of [["pB", parts.blanket, 40], ["pT", parts.trapped, 35], ["pA", parts.air, 25]]) {
    $(id).textContent = Math.round(val);
    $(id + "bar").style.transform = `scaleX(${val / max})`;
  }
  $("tB").textContent = `The best way out of this bed is clean on ${pct(best.loud)} of loud nights and ${
    pct(best.silent)
  } of silent ones.`;
  $("tT").textContent = v.shut
    ? `${v.shut} of the 4 ways off the bed ${v.shut === 1 ? "is" : "are"} shut by a wall.`
    : "All 4 ways off the bed are open.";
  $("tA").textContent = best.walk
    ? `${best.walk.metres.toFixed(1)} m from the bed to the nearest ${best.walk.exit.kind} she can get to.`
    : "There is no window or door she can get to.";
  $("total").textContent = v.score;
}

const tone = (s) => s < 35 ? "#6fe0c8" : s < 65 ? "#ffc46b" : "#ff6f9c";
let was = -1;
export function setScore(s) {
  if (s === was) return;
  was = s;
  $("score").textContent = Math.round(s);
  $("arc").style.strokeDashoffset = 251.3 * (1 - s / 100);
  $("stage").style.setProperty("--tone", tone(Math.round(s)));
}
export function showTab(name) {
  for (const b of all("[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === name);
  $("tabRoom").hidden = name !== "room";
  $("tabWays").hidden = name !== "ways";
}

export function promptText(file) {
  const turn = ((Math.round(file.bed.turn_deg) % 360) + 360) % 360,
    line = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,/g, ", ").replace(/^\{/, "{ ").replace(/\}$/, " }");
  const list = (l) => l.length ? `[\n    ${l.map(line).join(",\n    ")}\n  ]` : "[]";
  return `Simulate a "Dutch oven" in my bedroom. He farts, pulls the blanket over her head and laughs. Find out how she gets away without one breath of it.

MY BEDROOM, save it as my-room.json
{
  "room": ${line(file.room)},
  "bed": ${line({ ...file.bed, turn_deg: turn })},
  "she_sleeps": "${file.she_sleeps}",
  "windows": ${list(file.windows)},
  "doors": ${list(file.doors)},
  "fart_ml": ${JSON.stringify(file.fart_ml)}
}

WHAT TO DO
1. Get the repo https://github.com/HoodieFade/dutch-oven and read README.md, try.ts and src/.
2. Run it with   deno run --allow-read --allow-write try.ts my-room.json   and open my-room.svg. If Deno is not installed, ask me before you install it.
3. Show me the map, how vulnerable the room is from 0 to 100, and the best way out for a loud one and for a silent one.
4. Find a better bedroom. Move the bed, turn it and swap sides, one change at a time, and run it again after each. Windows and doors stay where they are. Give me before and after, and only suggest a change if the number got better.
5. Then test one thing the site cannot, a dog in the way, a thicker blanket or a window that is already open. Build it in a new file, leave src/ as it is and say which numbers you had to guess.
6. Explain it in simple words, like to a friend. Work only inside this folder.`;
}

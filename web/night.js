// The line under the picture. What happens now, and how strong it is at her nose.
import { cl } from "./scene.js";

const DOES = {
  roll: "She rolls off the bed",
  climb: "She goes over him",
  jump: "She takes the blanket with her",
  crawl: "She crawls right past the source",
  toss: "The blanket goes back to him",
};
export function caption(n) {
  const { t, go } = n;
  if (t < 0) return "Lights out";
  if (n.loud && t < Math.min(0.75, go + 0.15)) return "He lets it rip";
  if (t < go) {
    if (t < 1.3) return "He lets one go. Not a sound";
    if (go === Infinity) return t < 5 ? "She has no idea" : "It never got to her nose, so he checks";
    return t < n.reaches ? "It is on the way to her" : "She breathes it in";
  }
  if (n.way === "hold") {
    return t < go + 3.2
      ? `She holds her breath, ${Math.round(cl((t - go) / 3.2) * n.her.hold)} s`
      : n.bad
      ? "She ran out of air"
      : "She outlasted it";
  }
  if (t < n.up) return DOES[n.way];
  if (t < n.there) return n.legs.length ? "She runs" : "And now what";
  if (!n.exit) return "Nowhere to run";
  if (n.bad) return "Fresh air, one breath too late";
  return n.exit.kind === "window" ? "Fresh air" : "She is out of here";
}

export function drawPlot(el, n) { // white is the smell at her nose, the stripes are her breaths in
  const d = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight, c = el.getContext("2d");
  if (!w) return;
  if (el.width !== Math.round(w * d)) {
    el.width = Math.round(w * d);
    el.height = Math.round(h * d);
  }
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, h);
  const end = cl(n.end, 4, 14), now = Math.min(n.t, end), X = (t) => t / end * w;
  const Y = (ppm) => h - 8 - cl((Math.log10(Math.max(ppm * 1000, 0.1)) + 1) / 5.2) * (h - 16);
  for (let b = -1; b < 8; b++) {
    const a = (b + n.her.phase) * n.her.cycle, z = Math.min(now, a + 0.4 * n.her.cycle), from = Math.max(0, a);
    if (z <= from || (n.way === "hold" && a > n.go)) continue;
    let bad = false;
    for (let t = from; t < z; t += 0.05) bad ||= n.nose(t) > 0.008;
    c.fillStyle = bad ? "rgba(255,90,140,.5)" : "rgba(111,224,200,.28)";
    c.fillRect(X(from), 0, X(z) - X(from), h);
  }
  c.setLineDash([3, 5]);
  c.lineWidth = 1.4;
  c.strokeStyle = "#ffc46b";
  c.beginPath();
  c.moveTo(0, Y(0.008));
  c.lineTo(w, Y(0.008));
  c.stroke();
  c.setLineDash([]);
  if (now <= 0) return;
  c.lineWidth = 2;
  c.strokeStyle = c.fillStyle = "#fff";
  c.beginPath();
  for (let t = 0; t <= now; t += 0.04) c[t ? "lineTo" : "moveTo"](X(t), Y(n.nose(t)));
  c.stroke();
  c.beginPath();
  c.arc(X(now), Y(n.nose(now)), 3.6, 0, 7);
  c.fill();
}

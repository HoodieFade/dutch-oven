// The whole room fits into the link, so people can send each other their bedrooms.
export const START = {
  room: { width_m: 3.6, length_m: 4.2 },
  bed: { width_m: 1.6, center_m: [1.8, 1.15], turn_deg: 0 },
  she_sleeps: "right",
  windows: [{ wall: "right", center_m: 2.4 }],
  doors: [{ wall: "bottom", center_m: 0.8 }],
  fart_ml: "usual",
};
const places = (list) => list.map((o) => o.wall + o.center_m).join();
export const pack = (s) =>
  [
    `room=${s.room.width_m}x${s.room.length_m}`,
    `bed=${s.bed.width_m},${s.bed.center_m.join()},${((s.bed.turn_deg % 360) + 360) % 360}`,
    `she=${s.she_sleeps}`,
    `win=${places(s.windows)}`,
    `door=${places(s.doors)}`,
    `fart=${s.fart_ml}`,
  ].join("&");

export function unpack(text) {
  try {
    const q = new URLSearchParams(text);
    if (!q.get("room")) return null;
    const num = (v, a, b) => {
      const n = Number(v);
      if (!(n >= a && n <= b)) throw new Error("not a room");
      return n;
    };
    const [w, l] = q.get("room").split("x").map((v) => num(v, 2.4, 7)), bed = q.get("bed").split(",").map(Number);
    const list = (name, max) =>
      (q.get(name) || "").split(",").filter(Boolean).slice(0, max).map((t) => {
        const [, wall, c] = t.match(/^(top|right|bottom|left)([\d.]+)$/);
        return { wall, center_m: num(c, 0, wall === "top" || wall === "bottom" ? w : l) };
      });
    return {
      room: { width_m: w, length_m: l },
      bed: {
        width_m: [1.4, 1.6, 1.8, 2].includes(bed[0]) ? bed[0] : 1.6,
        center_m: [num(bed[1], 0, 7), num(bed[2], 0, 7)],
        turn_deg: num(bed[3], -3600, 3600),
      },
      she_sleeps: q.get("she") === "left" ? "left" : "right",
      windows: list("win", 4),
      doors: list("door", 2),
      fart_ml: ["33", "180", "300"].includes(q.get("fart")) ? Number(q.get("fart")) : "usual",
    };
  } catch {
    return null;
  }
}

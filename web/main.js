// The game. Build the bedroom, run one night in 3D, then see 10,000 of them.
import * as THREE from "three";
import { BED_LENGTH, inBed, inRoom, INWARD, makePlan } from "../src/room.ts";
import { judge } from "../src/score.ts";
import { oneNight } from "../src/live.ts";
import NIGHTS from "../data/4-rooms.json" with { type: "json" };
import { act, idle, schedule } from "./acts.js";
import { people } from "./people.js";
import { pack, START, unpack } from "./link.js";
import { caption, drawPlot } from "./night.js";
import { fillPanel, num, promptText, rankOf, setScore, showTab } from "./panel.js";
import * as G from "./scene.js";

const $ = (id) => document.getElementById(id), { cl, mix, sm } = G, PI = Math.PI;
const SOUND = { 33: ["a", 1.35], usual: ["b", 1], 180: ["c", 1], 300: ["c", 0.72] };
const PUFF = { 33: 0.6, usual: 1, 180: 1.35, 300: 1.8 };
const copyOf = (o) => JSON.parse(JSON.stringify(o)), r2 = (v) => Math.round(v * 100) / 100;
const query = new URLSearchParams(location.search), phone = () => innerWidth < 900;

let file = unpack(location.hash.slice(1)) || copyOf(START), plan, verdict;
let shown = false,
  sound = !query.has("mute"),
  loud = true,
  night = null,
  counting = null,
  pathWay = null,
  hot = null,
  builtW = 0;
const cur = { x: file.bed.center_m[0], y: file.bed.center_m[1], turn: file.bed.turn_deg }; // what you see, it follows the file

// ---------- keeping the bed, the windows and the doors inside the room
function settle(center, turn, snap = true) { // pushes the bed back inside and sticks it to a wall nearby
  const w = file.room.width_m,
    l = file.room.length_m,
    a = turn * PI / 180,
    hw = file.bed.width_m / 2,
    hl = BED_LENGTH / 2;
  const ex = Math.abs(Math.cos(a)) * hw + Math.abs(Math.sin(a)) * hl,
    ey = Math.abs(Math.sin(a)) * hw + Math.abs(Math.cos(a)) * hl;
  if (ex * 2 > w + 0.01 || ey * 2 > l + 0.01) return null;
  const stick = (v, e, L) => {
    v = cl(v, e, Math.max(e, L - e));
    if (snap && v - e < 0.14) return e;
    if (snap && L - e - v < 0.14) return L - e;
    return v;
  };
  return [r2(stick(center[0], ex, w)), r2(stick(center[1], ey, l))];
}
function fixBed() {
  const b = file.bed;
  for (const turn of [b.turn_deg, Math.round(b.turn_deg / 90) * 90, 0, 90]) {
    const c = settle(b.center_m, turn, false);
    if (c) {
      b.center_m = c;
      b.turn_deg = turn;
      return;
    }
  }
}
const flatWall = (w) => w === "top" || w === "bottom";
const lengthOf = (wall) => flatWall(wall) ? file.room.width_m : file.room.length_m;
const halfOf = (o) => (file.windows.includes(o) ? G.WIN : G.DOOR).wide / 2;
function freeAt(o, wall, c, half = halfOf(o)) { // the nearest free place on this wall, or null
  const L = lengthOf(wall),
    a = half + 0.06,
    others = [...file.windows, ...file.doors].filter((q) => q !== o && q.wall === wall);
  for (let d = 0; d < L; d += 0.05) {
    for (const v of [c + d, c - d]) {
      if (
        v >= a - 0.051 && v <= L - a + 0.051 && others.every((q) => Math.abs(q.center_m - v) >= half + halfOf(q) + 0.08)
      ) return r2(cl(v, a, L - a));
    }
  }
  return null;
}
function fixOpenings() {
  for (const list of [file.windows, file.doors]) {
    for (const o of [...list]) {
      const c = freeAt(o, o.wall, o.center_m);
      if (c === null) list.splice(list.indexOf(o), 1);
      else o.center_m = c;
    }
  }
}
function addOpening(list, half) {
  const all = [...file.windows, ...file.doors], count = (w) => all.filter((o) => o.wall === w).length;
  for (const wall of ["right", "left", "top", "bottom"].sort((a, b) => count(a) - count(b))) {
    const c = freeAt(null, wall, lengthOf(wall) / 2, half);
    if (c !== null) return list.push({ wall, center_m: c });
  }
  toast("No wall left for that", false);
}

// ---------- something changed
const nightsNow = () => NIGHTS[`${file.bed.width_m}|${file.fart_ml}`].ways;
function update(jump = false) {
  if (night) stopNight();
  plan = makePlan(file);
  verdict = judge(plan, nightsNow());
  if (builtW !== file.bed.width_m) {
    builtW = file.bed.width_m;
    G.dim.w = builtW / 2;
    G.dim.half = plan.half;
    G.buildBed();
  }
  G.dim.mirror = plan.side;
  G.buildRoom(plan, hot);
  if (jump) showNow();
  drawPath();
  panel();
  saveLink();
}
function saveLink() { // the address keeps the room, but never in the middle of a drag
  clearTimeout(saveLink.t);
  saveLink.t = setTimeout(() => {
    if (drag || turning) return saveLink();
    history.replaceState(null, "", pack(file) === pack(START) ? location.pathname + location.search : "#" + pack(file));
  }, 300);
}
const showNow = () => [cur.x, cur.y, cur.turn] = [...plan.bed.center, plan.bed.turn];
function panel() {
  fillPanel({ file, plan, verdict, shown, loud, pathWay, run });
  $("ptext").textContent = promptText(file);
}

// ---------- the green line on the floor
const ribbon = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { T: { value: 0 }, a: { value: 1 } },
    vertexShader:
      "attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v;uniform float T,a;void main(){float d=fract(v.x*3.2-T*1.6);float k=smoothstep(0.,.12,d)*smoothstep(.72,.6,d);float e=smoothstep(1.,.55,abs(v.y));gl_FragColor=vec4(mix(vec3(.25,.95,.55),vec3(.8,1.,.88),k),a*e*(.22+.78*k));}",
  }),
);
ribbon.frustumCulled = false;
const spot = new THREE.Mesh(
  new THREE.RingGeometry(0.11, 0.16, 40),
  new THREE.MeshBasicMaterial({ color: "#7dffa8", transparent: true, opacity: 0.95, depthWrite: false }),
);
spot.rotation.x = -PI / 2;
G.room.add(ribbon, spot);
const tagAt = new THREE.Vector3();
const shownRow = () => verdict.ways.find((w) => w.way === pathWay && !w.why) || verdict.best;
function drawPath() {
  const row = shownRow(), P = row.walk ? [...row.walk.path, row.walk.exit.at] : [];
  ribbon.visible = P.length > 1 && shown;
  spot.visible = !!row.spot && shown;
  if (row.spot) spot.position.set(row.spot[0], 0.018, row.spot[1]);
  $("tag").hidden = !ribbon.visible;
  if (!ribbon.visible) return;
  tagAt.set(row.walk.exit.at[0], row.walk.exit.kind === "window" ? 2.12 : 2.2, row.walk.exit.at[1]);
  $("tag").textContent = `${row.walk.metres.toFixed(1)} m to the ${row.walk.exit.kind}`;
  const pos = [], q = [], idx = [];
  let s = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, n = pos.length / 3;
    const nx = -(b[1] - a[1]) / l * 0.055, ny = (b[0] - a[0]) / l * 0.055;
    for (const [c, d] of [[a, s], [b, s + l]]) {
      for (const e of [1, -1]) {
        pos.push(c[0] + nx * e, 0.02, c[1] + ny * e);
        q.push(d, e);
      }
    }
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    s += l;
  }
  ribbon.geometry.dispose();
  ribbon.geometry = new THREE.BufferGeometry().setIndex(idx);
  ribbon.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  ribbon.geometry.setAttribute("q", new THREE.Float32BufferAttribute(q, 2));
}

// ---------- one night
const audio = {};
function playSound([name, rate]) {
  if (!sound) return;
  const a = audio[name] ||= new Audio(`fart-${name}.mp3`);
  a.preservesPitch = a.webkitPreservesPitch = false;
  a.playbackRate = rate;
  a.currentTime = 0;
  a.play().catch(() => {});
}
const toScene = (q) => { // from the room to the bed, with her always on the right
  const [x, z] = inBed(plan, q);
  return [x * plan.side, z + G.SHIFT];
};
function run(way) {
  if (!ready) return;
  stopNight();
  const row = verdict.ways.find((w) => w.way === way && !w.why) || verdict.best;
  const wall = !!verdict.ways.find((w) => w.way === "roll").why,
    ml = file.fart_ml === "usual" ? undefined : file.fart_ml;
  const seed = Number(query.get("seed")) || 1 + Math.floor(Math.random() * 1e9);
  let one = oneNight(plan, row.way, loud, seed, wall, ml); // when you pick a way, it is a night she needs it
  for (let i = 1; way && one.go >= 13 && i < 5; i++) one = oneNight(plan, row.way, loud, seed + i, wall, ml);
  const n = {
    ...one,
    way: row.way,
    loud,
    size: PUFF[file.fart_ml],
    spot: row.spot && toScene(row.spot),
    path: row.walk?.path.map(toScene),
    yaw0: PI / 2,
    t: -1.1,
    first: !shown,
    count: !way || !shown,
  };
  if (row.walk) {
    const { exit } = row.walk,
      i = INWARD[exit.wall],
      a = toScene(exit.at),
      b = toScene([exit.at[0] + i[0], exit.at[1] + i[1]]);
    n.exit = {
      i: plan.exits.findIndex((e) => e.name === exit.name),
      kind: exit.kind,
      at: a,
      n: [b[0] - a[0], b[1] - a[1]],
    };
    if (n.path.length > 1) n.yaw0 = Math.atan2(n.path[1][0] - n.path[0][0], n.path[1][1] - n.path[0][1]);
  }
  night = schedule(n);
  G.setAir(one.air);
  pathWay = row.way;
  const foot = -plan.bed.turn * PI / 180, off = Math.atan2(Math.sin(view.az - foot), Math.cos(view.az - foot));
  orbit = cl(off, -0.85, 0.85) - off; // never film it from behind the headboard
  showNow();
  for (const b of document.querySelectorAll(".way")) b.classList.toggle("on", b.dataset.way === row.way);
  drawPath();
  stage.classList.add("night");
  $("hud").hidden = false;
  $("goText").textContent = "Skip";
  noHint();
  if (phone()) stage.scrollIntoView({ behavior: "smooth", block: "start" });
}
function calmDown() {
  stage.classList.remove("night");
  $("goText").textContent = shown ? "Again" : "Let it rip";
  if (phone()) $("hud").hidden = true;
}
function stopNight() {
  if (!night) return;
  night = counting = null;
  G.setAir(null);
  plan.exits.forEach((_, i) => G.swing(i, 0));
  $("hud").hidden = true;
  calmDown();
}
function reveal() {
  const first = !shown;
  counting = null;
  shown = true;
  calmDown();
  panel();
  drawPath();
  showTab("ways");
  if (first && phone()) $("verdict").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- camera
const view = { az: Number(query.get("az") ?? 0.62), el: Number(query.get("el") ?? 0.66), zoom: 1 };
const camS = { x: 1.8, y: 0.5, z: 2.1, d: 12, dx: 0, dy: 0 }, stage = $("stage"), box = $("view3d");
let orbit = 0, W = 0, H = 0, ready = false, drag = null, turning = null, seen = true, touched = false, overBed = false;
const free = () => { // the part of the picture that nothing covers
  if (phone()) return [W / 2, W * 0.98];
  const l = $("left").getBoundingClientRect(), r = $("panel").getBoundingClientRect(), b = box.getBoundingClientRect();
  return [(l.right + r.left) / 2 - b.left, r.left - l.right];
};
function size() {
  const w = box.clientWidth, h = box.clientHeight;
  if (w === W && h === H) return;
  W = w;
  H = h;
  if (!W) return;
  G.cam.aspect = W / H;
  G.resize(W, H, Math.min(devicePixelRatio || 1, phone() ? 1.6 : 1.75) * sharp);
}
const look = new THREE.Vector3(), local = new THREE.Vector3(), world = new THREE.Vector3();
function camera(dt) {
  const o = orbit * Math.min(1, dt * 3.5);
  orbit -= o;
  view.az += o;
  const [fx, fw] = free(),
    { width: w, length: l } = plan,
    tan = Math.tan(G.cam.fov * PI / 360),
    r = Math.hypot(w, l) / 2 + 0.25;
  const to = {
    x: w / 2,
    y: 0.45,
    z: l / 2,
    dx: W / 2 - fx,
    dy: night && !$("hud").hidden ? H * (phone() ? 0.13 : 0.035) : 0,
  };
  to.d = Math.max(r / (tan * fw / H), (r * Math.sin(view.el) + 1.25 * Math.cos(view.el) + 0.35) / tan) * 1.05;
  if (night && !night.over) { // closer to the bed, then after her
    const k = sm((night.t + 1.1) / 0.8) * (1 - 0.75 * sm(night.t - night.up + 0.5)), c = plan.bed.center;
    to.x = mix(to.x, c[0], k);
    to.z = mix(to.z, c[1], k);
    to.y = mix(to.y, 0.7, k);
    to.d = mix(to.d, Math.max(1.75 / (tan * fw / H), 1.5 / tan), k);
  }
  to.d *= view.zoom;
  const k = camS.ok ? Math.min(1, dt * (drag ? 12 : 4.5)) : 1, ce = Math.cos(view.el);
  camS.ok = true;
  for (const n in to) camS[n] += (to[n] - camS[n]) * k;
  G.cam.position.set(
    camS.x + Math.sin(view.az) * ce * camS.d,
    camS.y + Math.sin(view.el) * camS.d,
    camS.z + Math.cos(view.az) * ce * camS.d,
  );
  G.cam.setViewOffset(W, H, camS.dx, camS.dy, W, H);
  G.room.updateMatrixWorld(true);
  G.cam.lookAt(G.room.localToWorld(look.set(camS.x, camS.y, camS.z)));
  G.cam.updateMatrixWorld(true);
}
function placeRoom() {
  const P = { bed: { center: [cur.x, cur.y], turn: cur.turn } },
    q = inBed(P, [0, 0]),
    path = shown && verdict.best.walk?.path;
  G.room.rotation.y = cur.turn * PI / 180;
  G.room.position.set(q[0], 0, q[1] + G.SHIFT);
  for (const s of G.stands) { // nightstands only where they fit and nobody trips over them
    const x = s.position.x,
      z = -0.91,
      far = (p, d) => {
        const [u, v] = inBed(P, p);
        return Math.hypot(u - x, v - z) > d;
      };
    s.visible = [[-0.19, -0.18], [0.19, -0.18], [0.19, 0.18], [-0.19, 0.18]].every(([a, b]) => {
      const [u, v] = inRoom(P, [x + a, z + b]);
      return u > 0.01 && v > 0.01 && u < plan.width - 0.01 && v < plan.length - 0.01;
    }) && plan.exits.every((e) =>
      e.kind === "window" || far([e.at[0] + INWARD[e.wall][0] * 0.35, e.at[1] + INWARD[e.wall][1] * 0.35], 0.65)
    ) &&
      (!path || path.every((a, i) =>
        !i || [0, 0.2, 0.4, 0.6, 0.8, 1].every((k) =>
          far([mix(a[0], path[i - 1][0], k), mix(a[1], path[i - 1][1], k)], 0.4)
        )
      ));
  }
}

// ---------- what is under the pointer
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
const brick = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
brick.matrixAutoUpdate = false;
function aim(e) {
  const b = box.getBoundingClientRect();
  ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
  ray.setFromCamera(ndc, G.cam);
}
function onPlane(e, y) { // where the pointer is at this height, in metres of the room
  aim(e);
  plane.normal.set(0, 1, 0);
  plane.constant = -y;
  if (!ray.ray.intersectPlane(plane, hit)) return null;
  G.room.worldToLocal(local.copy(hit));
  return [local.x, local.z];
}
const boxHit = (parent, at, s) => {
  brick.matrixWorld.compose(new THREE.Vector3(...at), new THREE.Quaternion(), new THREE.Vector3(...s));
  if (parent) brick.matrixWorld.premultiply(parent.matrixWorld);
  return ray.intersectObject(brick, false)[0]?.distance ?? Infinity;
};
function under(e) {
  aim(e);
  let best = { kind: "bed", d: boxHit(null, [0, 0.5, G.SHIFT], [file.bed.width_m, 0.95, BED_LENGTH]) };
  for (const o of G.openings) {
    const win = o.kind === "window",
      d = boxHit(o.obj, [0, win ? 0 : 1.02, 0], win ? [1.2, 1.3, 0.35] : [1.0, 2.1, 0.35]);
    if (d < best.d) best = { kind: "opening", i: o.i, d };
  }
  return best.d === Infinity ? { kind: "room" } : best;
}
const openingAt = (i) => i < file.windows.length ? file.windows[i] : file.doors[i - file.windows.length];
function noHint() {
  touched = true;
  $("hint").classList.add("off");
}

// ---------- dragging
box.addEventListener("touchstart", (e) => { // a finger on the furniture must not scroll the page
  if (ready && e.touches.length === 1 && (drag ?? under(e.touches[0])).kind !== "room") e.preventDefault();
}, { passive: false });
box.addEventListener("pointerdown", (e) => {
  if (!ready || e.button) return;
  drag = { ...under(e), id: e.pointerId, x: e.clientX, y: e.clientY, az: view.az, el: view.el, moved: false };
  if (drag.kind === "bed") {
    const p = onPlane(e, 0.6);
    drag.off = [cur.x - p[0], cur.y - p[1]];
  } else if (drag.kind === "opening") {
    hot = drag.i;
    G.buildRoom(plan, hot);
  }
  box.setPointerCapture(e.pointerId);
  box.classList.add("grabbing");
});
box.addEventListener("pointermove", (e) => {
  if (!ready) return;
  if (!drag) {
    if (e.pointerType === "touch") return;
    const h = under(e), i = h.kind === "opening" ? h.i : null;
    overBed = h.kind === "bed";
    box.style.cursor = h.kind === "room" ? "" : "grab";
    if (i !== hot && !night) {
      hot = i;
      G.buildRoom(plan, hot);
    }
    return;
  }
  if (e.pointerId !== drag.id || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4)) return;
  drag.moved = true;
  if (drag.kind === "room") {
    orbit = 0;
    view.az = drag.az - (e.clientX - drag.x) * 0.0075;
    view.el = cl(drag.el + (e.clientY - drag.y) * 0.005, 0.32, 1.45);
    return;
  }
  noHint();
  if (drag.kind === "bed") {
    const p = onPlane(e, 0.6), c = p && settle([p[0] + drag.off[0], p[1] + drag.off[1]], file.bed.turn_deg);
    if (c && c.join() !== file.bed.center_m.join()) {
      file.bed.center_m = c;
      update(true);
    }
    return;
  }
  const o = openingAt(drag.i), p = onPlane(e, file.windows.includes(o) ? 1.4 : 1.0);
  if (!p) return;
  const away = {
    top: Math.abs(p[1]),
    bottom: Math.abs(file.room.length_m - p[1]),
    left: Math.abs(p[0]),
    right: Math.abs(file.room.width_m - p[0]),
  };
  away[o.wall] -= 0.25; // it lets go of its wall only when you mean it
  const wall = Object.keys(away).sort((a, b) => away[a] - away[b])[0],
    c = freeAt(o, wall, cl(flatWall(wall) ? p[0] : p[1], 0, lengthOf(wall)));
  if (c === null || (wall === o.wall && c === o.center_m)) return;
  o.wall = wall;
  o.center_m = c;
  update();
});
const drop = () => {
  if (drag?.kind === "opening" && !night) {
    hot = null;
    G.buildRoom(plan, null);
  }
  drag = null;
  box.classList.remove("grabbing");
};
box.addEventListener("pointerup", drop);
box.addEventListener("pointercancel", drop);
box.addEventListener("wheel", (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  view.zoom = cl(view.zoom * Math.exp(e.deltaY * 0.004), 0.55, 1.5);
}, { passive: false });

// turning the bed, drag the round button or just press it
const spin = $("spin");
function turnBy(d) {
  const turn = Math.round((file.bed.turn_deg + d) / 90) * 90, c = settle(file.bed.center_m, turn);
  if (!c) return toast("The bed does not fit that way", false);
  file.bed.turn_deg = turn;
  file.bed.center_m = c;
  noHint();
  update();
}
spin.addEventListener("pointerdown", (e) => {
  e.stopPropagation(); // the room behind it must not take this press
  turning = { x: e.clientX, y: e.clientY, moved: false };
  spin.setPointerCapture(e.pointerId);
});
spin.addEventListener("pointermove", (e) => {
  if (!turning || (!turning.moved && Math.hypot(e.clientX - turning.x, e.clientY - turning.y) < 5)) return;
  turning.moved = true;
  const p = onPlane(e, 0.05);
  if (!p) return;
  let a = Math.atan2(-(p[0] - cur.x), p[1] - cur.y) * 180 / PI;
  const q = Math.round(a / 90) * 90;
  a = Math.abs(a - q) < 9 ? q : Math.round(a / 5) * 5;
  const c = settle(file.bed.center_m, a);
  if (!c || a === file.bed.turn_deg) return;
  file.bed.turn_deg = a;
  file.bed.center_m = c;
  noHint();
  update(true);
});
spin.addEventListener("pointerup", () => {
  if (turning && !turning.moved) turnBy(90);
  turning = null;
});
spin.addEventListener("pointercancel", () => turning = null);
spin.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  turnBy(90);
});

// ---------- the loop
let last = performance.now(), clock = 0, sharp = 1, slow = 16, frames = 0;
function keepUp(ms) { // a slow graphics card gets a softer picture instead of a jerky one
  if (ms > 200) return;
  slow += (ms - slow) * 0.05;
  if (++frames < 50 || slow < 27 || sharp < 0.6) return;
  sharp *= 0.82;
  frames = H = 0;
}
function pin(el, [x, y]) {
  el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  keepUp(now - last);
  last = now;
  if (seen && !document.hidden && !query.has("hold")) step(dt);
}
function playNight(dt) {
  const n = night, boring = n.t > 1.6 && n.t < Math.min(n.go, n.bad ? n.reaches : 99, 5) - 0.4; // nothing happens, so faster
  const before = n.t;
  n.t += dt * (boring ? 2.2 : 1);
  if (before < 0 && n.t >= 0 && n.loud) playSound(SOUND[file.fart_ml]);
  if (!n.over && n.t >= n.end) {
    n.over = true;
    if (n.count) counting = { t: 0, s: 0 }; // and now the other 9,999
    else calmDown();
  }
  act(n.t, n);
  $("cap").textContent = caption(n);
  $("clock").textContent = Math.max(0, Math.min(n.t, n.end)).toFixed(2) + " s";
  const ppb = n.t > 0 ? n.nose(Math.min(n.t, 14)) * 1000 : 0;
  $("ppb").textContent = ppb < 0.1 ? "0" : ppb < 10 ? ppb.toFixed(1) : num(ppb);
  $("ppbBox").classList.toggle("bad", ppb > 8);
  drawPlot($("plot"), n);
  if (counting) {
    counting.t += dt;
    const k = sm(counting.t / 1.7);
    counting.s = verdict.score * k;
    $("nightNo").textContent = num(1 + 9999 * k);
    if (k >= 1) reveal();
  } else $("nightNo").textContent = n.over && n.count ? "10,000" : "1";
  return n.t > 0;
}
let scoreNow = 0;
function step(dt) {
  clock += dt;
  size();
  if (!W) return;
  let turn = plan.bed.turn - cur.turn;
  turn -= Math.round(turn / 360) * 360;
  const k = Math.min(1, dt * 11);
  cur.x += (plan.bed.center[0] - cur.x) * k;
  cur.y += (plan.bed.center[1] - cur.y) * k;
  cur.turn += turn * k;
  placeRoom();
  camera(dt);
  G.hideWalls(G.cam, plan, dt, night && night.t > night.go - 0.4 && night.t < night.there - 0.15);
  let gas = false;
  if (night) gas = playNight(dt);
  else idle(clock);
  const to = counting ? counting.s : shown ? verdict.score : 0;
  scoreNow = Math.abs(to - scoreNow) < 0.3 ? to : scoreNow + (to - scoreNow) * Math.min(1, dt * 8);
  setScore(scoreNow);
  const calm = !night || night.over;
  ribbon.material.uniforms.T.value = clock;
  ribbon.material.uniforms.a.value = spot.material.opacity = calm ? 1 : 0.35;
  const glow = !calm
    ? 0
    : overBed || drag?.kind === "bed" || turning
    ? 0.95
    : touched
    ? 0
    : 0.4 + 0.35 * Math.sin(clock * 3);
  G.ring.material.opacity += (glow - G.ring.material.opacity) * Math.min(1, dt * 10);
  G.render(clock, gas, [ribbon, spot]);
  spin.hidden = !calm;
  const a = G.toScreen(world.set(0, 0.05, 1.52));
  a[0] = cl(a[0], 30, W - 30);
  pin(spin, a);
  if ($("tag").hidden) return;
  const b = G.toScreen(G.room.localToWorld(world.copy(tagAt))), half = $("tag").offsetWidth / 2 + 8;
  b[1] -= 14;
  if (Math.abs(b[0] - a[0]) < half + 24 && Math.abs(b[1] - a[1]) < 44) b[1] = a[1] - 46;
  b[0] = cl(b[0], half, W - half);
  pin($("tag"), b);
}

// ---------- the best and the worst place for this bed
function search(worst) {
  const { width_m: w, length_m: l } = file.room, N = nightsNow(), was = verdict.score;
  let best = null;
  for (const side of [file.she_sleeps, file.she_sleeps === "left" ? "right" : "left"]) {
    for (const turn of [0, 90, 180, 270]) {
      const hw = (turn % 180 ? BED_LENGTH : file.bed.width_m) / 2,
        hl = (turn % 180 ? file.bed.width_m : BED_LENGTH) / 2;
      if (hw * 2 > w || hl * 2 > l) continue;
      for (let i = 0; i <= 6; i++) {
        for (let j = 0; j <= 6; j++) {
          const bed = {
            ...file.bed,
            center_m: [r2(mix(hw, w - hw, i / 6)), r2(mix(hl, l - hl, j / 6))],
            turn_deg: turn,
          };
          const v = judge(makePlan({ ...file, she_sleeps: side, bed }), N),
            s = v.parts.blanket + v.parts.trapped + v.parts.air;
          if (!best || (worst ? s > best.s + 1e-6 : s < best.s - 1e-6)) best = { s, side, bed, score: v.score };
        }
      }
    }
  }
  noHint();
  if (!best || (worst ? best.score <= was : best.score >= was)) {
    return toast(worst ? "It cannot get worse than this" : "This is already the best spot", false);
  }
  file.bed = best.bed;
  file.she_sleeps = best.side;
  pathWay = null;
  shown = true;
  update();
  calmDown();
  toast(`Vulnerability from ${was} to ${best.score}`, false);
}

// ---------- buttons
let toastT;
function toast(text, follow = true) {
  $("toastText").textContent = text;
  $("toast").classList.toggle("plain", !follow);
  $("toast").classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => $("toast").classList.remove("on"), follow ? 6500 : 2400);
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const a = document.createElement("textarea");
    a.value = text;
    document.body.append(a);
    a.select();
    document.execCommand("copy");
    a.remove();
  }
}
const change = (f) => () => {
  f();
  fixOpenings();
  fixBed();
  update();
};
const every = (what, f) =>
  document.querySelectorAll(`[data-${what}]`).forEach((b) => b.onclick = () => f(b.dataset[what]));
$("winMore").onclick = change(() => addOpening(file.windows, G.WIN.wide / 2));
$("winLess").onclick = change(() => file.windows.pop());
$("doorMore").onclick = change(() => addOpening(file.doors, G.DOOR.wide / 2));
$("doorLess").onclick = change(() => file.doors.pop());
for (const [id, k, i] of [["wide", "width_m", 0], ["long", "length_m", 1]]) {
  $(id).oninput = change(() => { // everything keeps its place in the room
    const v = Number($(id).value), s = v / file.room[k];
    file.room[k] = v;
    file.bed.center_m[i] = r2(file.bed.center_m[i] * s);
    for (const o of [...file.windows, ...file.doors]) if (flatWall(o.wall) === !i) o.center_m = r2(o.center_m * s);
  });
}
every("bed", (v) => change(() => file.bed.width_m = Number(v))());
every("fart", (v) => change(() => file.fart_ml = v === "usual" ? v : Number(v))());
every("tab", showTab);
every("loud", (v) => {
  loud = v === "1";
  panel();
});
$("swap").onclick = change(() => file.she_sleeps = file.she_sleeps === "right" ? "left" : "right");
$("turn").onclick = () => turnBy(90);
$("reset").onclick = () => {
  file = copyOf(START);
  Object.assign(view, { az: 0.62, el: 0.66, zoom: 1 });
  update();
};
$("safe").onclick = () => search(false);
$("trap").onclick = () => search(true);
$("go").onclick = () => {
  if (counting) counting.t = 9;
  else if (night && !night.over) night.t = Math.max(night.t, night.end);
  else run();
};
$("mute").onclick = () => {
  sound = !sound;
  $("mute").setAttribute("aria-pressed", sound);
  if (!sound) Object.values(audio).forEach((a) => a.pause());
};
$("mute").setAttribute("aria-pressed", sound);
const linkTo = () => location.origin + location.pathname + "#" + pack(file);
$("share").onclick = async () => {
  await copy(linkTo());
  toast("Link to your room copied");
};
$("post").onclick = () => {
  const text = `My bedroom scored ${verdict.score}/100 on the Dutch oven test.\n\nVerdict, ${
    rankOf(verdict.score)[1].toLowerCase()
  }.`;
  open(
    `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(linkTo())}`,
    "_blank",
    "noopener",
  );
};
$("copy").onclick = async () => {
  await copy($("ptext").textContent);
  toast("Prompt copied");
};
box.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") return turnBy(90);
  const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
  if (!d) return;
  e.preventDefault();
  const c = settle([file.bed.center_m[0] + d[0], file.bed.center_m[1] + d[1]], file.bed.turn_deg, false);
  if (!c) return;
  file.bed.center_m = c;
  noHint();
  update();
});
addEventListener("hashchange", () => {
  const f = unpack(location.hash.slice(1));
  if (!f || pack(f) === pack(file)) return;
  file = f;
  fixOpenings();
  fixBed();
  update(true);
});
new IntersectionObserver((e) => seen = e.at(-1).isIntersecting).observe(stage);

fixOpenings();
fixBed();
showTab("room");
people.then(() => {
  ready = true;
  update(true);
  stage.classList.add("ready");
  step(0.016);
  requestAnimationFrame(frame);
}).catch((e) => {
  console.error(e);
  $("load").textContent = "The 3D room did not load. Try another browser.";
});
if (query.has("test")) {
  globalThis.game = {
    step,
    run,
    under,
    view,
    toast,
    get night() {
      return night;
    },
    get verdict() {
      return verdict;
    },
    get file() {
      return file;
    },
  };
}

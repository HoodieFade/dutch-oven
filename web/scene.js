// The 3D bedroom. The bed stays in the middle of the world and the room turns around it,
// so the two people always lie the same way. She is always on +x, MIRROR flips that.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GRID } from "../src/air.ts";

const V3 = THREE.Vector3;
export const BED = 0.55, SHIFT = 0.05, WALL_H = 2.3;
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const sm = (k) => (k = cl(k), k * k * (3 - 2 * k));
const fr = (x) => x - Math.floor(x), hh = (i, s) => fr(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);
export const dim = { half: 0.36, w: 0.8, mirror: 1 }; // from the middle to each of them, half of the bed, her side

const small = matchMedia("(max-width:900px)").matches;
export const canvas = document.getElementById("room3d");
export const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
R.setClearColor(0, 0);
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.12;
R.autoClear = false;
export const S = new THREE.Scene();
S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.03).texture;
S.environmentIntensity = 0.42;

export const phys = (c, r = 0.6, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, ...o });
export const add = (geo, mat, p, par = S, o = {}) => {
  const m = new THREE.Mesh(geo, mat);
  if (p) m.position.set(...p);
  m.castShadow = o.cast !== false;
  m.receiveShadow = true;
  par.add(m);
  return m;
};
const rb = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const wipe = (g) => {
  for (const c of [...g.children]) {
    c.traverse((o) => o.geometry?.dispose());
    g.remove(c);
  }
};

// ---------- the room, floor and four walls
export const room = new THREE.Group();
S.add(room);
const sun = new THREE.DirectionalLight("#e2efff", 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
sun.shadow.radius = 7;
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.02;
const rim = new THREE.DirectionalLight("#7fb8ff", 1.6);
room.add(sun, sun.target, rim, rim.target);

const planks = (() => {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 512;
  for (let i = 0; i < 8; i++) {
    const cut = [0.3, 0.75, 0.12, 0.55, 0.9, 0.4, 0.68, 0.2][i] * 512;
    for (const [a, b] of [[0, cut], [cut, 512]]) {
      const v = 34 + 16 * hh(i, a + 1);
      x.fillStyle = `rgb(${v * 2.3},${v * 1.62},${v * 1.28})`;
      x.fillRect(a, i * 64, b - a, 64);
    }
    for (let k = 0; k < 26; k++) {
      x.fillStyle = `rgba(255,226,196,${0.015 + 0.035 * hh(k, i)})`;
      x.fillRect(hh(k, i + 9) * 512, i * 64 + hh(k, i + 4) * 62, 40 + 180 * hh(k, i + 2), 1.2);
    }
    x.fillStyle = "rgba(16,8,6,.8)";
    x.fillRect(0, i * 64, 512, 2);
    x.fillRect(cut, i * 64, 2, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
})();
const floor = add(
  new THREE.PlaneGeometry(1, 1),
  phys("#ffffff", 0.5, { map: planks, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  null,
  room,
  { cast: false },
);
floor.rotation.x = -Math.PI / 2;
const slab = add(new THREE.BoxGeometry(1, 1, 1), phys("#0a2136", 0.7), null, room, { cast: false });
const edgeGlow = new THREE.LineLoop(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: "#7fc4ff", transparent: true, opacity: 0.75 }),
);
room.add(edgeGlow);

const soft = (() => { // light from a window on the floor
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 64;
  c.height = 128;
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgba(150,205,255,.9)");
  g.addColorStop(1, "rgba(90,150,255,0)");
  x.fillStyle = g;
  x.filter = "blur(4px)";
  x.fillRect(7, 4, 23, 116);
  x.fillRect(34, 4, 23, 116);
  return new THREE.CanvasTexture(c);
})();
const M = {
  curb: phys("#1d527c", 0.6),
  spill: new THREE.MeshBasicMaterial({
    map: soft,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  step: phys("#173f60", 0.6),
};
export const WIN = { wide: 1.0, low: 0.85, high: 1.95 }, DOOR = { wide: 0.86, high: 2.02 };
const T = 0.1, fade = { transparent: true };
const paints = () => ({ // every wall has its own, so a window can go see-through when it hides her
  frame: phys("#b9dbfa", 0.42, fade),
  leaf: phys("#a06a44", 0.5, { clearcoat: 0.3, ...fade }),
  knob: phys("#ffd08a", 0.3, { metalness: 0.4, ...fade }),
  inlay: phys("#7d4f31", 0.55, fade),
  glass: phys("#9fd6ff", 0.08, {
    opacity: 0.3,
    emissive: "#3f8fe0",
    emissiveIntensity: 0.55,
    depthWrite: false,
    ...fade,
  }),
});
const walls = {}, SIDES = ["top", "right", "bottom", "left"];
for (const s of SIDES) {
  const g = new THREE.Group(), tall = new THREE.Group(), low = new THREE.Group(), holes = new THREE.Group();
  g.add(tall, low, holes);
  room.add(g);
  walls[s] = {
    g,
    tall,
    low,
    holes,
    show: 1,
    see: 1,
    m: paints(),
    mat: phys("#23496e", 0.88, { transparent: true }),
    cap: phys("#4f97cc", 0.6, { transparent: true }),
  };
}
export let openings = []; // what can be dragged, {kind, i, obj, leaf, mats}
const along = (s, p) => (s === "top" || s === "bottom" ? p.width : p.length);
const toLocal = (s, c, p) => (s === "top" || s === "right" ? c : along(s, p) - c);

export function buildRoom(p, hot) {
  const { width: w, length: l } = p;
  floor.scale.set(w, l, 1);
  floor.position.set(w / 2, 0, l / 2);
  floor.material.map.repeat.set(w / 2.4, l / 2.4);
  slab.scale.set(w + 2 * T, 0.14, l + 2 * T);
  slab.position.set(w / 2, -0.075, l / 2);
  edgeGlow.geometry.dispose();
  edgeGlow.geometry = new THREE.BufferGeometry().setFromPoints(
    [[-T, -T], [w + T, -T], [w + T, l + T], [-T, l + T]].map(([x, z]) => new V3(x, -0.004, z)),
  );
  const r = Math.hypot(w, l) / 2 + 1.2;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 16 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(w / 2, 0, l / 2);
  rim.target.position.set(w / 2, 0, l / 2);
  const place = { top: [0, 0, 0], right: [w, 0, -1], bottom: [w, l, 2], left: [0, l, 1] };
  openings = [];
  for (const s of SIDES) {
    const W = walls[s], L = along(s, p);
    W.g.position.set(place[s][0], 0, place[s][1]);
    W.g.rotation.y = place[s][2] * Math.PI / 2;
    for (const g of [W.tall, W.low, W.holes]) wipe(g);
    const box = (a, b, y0, y1, mat, par, z = -T / 2, d = T) =>
      b - a > 0.005 && y1 - y0 > 0.005 &&
      add(new THREE.BoxGeometry(b - a, y1 - y0, d), mat, [(a + b) / 2, (y0 + y1) / 2, z], par, { cast: false });
    const list = p.exits.map((e, i) => ({ ...e, i })).filter((e) => e.wall === s).map((e) => {
      const u = toLocal(s, s === "top" || s === "bottom" ? e.at[0] : e.at[1], p),
        win = e.kind === "window",
        h = (win ? WIN : DOOR).wide / 2;
      return { e, u, a: cl(u - h, 0, L), b: cl(u + h, 0, L), y0: win ? WIN.low : 0, y1: win ? WIN.high : DOOR.high };
    }).sort((x, y) => x.a - y.a);
    let at = -T;
    for (const o of list) {
      box(at, o.a, 0, WALL_H, W.mat, W.tall);
      box(o.a, o.b, 0, o.y0, W.mat, W.tall);
      box(o.a, o.b, o.y1, WALL_H, W.mat, W.tall);
      at = o.b;
    }
    box(at, L + T, 0, WALL_H, W.mat, W.tall);
    box(-T, L + T, WALL_H, WALL_H + 0.03, W.cap, W.tall);
    let q = -T;
    for (const o of list.filter((o) => !o.y0)) {
      box(q, o.a, 0, 0.1, M.curb, W.low, -T / 2, T + 0.016);
      q = o.b;
    }
    box(q, L + T, 0, 0.1, M.curb, W.low, -T / 2, T + 0.016);
    for (const o of list) (o.y0 ? makeWindow : makeDoor)(W, o, hot === o.e.i);
  }
}
function makeWindow(W, o, hot) {
  const g = new THREE.Group(), h = WIN.wide / 2, y = (WIN.high - WIN.low) / 2, f = hot ? W.m.frame.clone() : W.m.frame;
  if (hot) f.emissive.set("#5fb4ff"), f.emissiveIntensity = 0.9;
  g.position.set(o.u, (WIN.high + WIN.low) / 2, -T / 2);
  W.holes.add(g);
  for (const s of [-1, 1]) {
    add(rb(WIN.wide + 0.08, 0.07, T + 0.05, 0.02), f, [0, s * y, 0], g);
    add(rb(0.07, y * 2 + 0.07, T + 0.05, 0.02), f, [s * h, 0, 0], g);
  }
  add(rb(WIN.wide + 0.16, 0.035, T + 0.16, 0.012), f, [0, -y - 0.03, 0.05], g);
  const leaf = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(s * h, 0, 0);
    g.add(a);
    add(new THREE.BoxGeometry(h - 0.04, y * 2 - 0.05, 0.014), W.m.glass, [-s * h / 2, 0, 0], a, { cast: false })
      .userData.ghost = true;
    for (const e of [-1, 1]) add(new THREE.BoxGeometry(h - 0.03, 0.035, 0.04), f, [-s * h / 2, e * (y - 0.035), 0], a);
    add(new THREE.BoxGeometry(0.035, y * 2 - 0.04, 0.04), f, [-s * (h - 0.03), 0, 0], a);
    return [a, s];
  });
  const lit = add(new THREE.PlaneGeometry(WIN.wide * 1.15, 1.7), M.spill, [0, 0.012 - g.position.y, 1.0], g, {
    cast: false,
  });
  lit.rotation.x = -Math.PI / 2;
  lit.receiveShadow = false;
  lit.userData.ghost = true;
  openings.push({
    kind: "window",
    i: o.e.i,
    obj: g,
    swing: (k) => leaf.forEach(([a, s]) => a.rotation.y = -s * 1.9 * sm(k)),
  });
}
function makeDoor(W, o, hot) {
  const g = new THREE.Group(), h = DOOR.wide / 2, f = hot ? W.m.frame.clone() : W.m.frame;
  if (hot) f.emissive.set("#5fb4ff"), f.emissiveIntensity = 0.9;
  g.position.set(o.u, 0, -T / 2);
  W.holes.add(g);
  for (const s of [-1, 1]) add(rb(0.08, DOOR.high + 0.04, T + 0.05, 0.02), f, [s * h, DOOR.high / 2, 0], g);
  add(rb(DOOR.wide + 0.08, 0.08, T + 0.05, 0.02), f, [0, DOOR.high, 0], g);
  const a = new THREE.Group();
  a.position.set(-h + 0.04, 0, 0);
  g.add(a);
  add(rb(DOOR.wide - 0.09, DOOR.high - 0.06, 0.045, 0.015), W.m.leaf, [h - 0.04, DOOR.high / 2 - 0.01, 0], a);
  for (const y of [0.55, 1.42]) {
    add(rb(DOOR.wide - 0.34, y > 1 ? 0.78 : 0.62, 0.055, 0.02), W.m.inlay, [h - 0.04, y, 0], a);
  }
  for (const z of [-1, 1]) add(new THREE.SphereGeometry(0.032, 18, 12), W.m.knob, [DOOR.wide - 0.17, 1.0, z * 0.05], a);
  add(new THREE.BoxGeometry(DOOR.wide + 0.1, 0.14, 0.62), M.step, [0, -0.075, -0.36], g, { cast: false });
  openings.push({ kind: "door", i: o.e.i, obj: g, swing: (k) => a.rotation.y = 1.75 * sm(k) });
}
export const swing = (i, k) => openings.find((o) => o.i === i)?.swing(k);

// walls between us and the room go away
const eye = new V3();
export function hideWalls(cam, p, dt, peek) { // peek is for the moment she is behind a window
  room.worldToLocal(cam.getWorldPosition(eye));
  const out = { top: eye.z < 0, bottom: eye.z > p.length, left: eye.x < 0, right: eye.x > p.width };
  for (const s of SIDES) {
    const W = walls[s], to = out[s] ? 0 : 1;
    W.show += (to - W.show) * Math.min(1, dt * 9);
    if (Math.abs(to - W.show) < 0.004) W.show = to;
    W.tall.visible = W.show > 0.01;
    W.mat.opacity = W.cap.opacity = W.show;
    W.mat.depthWrite = W.cap.depthWrite = W.show > 0.6;
    W.see += ((out[s] && peek ? 0.16 : 1) - W.see) * Math.min(1, dt * 7);
    for (const k in W.m) {
      W.m[k].opacity = W.see * (k === "glass" ? 0.3 : 1);
      if (k !== "glass") W.m[k].depthWrite = W.see > 0.9;
    }
  }
  sun.position.set(
    p.width / 2 + (eye.x > p.width / 2 ? 2.2 : -2.2) * 0.9,
    5.2,
    p.length / 2 + (eye.z > p.length / 2 ? 3.0 : -3.0),
  );
  rim.position.set(p.width - eye.x, 3.4, p.length - eye.z);
}

// ---------- the bed, rebuilt when its width changes
const wood = phys("#8a5a3c", 0.5, { clearcoat: 0.3 }),
  legs = phys("#3a2418", 0.6),
  linen = phys("#c3daf2", 0.85),
  pil = phys("#f2f7fd", 0.8, { sheen: 0.6 });
const shade = new THREE.MeshStandardMaterial({
  color: "#ffd9a8",
  emissive: "#ff9a3c",
  emissiveIntensity: 1.6,
  side: THREE.DoubleSide,
});
export const bed = new THREE.Group(), stands = [new THREE.Group(), new THREE.Group()];
S.add(bed, ...stands);
const lamp = new THREE.PointLight("#ffb066", 2.6, 3.4, 1.6);
export const ring = new THREE.LineLoop(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: "#8fcaff", transparent: true, opacity: 0 }),
);
S.add(ring);
export function buildBed() {
  const W = dim.w * 2;
  wipe(bed);
  add(rb(W, 0.22, 2.2, 0.04), wood, [0, 0.24, 0.1], bed);
  add(rb(W - 0.06, 0.26, 2.12, 0.09), linen, [0, BED - 0.13, 0.1], bed);
  add(rb(W + 0.02, 0.95, 0.09, 0.045), wood, [0, 0.62, -1.06], bed);
  for (const x of [-1, 1]) {
    for (const z of [-0.9, 1.1]) {
      add(new THREE.CylinderGeometry(0.03, 0.022, 0.14, 14), legs, [x * (dim.w - 0.08), 0.07, z], bed);
    }
    const g = new THREE.SphereGeometry(1, 36, 20),
      p = g.attributes.position,
      e = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55),
      half = Math.min(0.31, dim.w / 2 - 0.02);
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
      p.setXYZ(i, e(a) * half, b * 0.075 * (1 - 0.35 * Math.exp(-(a * a + c * c) * 3) * (b > 0 ? 1 : 0)), e(c) * 0.2);
    }
    g.computeVertexNormals();
    add(g, pil, [x * (dim.w / 2 + 0.005), BED + 0.055, -0.78], bed);
  }
  stands.forEach((s, i) => {
    wipe(s);
    s.position.set((i ? 1 : -1) * (dim.w + 0.24), 0, -0.86);
    add(rb(0.38, 0.42, 0.36, 0.03), wood, [0, 0.23, 0], s);
    add(rb(0.3, 0.012, 0.01, 0.004), phys("#7fc8ff", 0.3), [0, 0.27, 0.185], s);
  });
  add(new THREE.CylinderGeometry(0.018, 0.05, 0.22, 18), legs, [0, 0.55, 0], stands[0]);
  add(new THREE.CylinderGeometry(0.075, 0.125, 0.16, 30, 1, true), shade, [0, 0.73, 0], stands[0], { cast: false });
  lamp.position.set(0, 0.85, 0.1);
  stands[0].add(lamp);
  add(new THREE.CylinderGeometry(0.052, 0.038, 0.085, 20), phys("#ffc46b", 0.5), [0, 0.483, 0], stands[1]);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), leafM = phys("#49dd85", 0.45, { clearcoat: 0.4 });
    g.position.y = 0.52;
    g.rotation.y = i / 7 * Math.PI * 2 + 0.3;
    const a = new THREE.Group(), lf = add(new THREE.SphereGeometry(1, 12, 8), leafM, [0, 0.16, 0.03], a);
    a.rotation.x = 0.2 + (i % 3) * 0.16;
    lf.scale.set(0.026, 0.07, 0.008);
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 5), leafM, [0, 0.07, 0.01], a);
    g.add(a);
    stands[1].add(g);
  }
  const q = [], r = 0.14, w = dim.w + 0.1, z0 = -1.2, z1 = 1.3;
  for (const [cx, cz, a0] of [[w - r, z0 + r, -90], [w - r, z1 - r, 0], [-w + r, z1 - r, 90], [-w + r, z0 + r, 180]]) {
    for (let k = 0; k <= 8; k++) {
      const a = (a0 + k * 11.25) * Math.PI / 180;
      q.push(new V3(cx + Math.cos(a) * r, 0.02, cz + Math.sin(a) * r));
    }
  }
  ring.geometry.dispose();
  ring.geometry = new THREE.BufferGeometry().setFromPoints(q);
}

// ---------- gas under the blanket, straight from the simulation, ppm
let air = null;
export const setAir = (a) => air = a;
const gasAt = (t, x, z) => {
  if (!air || t < 0) return 0;
  const f = cl(t / 0.1, 0, GRID.frames - 1.01), a = f | 0, k = f - a, n = GRID.across * GRID.along, P = air.ppm;
  const i = cl((x - GRID.left) / GRID.cell - 0.5, 0, GRID.across - 1.001),
    j = cl((z - GRID.head) / GRID.cell - 0.5, 0, GRID.along - 1.001);
  const p = i | 0, q = j | 0, u = i - p, v = j - q;
  const at = (o) => {
    const c = o * n + q * GRID.across + p;
    return (P[c] * (1 - u) + P[c + 1] * u) * (1 - v) + (P[c + GRID.across] * (1 - u) + P[c + GRID.across + 1] * u) * v;
  };
  return (at(a) * (1 - k) + at(a + 1) * k) * 200;
};
const heatOf = (c) => 1 - Math.exp(-Math.pow(Math.max(0, c) / 6.5, 0.72));

// ---------- blanket
const BU = small ? 50 : 70,
  BV = small ? 52 : 72,
  bg = new THREE.PlaneGeometry(1, 1, BU, BV),
  bp = bg.attributes.position;
const be = new THREE.Float32BufferAttribute(new Float32Array(bp.count), 1);
bg.setAttribute("em", be);
export const blanket = add(
  bg,
  new THREE.MeshPhysicalMaterial({
    color: "#a9c6ee",
    roughness: 0.82,
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color("#7fb0ff"),
    side: THREE.DoubleSide,
  }),
);
blanket.frustumCulled = false;
const glowM = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader:
    "attribute float em;varying float a;void main(){a=em;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: "varying float a;void main(){gl_FragColor=vec4(vec3(a),1.);}",
});
const sw = (x, z, t) =>
  0.86 +
  0.2 * Math.sin(x * 9 + 1.7 * Math.sin(z * 6 - t * 1.9) + t * 1.3) *
    Math.sin(z * 8 - t * 2.3 + 1.4 * Math.sin(x * 7 + t)) +
  0.1 * Math.sin(x * 19 - z * 15 + t * 3.1);
const bump = (x, z, b) => {
  const d = Math.abs(x - b.x) / (b.w || 0.4),
    e = z < b.z0 ? (b.z0 - z) / (b.e || 0.12) : z > b.z1 ? (z - b.z1) / (b.e || 0.12) : 0,
    r = d * d + e * e;
  return r >= 1 ? 0 : (b.h + (b.f ? b.f * sm((z - 0.62) / 0.25) : 0)) * Math.pow(1 - r, 0.75);
};
export const lie = (x, o = {}) => ({
  z0: -0.5,
  z1: 0.9,
  h: 0.235,
  f: 0.13,
  w: Math.min(0.4, dim.half + 0.06),
  x,
  ...o,
});
export const headB = (x, h = 0.34) => ({ x, z0: -0.84, z1: -0.66, h, w: 0.27, e: 0.2 });
export function setBlanket(o) {
  const zA = o.zHim ?? -0.45,
    zB = o.zHer ?? -0.45,
    t = o.t || 0,
    B = o.bodies || [],
    gk = o.ghost ? o.ghost.k : 0,
    fk = o.fly ? o.fly.k : 0,
    W = dim.w - 0.01;
  for (let j = 0; j <= BV; j++) {
    for (let i = 0; i <= BU; i++) {
      const n = j * (BU + 1) + i,
        u = (i / BU * 2 - 1) * (W + 0.3),
        v = j / BV,
        ze = mix(zA, zB, sm((u + 0.12) / 0.3)),
        ax = Math.abs(u),
        hang = Math.max(0, ax - W),
        x0 = cl(u, -W, W);
      const L = 1.2 - ze + 0.22, s = v * L, zf = ze + Math.min(s, 1.2 - ze), fh = Math.max(0, s - (1.2 - ze));
      let hb = 0, num = 0, den = 0, pf = 0;
      for (const b of B) {
        const h = bump(x0, zf, b), e = Math.exp(h * 16);
        num += h * e;
        den += e;
      }
      if (den) hb = num / den * 1.02;
      for (const q of o.puff || []) {
        const dx = x0 - q.x, dz = zf - q.z, r2 = dx * dx + dz * dz, r = Math.sqrt(r2);
        pf += q.a * Math.exp(-r2 / (2 * q.s * q.s)) + (q.w || 0) * Math.sin(r * 26 - t * 34) * Math.exp(-r * 2.6);
      }
      const edge = sm(1 - Math.abs(ax - W) / 0.12),
        q1 = 0.01 * Math.abs(Math.sin(u * 13.5)) * Math.abs(Math.sin(zf * 13.5)),
        wr = 0.007 * Math.sin(u * 9 + zf * 5 + 1.3) * Math.sin(zf * 7 - u * 4) + 0.004 * Math.sin(u * 23 - zf * 17);
      let X = x0 + Math.sign(u) * (hang > 0 ? 0.035 + 0.02 * Math.sin(zf * 11 + Math.sign(u)) * cl(hang * 5) : 0);
      let Y = BED + 0.028 + hb + (pf + q1 + wr) * (hang > 0 ? 0.5 : 1) - hang * 1.02 - fh * 1.02 - 0.02 * edge,
        Z = zf + (fh > 0 ? 0.035 + 0.015 * Math.sin(u * 9) : 0);
      if (o.flap) Y += o.flap * Math.exp(-s * 5.5) * sm((u + 0.15) / 0.3) * 0.34;
      if (gk) { // thrown over somebody like a ghost costume
        const g = o.ghost, w = (v - 0.42) * 2.05, r = Math.hypot(u, w), a = Math.atan2(w, u), q = 0.135, l = q * 1.5708;
        let rr, dd;
        if (r < l) rr = q * Math.sin(r / q), dd = q * (1 - Math.cos(r / q));
        else {
          const m = (r - l) * 0.74;
          rr = q + 0.19 * sm(m / 0.26) + m * 0.16 + 0.055 * Math.sin(a * 7 + 1 + Math.sin(t * 9) * 0.4) * cl(m * 1.6) +
            0.03 * Math.sin(a * 3 - t * 13) * cl(m * 1.4);
          dd = q + m * 0.965;
        }
        let y = g.y - dd;
        if (y < 0.015) rr += (0.015 - y) * 0.8, y = 0.015 + 0.01 * Math.sin(a * 9);
        const lg = dd * dd * 0.34, k = sm(gk * 1.25 - 0.25 * cl(r / 1.3));
        X = mix(X, g.x + Math.cos(a) * rr - (g.vx || 0) * lg, k);
        Y = mix(Y, y, k) + 0.25 * Math.sin(k * Math.PI) * cl(r);
        Z = mix(Z, g.z + Math.sin(a) * rr * 0.96 - (g.vz || 0) * lg, k);
      }
      if (fk) { // flying through the air
        const g = o.fly, w = (v - 0.5) * 1.9, ca = Math.cos(g.a || 0), sa = Math.sin(g.a || 0), wv = g.wave ?? 1;
        const yy = wv * (0.12 * Math.sin(u * 3.2 + t * 7) + 0.09 * Math.sin(w * 4 - t * 9)) -
          (g.drape ? Math.max(0, Math.hypot(u * 0.8, w) - 0.25) * g.drape : 0);
        const XX = g.x + u * 0.92 * ca - yy * sa,
          YY = Math.max(0.03 + 0.02 * Math.sin(u * 7 + w * 5), g.y + u * 0.92 * sa + yy * ca),
          k = sm(fk * 1.4 - 0.4 * (1 - i / BU));
        X = mix(X, XX, k);
        Y = mix(Y, YY, k);
        Z = mix(Z, g.z + w, k);
      }
      bp.setXYZ(n, X * dim.mirror, Y, Z);
      be.setX(
        n,
        o.gasT != null
          ? heatOf(gasAt(o.gasT, x0, zf) * (o.gasK ?? 1)) * 1.16 * sw(x0, zf, t) * Math.exp(-(hang + fh) * 3.5)
          : 0,
      );
    }
  }
  bp.needsUpdate = be.needsUpdate = true;
  bg.computeVertexNormals();
}

// ---------- gas in the air, a cloud of soft points
const PN = small ? 1400 : 2400,
  pg = new THREE.BufferGeometry(),
  pa = new Float32Array(PN * 3),
  ps = new Float32Array(PN),
  pw = new Float32Array(PN);
pg.setAttribute("position", new THREE.BufferAttribute(pa, 3));
pg.setAttribute("s", new THREE.BufferAttribute(ps, 1));
pg.setAttribute("w", new THREE.BufferAttribute(pw, 1));
const pm = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { H: { value: 800 }, T: { value: 0 } },
  vertexShader:
    "attribute float s,w;varying float a;uniform float H;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;a=w;gl_PointSize=s*H*projectionMatrix[1][1]/-m.z;}",
  fragmentShader:
    "varying float a;uniform float T,H;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}float fb(vec2 p){return n2(p)*.6+n2(p*2.1+7.)*.4;}void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;vec2 q=gl_FragCoord.xy/H*6.5;float nz=smoothstep(.28,.74,fb(q+vec2(fb(q+vec2(T*.5,-T*.7)),-T*.55)*1.6));gl_FragColor=vec4(vec3(pow(1.-r*r,2.)*a*(.14+1.1*nz)),1.);}",
});
const pts = new THREE.Points(pg, pm), SG = new THREE.Scene();
pts.frustumCulled = false;
SG.add(pts);
let pc = 0;
export const clearGas = () => pc = 0;
export function puffs(o) {
  const sd = o.seed || 1;
  for (let i = 0; i < o.n && pc < PN; i++) {
    const a = o.t - o.t0 - o.dur * hh(i, sd);
    if (a < 0 || a > o.life) continue;
    const cq = i % 11,
      ca = cq * 2.4 + sd,
      cr = (o.curl ?? 0.34) * (1 - Math.exp(-a * 1.1)) * (0.4 + 0.9 * hh(cq, sd + 8)),
      k = (1 - Math.exp(-a * 1.7)) / 1.7,
      T = o.turb * Math.sqrt(a);
    pa[pc * 3] = (o.p[0] + (hh(i, sd + 1) - 0.5) * 2 * o.sp[0] + o.v[0] * k * (0.4 + 1.2 * hh(i, sd + 4)) +
      Math.cos(ca + a * 0.55) * cr + T * Math.sin(a * 1.9 + i * 2.1 + hh(i, 9) * 6)) * dim.mirror;
    pa[pc * 3 + 1] = Math.max(
      0.03,
      o.p[1] + (hh(i, sd + 2) - 0.5) * 2 * o.sp[1] + o.v[1] * k * (0.4 + 1.2 * hh(i, sd + 5)) +
        o.rise * a * (0.5 + hh(i, sd + 7)) + Math.sin(ca * 1.7 + a * 0.8) * cr * 0.6 +
        T * 0.7 * Math.sin(a * 2.3 + i * 1.3),
    );
    pa[pc * 3 + 2] = o.p[2] + (hh(i, sd + 3) - 0.5) * 2 * o.sp[2] + o.v[2] * k * (0.4 + 1.2 * hh(i, sd + 6)) +
      Math.sin(ca + a * 0.55) * cr * 0.8 + T * Math.cos(a * 1.7 + i * 1.7);
    ps[pc] = o.s + o.grow * Math.pow(a, 0.6);
    pw[pc] = o.a * cl(a / 0.12) * Math.pow(1 - a / o.life, 1.4);
    pc++;
  }
}

// ---------- camera and drawing, the gas is laid over the picture in infrared colours
export const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
room.add(cam);
const RT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 0 : 2 }),
  flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const PAL = [
  [0, 0x04041a],
  [0.1, 0x12104a],
  [0.24, 0x4a148c],
  [0.4, 0xa3188f],
  [0.54, 0xe0334f],
  [0.68, 0xff6a1f],
  [0.82, 0xffb71c],
  [0.93, 0xfff06a],
  [1, 0xffffff],
];
const pd = new Uint8Array(1024);
for (let i = 0; i < 256; i++) {
  let n = 1;
  while (PAL[n][0] < i / 255) n++;
  const [a, A] = PAL[n - 1], [b, B] = PAL[n], k = (i / 255 - a) / (b - a);
  pd.set([16, 8, 0].map((s) => mix(A >> s & 255, B >> s & 255, k)).concat(255), i * 4);
}
const palT = new THREE.DataTexture(pd, 256, 1);
palT.minFilter = palT.magFilter = THREE.LinearFilter;
palT.needsUpdate = true;
const over = new THREE.Scene(),
  overM = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { m: { value: RT.texture }, p: { value: palT } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:
      "varying vec2 v;uniform sampler2D m,p;void main(){float d=1.-exp(-texture2D(m,v).r*1.6);float a=smoothstep(.03,.40,d)*.92;gl_FragColor=vec4(texture2D(p,vec2(clamp(.26+.76*d,0.,.93),.5)).rgb*a,a);}",
  });
over.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), overM));
const black = new THREE.MeshBasicMaterial({ color: 0 });
let size = [0, 0];
export function resize(w, h, dpr) {
  size = [w, h];
  R.setPixelRatio(dpr);
  R.setSize(w, h, false);
  RT.setSize(Math.round(w * dpr * 0.6), Math.round(h * dpr * 0.6));
}
export function render(T, gas, extra) {
  R.setRenderTarget(null);
  R.clear();
  R.render(S, cam);
  if (!gas) return;
  pg.setDrawRange(0, pc);
  for (const k of ["position", "s", "w"]) pg.attributes[k].needsUpdate = true;
  pm.uniforms.H.value = RT.height;
  pm.uniforms.T.value = T;
  const keep = blanket.material,
    off = [...extra, ring, edgeGlow],
    was = off.map((o) => o.visible),
    auto = R.shadowMap.autoUpdate;
  const glass = [];
  S.traverseVisible((o) => o.userData.ghost && glass.push(o));
  for (const o of [...off, ...glass]) o.visible = false;
  for (const s of SIDES) if (walls[s].show < 1) glass.push(walls[s].tall);
  const tall = SIDES.map((s) => walls[s].tall.visible);
  SIDES.forEach((s) => walls[s].show < 1 && (walls[s].tall.visible = false));
  R.shadowMap.autoUpdate = false;
  R.setRenderTarget(RT);
  R.setClearColor(0, 1);
  R.clear();
  blanket.visible = false;
  S.overrideMaterial = black;
  R.render(S, cam);
  S.overrideMaterial = null;
  blanket.visible = true;
  blanket.material = glowM;
  const env = S.environment,
    kids = S.children.filter((c) => c !== blanket && c !== room && c.visible),
    hid = room.children.filter((c) => c.visible && c !== cam);
  for (const c of [...kids, ...hid]) c.visible = false;
  R.render(S, cam);
  for (const c of [...kids, ...hid]) c.visible = true;
  S.environment = env;
  R.render(SG, cam);
  blanket.material = keep;
  off.forEach((o, i) => o.visible = was[i]);
  for (const o of glass) o.visible = true;
  SIDES.forEach((s, i) => walls[s].tall.visible = tall[i]);
  R.shadowMap.autoUpdate = auto;
  R.setRenderTarget(null);
  R.setClearColor(0, 0);
  R.render(over, flat);
}
const pv = new V3();
export const toScreen = (v) => (pv.copy(v).project(cam), [(pv.x + 1) / 2 * size[0], (1 - pv.y) / 2 * size[1]]);

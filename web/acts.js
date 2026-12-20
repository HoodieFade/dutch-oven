// What the two of them do. t is seconds after the fart, she is always on +x.
import { BED, blanket, cl, clearGas, dim, headB, lie, mix, puffs, setBlanket, sm, swing } from "./scene.js";
import { her, him } from "./people.js";

const PI = Math.PI, Y0 = BED + 0.12, sn = Math.sin, eo = (k) => 1 - Math.pow(1 - cl(k), 3);
const RUN = 2.7; // metres per second
export const MOVE = { roll: 1.75, climb: 1.95, jump: 0.85, crawl: 3.6, toss: 2.5, hold: 4 }; // seconds from waking up to standing on the floor

// When things happen on this night
export function schedule(n) {
  const on = n.go < 13 ? n.go : Infinity, up = on + MOVE[n.way];
  let len = 0;
  n.legs = (n.path || []).slice(1).map((q, i) => {
    const p = n.path[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), leg = { p, q, l, from: len };
    len += l;
    return leg;
  });
  n.len = len;
  n.up = up;
  n.there = up + len / RUN + (len ? 0.25 : 0);
  n.end = on === Infinity ? 8.5 : n.there + (n.way === "hold" ? 0.6 : 2.6);
  return n;
}

const fart = (t) => t < 0 || t > 1.1 ? 0 : sm(t / 0.12) * sm((1.1 - t) / 0.35);
const puffAt = (
  t,
  n,
) => [{
  x: -dim.half + 0.02,
  z: 0,
  a: n.size * (0.19 * sm(t / 0.22) * Math.exp(-Math.max(0, t - 0.5) / 1.3) + 0.012 * fart(t) * sn(t * 70)),
  s: 0.27 + 0.12 * cl(t / 1.5),
  w: 0.02 * fart(t) * n.size,
}];

function he(t, o = {}) { // on his back, grins and pulls the blanket over her head
  const HX = -dim.half,
    k = o.trap ?? sm((t - 0.3) / 0.35),
    f = fart(t),
    hop = 0.035 * f * Math.abs(sn(t * 38)),
    lg = 0.02 * sn(t * 24) * (o.laugh || 0);
  him.set({
    p: [HX, Y0 + hop + Math.max(0, lg), -0.03],
    pitch: -PI / 2,
    mood: o.mood ?? 1,
    open: o.open ?? 0,
    blink: o.blink ?? (f > 0.4 ? 0.85 : 0),
    red: o.red,
    sick: o.sick,
    L: [
      mix(HX + 0.24, dim.half - 0.16, k),
      mix(BED + 0.05, BED + 0.34 + 0.03 * sn(t * 31) * (o.pull || 0), k),
      mix(0.02, -0.8, k),
      1,
    ],
    R: [HX - 0.24, BED + 0.05, 0.06, 1],
    r: { DEFhead: [0.1, o.turn ?? 0.45 * sm((t - 0.2) / 0.4), 0] },
  });
}
function heChecks(a) { // he lifts the edge to see if it worked, and it did
  const HX = -dim.half, lift = sm(a / 0.45), hit = cl((a - 0.6) / 0.3);
  him.set({
    p: [HX, Y0 + 0.03 * lift, -0.03],
    pitch: -PI / 2 + 0.36 * lift,
    mood: mix(0.9, -0.9, hit),
    open: hit,
    red: 0.85 * sm(hit),
    L: [HX + 0.22, mix(BED + 0.05, BED + 0.5, lift), mix(0.02, -0.3, lift), 1],
    R: [HX - 0.26, BED + 0.12, 0.04, 1],
    r: { DEFhead: [0.15 + 0.35 * lift, 0.5 * (1 - lift), 0.12 * sn(a * 11) * hit] },
  });
  return { x: HX + 0.12, z: -0.36, a: 0.26 * lift, s: 0.17 };
}
function sleeping(t, o = {}) {
  const x = dim.half;
  her.set({
    p: [x, Y0, -0.03],
    pitch: -PI / 2,
    mood: 0.55,
    blink: 1,
    mask: 0,
    L: [x + 0.24, BED + 0.05, 0.06, 1],
    R: [x - 0.24, BED + 0.05, 0.06, 1],
    r: { DEFhead: [0.06 + 0.02 * sn(t * 1.6), 0.1, 0] },
    ...o,
  });
}
const plume = (t, t0, p, a, n, o = {}) =>
  puffs({
    n: 460,
    t,
    t0,
    dur: 1.1,
    p,
    sp: [0.4, 0.08, 0.45],
    v: [0, 0.42, 0],
    rise: 0.1,
    grow: 0.17,
    s: 0.2,
    turb: 0.1,
    life: 5,
    a: a * 0.34 * n.size,
    seed: 3,
    ...o,
  });

export function idle(t) { // nobody is in danger yet
  clearGas();
  const b = 0.006 * sn(t * 1.5), c = 0.006 * sn(t * 1.25 + 1);
  sleeping(t);
  him.set({
    p: [-dim.half, Y0, -0.03],
    pitch: -PI / 2,
    mood: 1,
    blink: t % 5.2 > 5.05 ? 1 : 0,
    L: [-dim.half + 0.24, BED + 0.05, 0.06, 1],
    R: [-dim.half - 0.24, BED + 0.05, 0.06, 1],
    r: { DEFhead: [0.08, 0.35 + 0.1 * sn(t * 0.7), 0] },
  });
  setBlanket({ t, bodies: [lie(-dim.half, { h: 0.235 + b }), lie(dim.half, { h: 0.235 + c })] });
}

const turnTo = (p, q) => Math.atan2(q[0] - p[0], q[1] - p[1]);
const swerve = (a, b, k) => a + ((b - a + PI * 3) % (PI * 2) - PI) * sm(k);

// Standing at her landing spot, running along the path, then at the window or in the door
function onFeet(t, n, o = {}) {
  const a = t - n.up, go = n.legs.length ? n.len * cl(a / (n.there - n.up)) : 0;
  let x = n.spot[0], z = n.spot[1], yaw = n.yaw0;
  for (const g of n.legs) {
    if (go < g.from && g.from > 0) break;
    const k = cl((go - g.from) / (g.l || 1)),
      prev = g.from === 0 ? n.yaw0 : turnTo(n.legs[n.legs.indexOf(g) - 1].p, n.legs[n.legs.indexOf(g) - 1].q);
    x = mix(g.p[0], g.q[0], k);
    z = mix(g.p[1], g.q[1], k);
    yaw = swerve(prev, turnTo(g.p, g.q), (go - g.from) / 0.35);
  }
  const b = t - n.there, run = b < 0 && n.legs.length;
  if (run) {
    return her.set({ p: [x, 0.95, z], yaw, c: { Sprint_Loop: [a * 1.25, 1] }, mood: -0.7, open: 1, mask: 1, ...o });
  }
  if (!n.exit) {
    return her.set({
      p: [x + 0.01 * sn(t * 30), 0.95, z],
      yaw: yaw + 0.5 * sn(t * 2.2),
      c: { Idle_Loop: [t * 2, 1] },
      mood: -0.9,
      open: 0.5 + 0.5 * Math.abs(sn(t * 5)),
      mask: 1,
      red: 0.3,
      ...o,
    });
  }
  const [ex, ez] = n.exit.at, [nx, nz] = n.exit.n, wall = Math.atan2(-nx, -nz);
  swing(n.exit.i, (b + 0.12) / 0.35);
  if (n.exit.kind === "door") {
    const k = sm(b / 0.5), back = sm((b - 0.5) / 0.4);
    return her.set({
      p: [mix(x, ex - nx * 0.36, k), 0.95, mix(z, ez - nz * 0.36, k)],
      yaw: swerve(swerve(yaw, wall, b / 0.2), wall + PI, back),
      c: b < 0.5 ? { Sprint_Loop: [a * 1.25, 1] } : { Idle_Loop: [t, 1] },
      mood: mix(-0.6, 0.9, back),
      open: back > 0.5 ? 0.25 * Math.abs(sn(t * 4)) : 1,
      mask: 1,
      ...o,
    });
  }
  const face = turnTo([x, z], [ex, ez]),
    near = Math.hypot(x - ex, z - ez) < 0.5,
    tx = -nz * 0.3,
    tz = nx * 0.3,
    k = near ? cl(b / 0.25) : 0;
  const hand = (s) => [ex + s * tx + nx * 0.07, 0.93, ez + s * tz + nz * 0.07, k];
  her.set({
    p: [x, 0.95, z],
    yaw: swerve(yaw, face, b / 0.2),
    c: { Idle_Loop: [t, 1] },
    mood: 0.8,
    open: 0.45 + 0.4 * Math.abs(sn(t * 4)),
    mask: 1,
    L: hand(1),
    R: hand(-1),
    r: { DEFspine001: [k * (0.4 + 0.06 * sn(t * 5)), 0, 0] },
    ...o,
  });
}

const cover = (t, w = 0.35) => mix(-0.45, -0.95, sm((t - 0.3) / w)); // he pulls it over her head
const bodies = () => [lie(-dim.half), lie(dim.half), headB(dim.half)];
// off the bed on the side of the spot, rolls over the edge, falls, gets up
function offTheBed(a, n, total) {
  const SX = dim.half,
    side = Math.sign(n.spot[0]),
    edge = side * (dim.w - 0.04),
    over = side < 0,
    k = over ? sm(a / 1.05) : eo(a / 1.1),
    x = mix(SX, n.spot[0], k);
  let lo = 0, hi = 1.1;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2, q = mix(SX, n.spot[0], over ? sm(m / 1.05) : eo(m / 1.1));
    if (side > 0 ? q < edge : q > edge) lo = m;
    else hi = m;
  }
  const b = a - lo,
    hill = over ? 0.33 * Math.exp(-((x + SX) ** 2) / 0.05) : 0.06 * sn(cl(a / lo) * PI),
    st = cl((a - 1.3) / (total - 1.3));
  const y = b < 0 ? Y0 + hill : Math.max(0.13, Y0 - 4.9 * b * b) +
    (b > 0.34 ? 0.08 * Math.abs(sn((b - 0.34) * 9)) * Math.exp(-(b - 0.34) * 5) : 0);
  return { x, y: mix(y, 0.95, sm(st)) + 0.12 * sn(st * PI), z: mix(-0.03, n.spot[1], sm(b / 0.6)), b, st };
}
const armsOut = (x, y, z) => ({ L: [x + 0.3, y + 0.02, z - 0.3, 1], R: [x - 0.3, y + 0.02, z - 0.3, 1] });

const WAYS = {
  roll(t, n) {
    const a = t - n.go, q = offTheBed(a, n, MOVE.roll), k = cl(a / 0.42);
    if (t < n.up) {
      her.set({
        p: [q.x, q.y, q.z],
        pitch: -PI / 2 * (1 - sm(q.st)),
        yaw: swerve(0, n.yaw0, q.st),
        roll: PI * 2 * eo(a / 1.15),
        mood: q.b > 0.4 ? 0.2 : -0.6,
        open: q.b > 0.6 ? 0.6 : 1,
        mask: cl(a / 0.25),
        c: { A_TPose: [0, 1 - q.st], Jump_Loop: [a, q.st + 0.001] },
        ...(q.st > 0.2 ? {} : armsOut(q.x, q.y, q.z)),
      });
    }
    setBlanket({
      t,
      zHer: cover(t),
      bodies: [
        lie(-dim.half),
        lie(mix(dim.half, dim.w + 0.05, k), { h: 0.235 * (1 - sm((a - 0.34) / 0.3)) + 0.03 }),
        ...(a < 0.2 ? [headB(dim.half)] : []),
      ],
      puff: n.puff,
      gasT: t,
      gasK: mix(1, 0.75, cl(a)),
      flap: 0.5 * sn(cl(a / 0.9) * PI),
    });
    n.he ?? he(t, { trap: 1 - 0.8 * sm((a - 0.4) / 0.4), mood: a > 1 ? -0.3 : 1, turn: 0.9 });
    plume(t, n.go + 0.42, [dim.w + 0.12, 0.62, -0.5], 0.045, n, {
      n: 150,
      sp: [0.06, 0.05, 0.35],
      v: [0.35, 0.2, 0],
      s: 0.14,
      life: 3.4,
      curl: 0.16,
    });
  },
  climb(t, n) {
    const a = t - n.go, q = offTheBed(a, n, MOVE.climb), on = Math.exp(-((q.x + dim.half) ** 2) / 0.05);
    if (t < n.up) {
      her.set({
        p: [q.x, q.y, q.z],
        pitch: -PI / 2 * (1 - sm(q.st)),
        yaw: swerve(0, n.yaw0, q.st),
        roll: -PI * 2 * sm(a / 1.05),
        mood: -0.5,
        open: 1,
        mask: cl((a + 0.2) / 0.2),
        c: { A_TPose: [0, 1 - q.st], Jump_Loop: [a, q.st + 0.001] },
        ...(q.st > 0.2 ? {} : armsOut(q.x, q.y, q.z + 0.35)),
      });
    }
    setBlanket({
      t,
      zHer: cover(t),
      zHim: mix(-0.45, 0.05, sm((a - 0.2) / 0.6)),
      bodies: [lie(-dim.half), ...(a < 0.3 ? [lie(dim.half, { h: 0.235 * (1 - sm(a / 0.3)) + 0.01 })] : [])],
      puff: n.puff,
      gasT: t,
      gasK: Math.exp(-Math.max(0, a - 0.1) * 0.8),
      flap: 1.2 * sn(cl(a / 0.9) * PI),
    });
    n.he ??
      he(t, {
        trap: 1 - sm(a / 0.25),
        turn: -0.2,
        mood: on > 0.2 || a > 0.5 ? -0.8 : 1,
        open: on > 0.15 ? 1 : 0,
        blink: on > 0.4 ? 1 : 0,
      });
    plume(t, n.go + 0.45, [-0.1, 0.72, -0.1], 0.07, n);
  },
  jump(t, n) { // with the blanket on her head
    const a = t - n.go, k = sm(a / 0.34), j = cl((a - 0.3) / 0.55), [sx, sz] = n.spot, SX = dim.half, up = t >= n.up;
    const x = mix(mix(SX, SX + 0.19, k), sx, j),
      z = mix(mix(-0.03, -0.1, k), sz, j),
      y = mix(mix(Y0, BED + 0.95, k), 0.95, j) + 0.55 * sn(j * PI);
    if (!up) {
      her.set({
        p: [x, y, z],
        pitch: -PI / 2 * (1 - k),
        yaw: swerve(0, n.yaw0, j),
        c: { A_TPose: [0, 1 - j], Jump_Loop: [a, j + 0.001] },
        mood: -0.7,
        open: 1,
        mask: 1,
      });
    }
    const h = her.headPos(),
      vx = up ? (h.x - (n.px ?? h.x)) * 12 : 0.4 * j,
      vz = up ? (h.z - (n.pz ?? h.z)) * 12 : 0.4 * j;
    n.px = mix(n.px ?? h.x, h.x, 0.25);
    n.pz = mix(n.pz ?? h.z, h.z, 0.25);
    setBlanket({
      t,
      zHer: cover(t),
      bodies: bodies(),
      puff: n.puff,
      ghost: {
        k: sm((a - 0.02) / 0.42),
        x: h.x,
        y: h.y + 0.245 + 0.012 * sn(a * 19),
        z: h.z,
        vx: cl(vx, -1, 1),
        vz: cl(vz, -1, 1),
      },
      gasT: t,
      gasK: Math.exp(-Math.max(0, a) * 0.25) * 0.8,
    });
    n.he ?? he(t, { trap: 1 - sm(a / 0.3), turn: 0.9, mood: a > 0.5 ? -0.5 : 1, open: a > 0.6 ? 0.6 : 0 });
    plume(t, n.go + 0.15, [0.1, 0.85, -0.1], 0.075, n);
  },
  crawl(t, n) { // right past the source
    const a = t - n.go - 0.25,
      zn = -0.72 + 0.62 * Math.max(0, a),
      out = zn > 1.0,
      hz = zn - 0.42,
      e = cl((zn - 1.15) / 0.6),
      X = dim.half - 0.06,
      st = cl((a - 2.85) / 0.5);
    if (t < n.up) {
      if (a < 0) sleeping(t, { mask: cl((t - n.go) / 0.2), blink: 0, open: 1 });
      else if (out) {
        her.set({
          p: [mix(X, n.spot[0], sm(st)), mix(Y0 - 0.02 - 0.14 * e, 0.95, sm(st)), mix(hz, n.spot[1], sm(st))],
          pitch: mix(0.75 * e, 0, st),
          yaw: swerve(0, n.yaw0, st),
          c: { Swim_Fwd_Loop: [a * 1.6, 1 - st], Jump_Loop: [a, st + 0.001] },
          mood: -0.4,
          open: 1,
          mask: 1,
          r: st ? {} : { DEFneck: [-0.5, 0, 0], DEFhead: [-0.6, 0, 0] },
        });
      } else her.set({ hide: true });
    }
    const mole = a <= 0
      ? [lie(dim.half), headB(dim.half)]
      : st > 0.4
      ? []
      : out
      ? [{ x: X, z0: Math.min(hz - 0.55, 0.9), z1: 1.15, h: 0.34, w: 0.4, e: 0.2 }]
      : [{ x: X + 0.05 * sn(a * 15), z0: zn - 0.55, z1: zn - 0.02, h: 0.33 + 0.04 * sn(a * 17), w: 0.34, e: 0.2 }];
    setBlanket({ t, zHer: cover(t), bodies: [lie(-dim.half), ...mole], puff: n.puff, gasT: t });
    n.he ?? he(t, { turn: 0.9, laugh: 1, pull: 1 });
    plume(t, n.go + 3.1, [0.3, 0.65, 1.2], 0.05, n, { n: 200, sp: [0.3, 0.06, 0.08], v: [0, 0.25, 0.5], s: 0.18 });
  },
  toss(t, n) {
    const a = t - n.go,
      k = sm(a / 0.38),
      up = cl((a - 0.28) / 1.5),
      dn = cl((a - 1.5) / 0.55),
      c = a > 0.6 ? Math.max(0, sn(a * 7)) : 0,
      SX = dim.half,
      j = n.spot ? cl((a - 1.85) / 0.65) : 0;
    if (t < n.up || !n.spot) {
      if (j) {
        her.set({
          p: [mix(SX, n.spot[0], sm(j)), mix(Y0, 0.95, sm(j)) + 0.35 * sn(j * PI), mix(-0.3, n.spot[1], sm(j))],
          yaw: swerve(0, n.yaw0, j),
          c: { Jump_Loop: [a, 1] },
          mood: -0.3,
          open: 0.7,
          mask: 1,
        });
      } else {her.set({
          p: [SX, Y0 + 0.02, -0.3 * k],
          pitch: mix(-PI / 2, -0.12 + 0.14 * c, k),
          r: { DEFthighL: [-1.4 * k, 0, 0], DEFthighR: [-1.4 * k, 0, 0] },
          mood: -0.8,
          open: 0.55 + 0.45 * c,
          blink: c * 0.7,
          mask: cl(a / 0.2),
          L: [SX + 0.3, mix(BED + 0.1, 1.65, sm((a - 0.1) / 0.3) * (1 - sm((a - 0.9) / 0.4))), mix(0.04, -0.1, k), 1],
          R: [
            SX - 0.12,
            mix(mix(BED + 0.1, 1.65, sm((a - 0.1) / 0.3)), 1.28, sm((a - 0.9) / 0.4)),
            mix(0.04, -0.12, k),
            1,
          ],
        });}
    }
    const fly = {
      k: cl((a - 0.02) / 0.34),
      x: mix(0.05, -dim.half - 0.05, sm((a - 0.9) / 0.9)),
      y: dn > 0 ? mix(2.1, 1.08, dn * dn) : 1.0 + 1.1 * sn(up * PI / 2),
      z: mix(0.1, -0.35, sm((a - 0.9) / 0.9)),
      a: 0.5 * sn(a * 2.6) * (1 - dn),
      drape: dn * 1.05,
      wave: 1 - 0.9 * dn,
    };
    setBlanket({
      t,
      zHer: cover(t),
      bodies: bodies(),
      puff: n.puff,
      fly,
      gasT: t,
      gasK: Math.exp(-Math.max(0, a - 0.2) * 2.2),
    });
    he(t, {
      trap: 1 - sm(a / 0.3),
      turn: 0.5,
      mood: a > 0.4 ? -0.6 : 1,
      open: a > 0.4 ? 0.9 : 0,
      sick: 0.5 * sm((a - 2.1) / 0.6),
    });
    plume(t, n.go + 0.32, [0, 0.72, 0], 0.085, n, { n: 700, rise: 0.22, v: [0, 0.7, 0] });
  },
  hold(t, n) {
    const a = t - n.go,
      k = cl(a / 3.2),
      pop = cl((a - 3.2) / 0.25),
      sh = k > 0.6 && !pop ? 0.006 * sn(t * 70) * (k - 0.6) * 2.5 : 0,
      SX = dim.half;
    her.set({
      p: [SX + sh, Y0, -0.03],
      pitch: -PI / 2,
      mood: -0.4 * k,
      puff: pop ? 0 : cl(k * 3),
      open: pop > 0.2 ? 1 : 0,
      mask: cl(a / 0.2),
      head: 1 + (0.34 * sm(k) + 0.02 * sn(t * 22) * k) * (1 - sm(pop)),
      red: sm(k) * (1 - 0.6 * pop),
      L: [SX + 0.2, BED + 0.04, 0.08, 1],
      R: [SX - 0.2, BED + 0.04, 0.08, 1],
      r: { DEFhead: [0.12, 0.1, 0] },
    });
    setBlanket({ t, zHer: -0.45, bodies: [lie(-dim.half), lie(SX)], puff: n.puff, gasT: t });
    he(t, { trap: 0, turn: 0.9, laugh: k > 0.3 ? 1 : 0 });
  },
};

export function act(t, n) {
  clearGas();
  blanket.visible = true;
  const puff = n.puff = puffAt(t, n), bad = n.bad > 0 && !n.loud ? sm((t - n.reaches - 0.3) / 1.2) : 0;
  if (t < n.go || n.go === Infinity) { // asleep, with or without it
    const check = n.go === Infinity && t > 5 ? heChecks(t - 5) : null;
    sleeping(t, {
      mood: mix(0.55, -0.5, bad),
      sick: 0.75 * bad,
      r: { DEFhead: [0.06 + 0.02 * sn(t * 1.6), 0.1 + 0.12 * sn(t * 6) * bad, 0] },
    });
    setBlanket({
      t,
      zHer: check ? -0.45 : cover(Math.min(t, 5)),
      bodies: t < 0.3 || check ? [lie(-dim.half), lie(dim.half)] : bodies(),
      puff: check ? [...puff, check] : puff,
      gasT: t,
    });
    if (!check) he(t, { mood: 1 });
    else {puffs({
        n: 420,
        t,
        t0: 5.2,
        dur: 2.2,
        p: [-dim.half + 0.08, 0.82, -0.48],
        sp: [0.14, 0.05, 0.08],
        v: [-0.1, 0.3, -0.28],
        rise: 0.07,
        grow: 0.15,
        s: 0.15,
        turb: 0.08,
        life: 5.5,
        a: 0.042 * n.size,
        seed: 7,
        curl: 0.26,
      });}
    return;
  }
  // when she is gone he looks under the blanket
  const c = t - n.there - 0.55, stays = n.way === "roll" || n.way === "climb" || n.way === "crawl";
  n.he = c > 0 && stays ? heChecks(c) : undefined;
  if (n.he) {
    puff.push(n.he);
    puffs({
      n: 420,
      t,
      t0: n.there + 0.75,
      dur: 2.2,
      p: [-dim.half + 0.08, 0.82, -0.48],
      sp: [0.14, 0.05, 0.08],
      v: [-0.1, 0.3, -0.28],
      rise: 0.07,
      grow: 0.15,
      s: 0.15,
      turb: 0.08,
      life: 5.5,
      a: 0.042 * n.size,
      seed: 7,
      curl: 0.26,
    });
  }
  if (t >= n.up && n.spot) onFeet(t, n);
  WAYS[n.way](t, n);
}

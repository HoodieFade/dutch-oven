// The two of them. Mannequins from the Universal Animation Library by Quaternius, CC0.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { add, cl, dim, mix, phys, S, sm } from "./scene.js";
import HEAD from "./head.json" with { type: "json" };

const V3 = THREE.Vector3, hy = HEAD.hy, headC = new V3(0, HEAD.top - 0.092, HEAD.hz + 0.012);
// how far the face sticks out at a point, so eyes, brows and mouth lie on it
const surf = (x, y) => {
  const { nx, ny, x0, x1, dy0, dy1, z } = HEAD,
    i = cl((x - x0) / (x1 - x0) * (nx - 1), 0, nx - 1.001),
    j = cl((y - hy - dy0) / (dy1 - dy0) * (ny - 1), 0, ny - 1.001);
  const a = i | 0, b = j | 0, f = i - a, k = j - b, q = (p, o) => z[o * nx + p];
  return (q(a, b) * (1 - f) + q(a + 1, b) * f) * (1 - k) + (q(a, b + 1) * (1 - f) + q(a + 1, b + 1) * f) * k;
};
const CLIPS = ["A_TPose", "Idle_Loop", "Sprint_Loop", "Jump_Loop", "Swim_Fwd_Loop"];
const E1 = new THREE.Euler(),
  Q1 = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  A1 = new V3(),
  A2 = new V3(),
  A3 = new V3();
const dark = phys("#06121f", 0.25, { clearcoat: 1 }),
  RED = new THREE.Color("#ff3434"),
  GREEN = new THREE.Color("#7fbf5a");

class Person {
  constructor(gltf, col, joints, her) {
    this.g = new THREE.Group();
    const s = clone(gltf.scene);
    this.g.add(s);
    S.add(this.g);
    this.b = {};
    this.col = new THREE.Color(col);
    this.base = new Map();
    this.skin = phys(col, 0.32, { clearcoat: 0.9, clearcoatRoughness: 0.2 });
    const jm = phys(joints, 0.35, { clearcoat: 0.6 });
    s.traverse((o) => {
      this.b[o.name.replace(/[._-]/g, "")] = o;
      if (!o.isSkinnedMesh) return;
      o.material = o.material.name === "M_Joints" ? jm : this.skin;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
    });
    this.mx = new THREE.AnimationMixer(s);
    this.a = {};
    for (const n of CLIPS) {
      const a = this.a[n] = this.mx.clipAction(THREE.AnimationClip.findByName(gltf.animations, n));
      a.play();
      a.setEffectiveWeight(0);
    }
    this.pose({ A_TPose: [0, 1] });
    this.g.updateMatrixWorld(true);
    this.hd = this.b.DEFhead;
    this.f = new THREE.Group();
    S.add(this.f);
    this.hd.attach(this.f);
    this.lines = [];
    this.eyes = [-1, 1].map((q) => {
      const e = add(new THREE.SphereGeometry(1, 18, 12), dark, null, this.f);
      e.userData.s = q;
      return e;
    });
    const hat = this.hat = new THREE.Group();
    hat.position.copy(headC);
    this.f.add(hat);
    if (her) this.hers(headC, hat);
    else this.his(hat);
  }
  hers(c, hat) {
    const hm = phys("#4a2a86", 0.42, { clearcoat: 0.6, clearcoatRoughness: 0.35 }),
      g = new THREE.SphereGeometry(1, 44, 30, 0, Math.PI * 2, 0, Math.PI * 0.68),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = z > 0.1 ? (z - 0.1) * 0.3 : 0;
      p.setXYZ(
        i,
        x * 0.091 * (1 + 0.015 * Math.sin(x * 26)),
        y * 0.112 + f * 0.16,
        z * 0.112 - (z > 0.5 ? (z - 0.5) * 0.05 : 0),
      );
    }
    g.computeVertexNormals();
    add(g, hm, [0, 0.014, -0.012], hat).rotation.x = -0.42;
    add(new THREE.SphereGeometry(0.052, 26, 18), hm, [0, 0.135, -0.055], hat);
    add(new THREE.TorusGeometry(0.03, 0.009, 10, 28), phys("#ffc46b", 0.4), [0, 0.098, -0.042], hat).rotation.x =
      Math.PI / 2 - 0.4;
    const m = this.mask = new THREE.Group(), P = [], I = [], N = 28, M = 10, ey = hy + 0.105; // sleep mask
    this.f.add(m);
    m.position.copy(c);
    for (let j = 0; j <= M; j++) {
      for (let i = 0; i <= N; i++) {
        const u = i / N * 2 - 1,
          w = j / M * 2 - 1,
          x = u * 0.064,
          h = 0.0265 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 5))) *
            (1 - 0.34 * Math.exp(-u * u * 40) * (w < 0 ? 1 : 0.2)),
          y = ey + w * h;
        P.push(
          x - c.x,
          y - c.y,
          surf(cl(x, -0.052, 0.052), y) + 0.0075 * (1 - w * w * 0.7) - Math.max(0, Math.abs(x) - 0.052) * 2.2 - c.z,
        );
      }
    }
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i;
        I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
      }
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    mg.setIndex(I);
    mg.computeVertexNormals();
    const mm = phys("#ffc46b", 0.38, {
      sheen: 1,
      side: THREE.DoubleSide,
      emissive: "#5a3600",
      emissiveIntensity: 0.35,
    });
    add(mg, mm, null, m);
    for (const q of [-1, 1]) {
      const C = [];
      for (let i = 0; i <= 8; i++) {
        const a = i / 8 * Math.PI, x = q * 0.028 + Math.cos(a) * 0.014, y = ey - 0.003 - Math.sin(a) * 0.008;
        C.push(new V3(x - c.x, y - c.y, surf(x, y) + 0.0095 - c.z));
      }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(C), 16, 0.0018, 6), dark, null, m);
    }
    const st = this.strap = add(new THREE.TorusGeometry(1, 0.06, 8, 60), mm, [0, ey - c.y, -0.004], m);
    st.rotation.x = Math.PI / 2;
    st.scale.set(0.085, 0.104, 0.1);
  }
  his(hat) { // striped nightcap
    const N = 46, M = 30, P = [], C = [], I = [], red = new THREE.Color("#ff5f78"), white = new THREE.Color("#f7fbff");
    const cv = new THREE.CatmullRomCurve3(
      [[0, 0.028, -0.008], [0.004, 0.1, -0.018], [0.03, 0.165, -0.03], [0.092, 0.185, -0.04], [0.14, 0.13, -0.044], [
        0.158,
        0.055,
        -0.044,
      ]].map((p) => new V3(...p)),
    );
    for (let j = 0; j <= N; j++) {
      const t = j / N,
        p = cv.getPoint(t),
        d = cv.getTangent(t),
        n = new V3(-d.y, d.x, 0).normalize(),
        b = new V3().crossVectors(d, n),
        r = t < 0.18 ? mix(0.094, 0.092, t / 0.18) : mix(0.092, 0.01, Math.pow((t - 0.18) / 0.82, 0.8)),
        k = Math.floor(t * 9) % 2 ? white : red;
      for (let i = 0; i <= M; i++) {
        const a = i / M * Math.PI * 2,
          q = p.clone().addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r * 1.16);
        P.push(q.x, q.y, q.z);
        C.push(k.r, k.g, k.b);
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < M; i++) {
        const a = j * (M + 1) + i;
        I.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    add(
      g,
      new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.75, sheen: 0.5, side: THREE.DoubleSide }),
      null,
      hat,
    );
    const br = add(new THREE.TorusGeometry(1, 0.15, 14, 60), phys("#f7fbff", 0.9), [0, 0.032, -0.008], hat);
    br.rotation.x = Math.PI / 2;
    br.scale.set(0.094, 0.11, 0.105);
    add(new THREE.SphereGeometry(0.031, 22, 16), phys("#f7fbff", 0.95), [0.16, 0.035, -0.044], hat);
    hat.rotation.x = -0.16;
  }
  pose(o) {
    for (const k in this.a) {
      const p = o[k], d = this.a[k].getClip().duration;
      this.a[k].setEffectiveWeight(p ? p[1] : 0);
      if (p) this.a[k].time = ((p[0] % d) + d) % d;
    }
    this.mx.update(0);
  }
  rot(n, x, y, z) {
    const b = this.b[n];
    if (!this.base.has(b)) this.base.set(b, b.quaternion.clone());
    b.quaternion.multiply(Q1.setFromEuler(E1.set(x, y, z)));
  }
  reach(side, p, k) { // puts a hand on a point
    const H = this.b["DEFhand" + side], to = A3.set(p[0], p[1], p[2]), N = ["DEFupperarm" + side, "DEFforearm" + side];
    for (const n of N) if (!this.base.has(this.b[n])) this.base.set(this.b[n], this.b[n].quaternion.clone());
    const q0 = N.map((n) => this.b[n].quaternion.clone());
    for (let it = 0; it < 7; it++) {
      for (const n of [N[1], N[0]]) {
        const b = this.b[n];
        b.getWorldPosition(A1);
        H.getWorldPosition(A2).sub(A1).normalize();
        Q1.setFromUnitVectors(A2, to.clone().sub(A1).normalize());
        b.getWorldQuaternion(Q2);
        Q2.premultiply(Q1);
        b.parent.getWorldQuaternion(Q1).invert();
        b.quaternion.copy(Q1.multiply(Q2));
        b.updateMatrixWorld(true);
      }
    }
    N.forEach((n, i) => {
      const b = this.b[n], e = b.quaternion.clone();
      b.quaternion.copy(q0[i]).slerp(e, k);
      b.updateMatrixWorld(true);
    });
  }
  // p is the hip, pitch -PI/2 is on the back. On the other side of the bed everything is mirrored.
  set(o) {
    for (const [b, q] of this.base) b.quaternion.copy(q);
    this.base.clear();
    this.g.visible = !o.hide;
    if (o.hide) return;
    const m = dim.mirror, at = (q) => q && [q[0] * m, q[1], q[2], q[3]];
    this.pose(o.c || { A_TPose: [0, 1] });
    const q = this.g.quaternion.setFromEuler(E1.set(0, (o.yaw || 0) * m, 0));
    q.multiply(Q1.setFromEuler(E1.set(o.pitch || 0, 0, 0))).multiply(Q1.setFromEuler(E1.set(0, (o.roll || 0) * m, 0)));
    this.g.position.set(o.p[0] * m, o.p[1], o.p[2]).sub(A1.set(0, 0.95, 0).applyQuaternion(q));
    for (const n in o.r || {}) {
      const [x, y, z] = o.r[n], name = m < 0 ? n.replace(/[LR]$/, (c) => c === "L" ? "R" : "L") : n;
      this.rot(name, x, y * m, z * m);
    }
    this.g.updateMatrixWorld(true);
    const L = at(m < 0 ? o.R : o.L), R = at(m < 0 ? o.L : o.R);
    if (L && L[3] > 0) this.reach("L", L, L[3]);
    if (R && R[3] > 0) this.reach("R", R, R[3]);
    this.hd.scale.setScalar(o.head || 1);
    this.skin.color.copy(this.col);
    if (o.red) this.skin.color.lerp(RED, o.red);
    if (o.sick) this.skin.color.lerp(GREEN, o.sick);
    if (this.mask) {
      const k = sm(o.mask || 0);
      this.mask.rotation.x = -k * 0.72;
      this.strap.visible = k < 0.05;
      this.mask.position.copy(headC).add(A1.set(0, k * 0.012, k * 0.004));
    }
    this.face(o.mood || 0, o.open || 0, o.blink || 0, o.puff || 0);
    this.g.updateMatrixWorld(true);
  }
  tube(P, r, closed) {
    const t = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, !!closed), closed ? 36 : 18, r, 6, !!closed),
      dark,
    );
    this.f.add(t);
    this.lines.push(t);
  }
  face(mood, open, blink, puff) {
    const key = [mood, open, blink, puff].map((v) => v.toFixed(2)).join();
    if (key === this.key) return;
    this.key = key;
    for (const l of this.lines) {
      l.geometry.dispose();
      this.f.remove(l);
    }
    this.lines = [];
    const eye = hy + 0.105, mo = hy + 0.04, on = (x, y, d) => new V3(x, y, surf(x, y) + d);
    for (const e of this.eyes) {
      e.position.copy(on(e.userData.s * 0.027, eye, 0.0005));
      e.scale.set(0.0078 * (1 + 0.55 * open), Math.max(0.0016, 0.0135 * (1 + 0.6 * open) * (1 - blink)), 0.004);
    }
    for (const s of [-1, 1]) {
      const P = [];
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        P.push(
          on(
            s * (0.012 + 0.027 * k),
            eye + 0.03 + 0.01 * open + (mood < 0 ? -mood * (0.013 * (1 - k) - 0.007 * k) : mood * (0.006 * k - 0.003)),
            0.0012,
          ),
        );
      }
      this.tube(P, 0.0032);
    }
    const P = [];
    if (open > 0.25) {
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2;
        P.push(on(Math.cos(a) * 0.013 * (0.6 + 0.6 * open), mo + Math.sin(a) * 0.021 * open, 0.0012));
      }
    } else {
      for (let i = 0; i <= 10; i++) {
        const k = i / 5 - 1;
        P.push(
          on(
            k * (0.026 + 0.01 * Math.abs(mood)) * (1 - 0.55 * puff),
            mo + mood * (0.02 * k * k - 0.009) + 0.0022 * puff * Math.sin(k * 12),
            0.0012,
          ),
        );
      }
    }
    this.tube(P, 0.0036, open > 0.25);
  }
  headPos(v = new V3()) {
    this.hat.getWorldPosition(v);
    v.x *= dim.mirror;
    return v;
  }
}

export let him, her;
export const people = (async () => {
  const gltf = await new GLTFLoader().loadAsync("people.glb");
  gltf.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.geometry = mergeVertices(o.geometry, 1e-4);
    o.geometry.computeVertexNormals();
  });
  him = new Person(gltf, "#3f86c6", "#8fd0ff", false);
  her = new Person(gltf, "#ff6f9c", "#ffc2d6", true);
})();

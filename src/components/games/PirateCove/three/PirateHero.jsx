/**
 * Pirate Cove — the player's pirate. A sculpted, procedurally built hero
 * (no skinned mesh, no asset files): smooth lathe/shell surfaces for the
 * body and clothes, a deformed-sphere head with nose, eyes, brows, beard,
 * moustache and long hair, a true tricorn, five-fingered hands (closed
 * around the cutlass grip), and a curved cutlass with knuckle bow.
 *
 * Animation is procedural and driven only by engine state (body.*):
 *   · legs are solved by 2-bone IK against planted foot targets, so the
 *     stance foot never slides and the pelvis bob falls out of leg reach
 *   · walk → run → sprint blend stride length, cadence, lift and lean
 *   · pelvis yaw/roll, chest counter-rotation, head stabilisation
 *   · coat tails, hair and sword arm carry secondary motion
 *   · combo slashes, block, forward roll, dig, open, hurt, jump/land, death
 * The joint chain mirrors the engine's old rig, so poses keep the same
 * meaning (x-rotation < 0 raises an arm forward, knees bend positive).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { M, mat } from "./materials.js";
import { detailNoise } from "./textures.js";
import { ATTACKS } from "../engine/onfoot.js";

// ------------------------------------------------------------ proportions
const HIP_X = 0.092;
const HIP_DROP = 0.05; // hip joints below the pelvis origin
const THIGH = 0.44;
const SHIN = 0.43;
const ANKLE_H = 0.075;
const LEG = THIGH + SHIN;
const STAND_Y = 0.985; // relaxed pelvis height

// ------------------------------------------------------------ geometry kit
const TAU = Math.PI * 2;
const G = {};
function geo(key, make) {
  if (!G[key]) G[key] = make();
  return G[key];
}
export function disposePirateGeometry() {
  for (const k of Object.keys(G)) {
    G[k].dispose();
    delete G[k];
  }
}

const gauss = (d, w) => Math.exp(-(d / w) * (d / w));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};

/** Indexed grid → BufferGeometry. `pt(i, j, out)` writes vertex (row i, col j). */
function grid(rows, cols, pt, closedCols = false) {
  const pos = [];
  const uv = [];
  const idx = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      pt(i / rows, j / cols, v);
      pos.push(v.x, v.y, v.z);
      uv.push(j / cols, i / rows);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closedCols) {
    // weld the seam's normals so round shapes have no visible crease
    const n = g.attributes.normal;
    for (let i = 0; i <= rows; i++) {
      const a = i * (cols + 1);
      const b = a + cols;
      const x = n.getX(a) + n.getX(b);
      const y = n.getY(a) + n.getY(b);
      const z = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l);
      n.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}

/**
 * Surface of revolution with an elliptical section. `prof` = [[y, r], ...]
 * ascending in y; `span(y)` → [phiFrom, phiTo] (phi 0 = +Z, the front).
 */
function shell(prof, { sx = 1, sz = 1, span = null, n = 20, sub = 3, x0 = 0, z0 = 0, wobble = null } = {}) {
  // resample the profile with Catmull-Rom so silhouettes stay smooth
  const pts = prof.map(([y, r]) => new THREE.Vector2(r, y));
  const curve = new THREE.SplineCurve(pts);
  const rows = (prof.length - 1) * sub;
  const full = !span;
  return grid(
    rows,
    n,
    (u, w, out) => {
      const p = curve.getPoint(u);
      const [a, b] = span ? span(p.y) : [0, TAU];
      const phi = a + (b - a) * w;
      const r = p.x * (wobble ? 1 + wobble(phi, u) : 1);
      out.set(Math.sin(phi) * r * sx + x0, p.y, Math.cos(phi) * r * sz + z0);
    },
    full,
  );
}

function ellipsoid(rx, ry, rz, ws = 14, hs = 10) {
  return new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz);
}

const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
/** Rounded capsule from a to b (radii ra → rb); chained segments skip the shared start cap. */
function seg(a, b, ra, rb = ra, capA = true, rs = 7) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const c = new THREE.CylinderGeometry(rb, ra, len, rs, 1, true);
  _q.setFromUnitVectors(_up, d.normalize());
  c.applyQuaternion(_q);
  c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  const s2 = new THREE.SphereGeometry(rb, rs, 4).translate(b.x, b.y, b.z);
  return capA ? [c, new THREE.SphereGeometry(ra, rs, 4).translate(a.x, a.y, a.z), s2] : [c, s2];
}

const tube = (points, r, closed = false, segs = 24, rs = 6) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segs, r, rs, closed);

const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return g;
};
const merge = (list) => mergeGeometries(list.flat(), false);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------ the head
const HEAD = { rx: 0.079, ry: 0.112, rz: 0.098, cy: 0.085 };
/** Unit-sphere direction → sculpted skull surface (head-group space). */
function headPoint(x, y, z, out, grow = 0) {
  let sx = 1;
  let sz = 1;
  if (y < 0) sx *= 1 - 0.27 * Math.pow(Math.min(1, -y), 1.4); // jaw tapers
  if (z < 0) sz *= 1.08; // fuller back of skull
  let px = x * (HEAD.rx + grow) * sx;
  const py = y * (HEAD.ry + grow);
  let pz = z * (HEAD.rz + grow) * sz;
  if (z > 0) {
    const ax = Math.abs(x);
    if (y < -0.45) pz += 0.014 * z * ((-y - 0.45) / 0.55); // chin
    pz += 0.008 * z * gauss(y - 0.36, 0.11) * gauss(x, 0.5); // brow ridge
    pz -= 0.01 * z * gauss(y - 0.2, 0.11) * gauss(ax - 0.4, 0.15); // eye sockets
    const ck = gauss(y + 0.02, 0.17) * gauss(ax - 0.62, 0.2); // cheekbones
    px += Math.sign(x) * 0.006 * ck;
    pz += 0.004 * ck;
    pz -= 0.006 * z * gauss(y + 0.15, 0.2) * gauss(ax - 0.55, 0.2); // under-cheek hollow
  }
  out.set(px, py + HEAD.cy, pz);
  return out;
}

/** Shell over part of the head: azimuth α (0 = front) × polar θ (0 = top). */
function headShell(aFrom, aTo, thTop, thBot, thick, cols = 28, rows = 12) {
  const d = new THREE.Vector3();
  return grid(rows, cols, (u, w, out) => {
    const a = aFrom + (aTo - aFrom) * w;
    const th = lerp(thTop(a), thBot(a), u);
    d.set(Math.sin(a) * Math.sin(th), Math.cos(th), Math.cos(a) * Math.sin(th));
    headPoint(d.x, d.y, d.z, out, thick(d));
  });
}

function buildHead() {
  const skull = new THREE.SphereGeometry(1, 32, 22);
  const p = skull.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    headPoint(p.getX(i), p.getY(i), p.getZ(i), v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  skull.computeVertexNormals();
  const nose = ellipsoid(0.0105, 0.032, 0.0145, 12, 10);
  at(nose, 0, 0.084, 0.099, -0.3);
  const tip = at(ellipsoid(0.0092, 0.0085, 0.0085, 10, 8), 0, 0.069, 0.109);
  const wingL = at(ellipsoid(0.0062, 0.0055, 0.006, 8, 6), 0.0095, 0.066, 0.101);
  const wingR = at(ellipsoid(0.0062, 0.0055, 0.006, 8, 6), -0.0095, 0.066, 0.101);
  const earL = at(ellipsoid(0.01, 0.027, 0.018, 10, 8), 0.079, 0.09, -0.008, 0, 0.3, 0.1);
  const earR = at(ellipsoid(0.01, 0.027, 0.018, 10, 8), -0.079, 0.09, -0.008, 0, -0.3, -0.1);
  const lids = [1, -1].map((s) => at(new THREE.SphereGeometry(0.0138, 12, 6, 0, TAU, 0, Math.PI * 0.3), s * 0.032, 0.111, 0.073, 0.5));
  return merge([skull, nose, tip, wingL, wingR, earL, earR, ...lids]);
}

const HANG_PIVOT = [0, 0.06, -0.05];
function buildHair() {
  // scalp + long hair over the ears down to the nape
  const scalp = headShell(
    -Math.PI,
    Math.PI,
    () => 0,
    (a) => Math.PI * (0.3 + 0.5 * (1 - Math.cos(a)) * 0.5 + 0.06 * gauss(Math.abs(a) - 1.5, 0.35)),
    (d) => 0.005 + 0.012 * clamp01(-d.z),
    36,
    14,
  );
  // hair hanging down the back to the collar
  const hang = shell(
    [
      [-0.17, 0.098],
      [-0.1, 0.09],
      [-0.02, 0.083],
      [0.05, 0.088],
    ],
    { sx: 1.05, sz: 1, span: () => [Math.PI - 1.25, Math.PI + 1.25], n: 16, z0: -0.012, wobble: (phi, u) => 0.06 * Math.sin(phi * 9) * (1 - u) },
  );
  // braided temple locks
  const locks = [1, -1].map((s) => tube([V(s * 0.07, 0.15, 0.035), V(s * 0.087, 0.08, 0.03), V(s * 0.091, 0.0, 0.016), V(s * 0.086, -0.06, -0.004)], 0.0095, false, 14, 6));
  // eyebrows — heavy, a little stern
  const brows = [1, -1].map((s) => at(ellipsoid(0.017, 0.0045, 0.007, 8, 6), s * 0.033, 0.128, 0.087, 0, s * 0.35, s * 0.16));
  // beard: sideburns down to a full, slightly pointed chin
  const beard = headShell(
    -1.78,
    1.78,
    (a) => Math.PI * (0.5 + 0.19 * Math.pow(Math.cos(a), 2)),
    () => Math.PI * 0.97,
    (d) => {
      const front = clamp01(d.z);
      return 0.003 + 0.011 * clamp01((-d.y - 0.3) / 0.6) + 0.012 * front * clamp01((-d.y - 0.65) / 0.35);
    },
    32,
    12,
  );
  const bp = beard.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const z = bp.getZ(i);
    const y = bp.getY(i);
    if (z > 0.03 && y < 0.0) bp.setY(i, y - 0.03 * clamp01((z - 0.03) / 0.07) * clamp01(-y / 0.03)); // pointed chin
  }
  beard.computeVertexNormals();
  // moustache, drooping past the mouth corners
  const stache = [1, -1].map((s) => tube([V(0, 0.052, 0.103), V(s * 0.018, 0.05, 0.1), V(s * 0.034, 0.04, 0.091), V(s * 0.04, 0.022, 0.083)], 0.0062, false, 10, 6));
  // the hanging part swings from a pivot at the nape
  hang.translate(-HANG_PIVOT[0], -HANG_PIVOT[1], -HANG_PIVOT[2]);
  return { main: merge([scalp, ...locks, ...brows, beard, ...stache]), hang };
}

function buildTricorn() {
  // crown
  const crown = shell(
    [
      [-0.005, 0.104],
      [0.05, 0.1],
      [0.095, 0.088],
      [0.122, 0.055],
      [0.13, 0.0],
    ],
    { sx: 0.9, sz: 1, n: 28 },
  );
  // brim: three cocked sides, points at the front and back-quarters
  const rin = 0.098;
  const brimPt = (t, phi, out) => {
    const s = (1 - Math.cos(3 * phi)) / 2; // 0 at the three points, 1 mid-side
    const w = 0.185 - 0.03 * s;
    const r = rin + t * w * (1 - 0.42 * s * t);
    const y = t * t * 0.13 * Math.pow(s, 0.75) + 0.035 * t * (1 - s) + 0.004 * t;
    out.set(Math.sin(phi) * r * 0.9, y, Math.cos(phi) * r);
    return out;
  };
  const brim = grid(5, 90, (u, w, out) => brimPt(u, w * TAU, out));
  const edge = [];
  for (let i = 0; i < 90; i++) edge.push(brimPt(1, (i / 90) * TAU, new THREE.Vector3()));
  const trim = tube(edge, 0.0055, true, 90, 4);
  const band = shell(
    [
      [0.004, 0.106],
      [0.028, 0.104],
    ],
    { sx: 0.9, sz: 1, n: 28, sub: 1 },
  );
  return { felt: merge([crown, brim]), trim: merge([trim]), band };
}

// ------------------------------------------------------------ the body
const CHEST_PROF = [
  [-0.22, 0.152],
  [-0.12, 0.153],
  [0.0, 0.163],
  [0.1, 0.173],
  [0.17, 0.176],
  [0.22, 0.168],
  [0.25, 0.145],
  [0.275, 0.1],
  [0.285, 0.055],
];
const CH = { sx: 1.12, sz: 0.7 };
const chestR = (y) => {
  for (let i = 1; i < CHEST_PROF.length; i++) {
    const [y1, r1] = CHEST_PROF[i];
    const [y0, r0] = CHEST_PROF[i - 1];
    if (y <= y1) return lerp(r0, r1, clamp01((y - y0) / (y1 - y0)));
  }
  return CHEST_PROF[CHEST_PROF.length - 1][1];
};
// half-angle of the open coat front
const coatOpen = (y) => (y < -0.05 ? lerp(0.46, 0.36, (y + 0.22) / 0.17) : y < 0.18 ? lerp(0.36, 0.3, (y + 0.05) / 0.23) : lerp(0.3, 0.75, clamp01((y - 0.18) / 0.1)));
const lapelW = (y) => (y < 0 ? lerp(0.07, 0.13, (y + 0.22) / 0.22) : lerp(0.13, 0.42, clamp01(y / 0.21)));
const onChest = (y, phi, grow = 1) => {
  const r = chestR(y) * grow;
  return new THREE.Vector3(Math.sin(phi) * r * CH.sx, y, Math.cos(phi) * r * CH.sz);
};

function buildChest() {
  const top = 0.27;
  const coat = shell(CHEST_PROF.filter(([y]) => y <= 0.285), { ...CH, n: 34, span: (y) => [coatOpen(y), TAU - coatOpen(y)] });
  const inner = (y0, y1, grow) => {
    const prof = [];
    for (let i = 0; i <= 6; i++) {
      const y = lerp(y0, y1, i / 6);
      prof.push([y, chestR(y) * grow]);
    }
    return shell(prof, { ...CH, n: 14, sub: 2, span: () => [-1.0, 1.0] });
  };
  const waistcoat = inner(-0.22, 0.09, 0.985);
  const shirt = inner(0.07, top, 0.975);
  const lapelSpan = (side) => (y) => {
    const a = coatOpen(y);
    const b = a + lapelW(y);
    return side > 0 ? [a, b] : [TAU - b, TAU - a];
  };
  const lapelProf = CHEST_PROF.filter(([y]) => y <= 0.25).map(([y, r]) => [y, r * 1.012]);
  const lapels = merge([1, -1].map((s) => shell(lapelProf, { ...CH, n: 6, span: lapelSpan(s) })));
  // collar standing around the back of the neck
  const collar = shell(
    [
      [0.24, 0.1],
      [0.29, 0.092],
      [0.33, 0.088],
    ],
    { sx: 1.05, sz: 0.9, n: 22, sub: 2, span: () => [0.9, TAU - 0.9], z0: -0.012 },
  );
  // gold piping on the lapel edges, collar rim, buttons
  const pipe = [];
  for (const s of [1, -1]) {
    const pts = [];
    for (let y = -0.22; y <= 0.25; y += 0.03) pts.push(onChest(y, s * (coatOpen(y) + lapelW(y)), 1.018));
    pipe.push(tube(pts, 0.0045, false, 30, 4));
    for (const y of [-0.16, -0.07, 0.02, 0.1]) {
      const p = onChest(y, s * (coatOpen(y) + lapelW(y) * 0.55), 1.03);
      pipe.push(at(new THREE.SphereGeometry(0.0095, 8, 6), p.x, p.y, p.z));
    }
  }
  const rim = [];
  for (let i = 0; i <= 20; i++) {
    const phi = 0.9 + ((TAU - 1.8) * i) / 20;
    rim.push(V(Math.sin(phi) * 0.088 * 1.05, 0.33, Math.cos(phi) * 0.088 * 0.9 - 0.012));
  }
  pipe.push(tube(rim, 0.004, false, 24, 4));
  for (const y of [-0.17, -0.11, -0.05, 0.01, 0.06]) {
    const p = onChest(y, 0, 0.995);
    pipe.push(at(new THREE.SphereGeometry(0.0065, 8, 6), p.x, p.y, p.z));
  }
  // baldric: over the right shoulder, across to the left hip
  const bald = [V(0.15, -0.2, -0.09), V(0.02, 0.02, -0.12), V(-0.09, 0.2, -0.115), V(-0.11, 0.275, -0.02)];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const y = lerp(0.24, -0.2, t);
    const x = lerp(-0.12, 0.155, t);
    const r = chestR(y) * CH.sx;
    const phi = Math.asin(Math.max(-0.98, Math.min(0.98, x / r)));
    bald.push(onChest(y, phi, 1.05));
  }
  const baldric = tube(bald, 0.012, false, 48, 6);
  const buckleP = onChest(0.064, Math.asin(-0.01 / (chestR(0.064) * CH.sx)), 1.07);
  const buckle = at(new THREE.TorusGeometry(0.022, 0.0045, 4, 4), buckleP.x, buckleP.y, buckleP.z, 0, 0, Math.PI / 4 + 0.5);
  pipe.push(buckle);
  // jabot: three layered lace ruffles under the chin
  const jz = chestR(0.2) * CH.sz * 0.97;
  const jabot = merge(
    [
      [0.228, 0.017, 0.022],
      [0.196, 0.021, 0.026],
    ].map(([y, rx, ry]) => {
      const f = ellipsoid(rx, ry, 0.006, 16, 8);
      const fp = f.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const a = Math.atan2(fp.getY(i), fp.getX(i));
        const k = 1 + 0.12 * Math.sin(a * 9); // frilled lace edge
        fp.setXYZ(i, fp.getX(i) * k, fp.getY(i) * k, fp.getZ(i));
      }
      f.computeVertexNormals();
      return at(f, 0, y, jz - 0.002, -0.3);
    }),
  );
  const neck = shell(
    [
      [-0.06, 0.0],
      [-0.055, 0.053],
      [0.02, 0.05],
      [0.09, 0.052],
      [0.1, 0.0],
    ],
    { sx: 1, sz: 1.05, n: 16, sub: 2 },
  );
  return { coat, waistcoat, shirt: merge([shirt, jabot]), lapels: merge([lapels, collar]), pipe: merge(pipe), baldric, neck };
}

function buildPelvis() {
  const hips = shell(
    [
      [-0.2, 0.0],
      [-0.18, 0.09],
      [-0.12, 0.138],
      [-0.03, 0.152],
      [0.06, 0.15],
    ],
    { sx: 1.05, sz: 0.8, n: 22 },
  );
  const belt = shell(
    [
      [0.035, 0.161],
      [0.06, 0.163],
      [0.085, 0.16],
    ],
    { sx: 1.1, sz: 0.84, n: 30, sub: 2 },
  );
  const bz = 0.163 * 0.84;
  const buckle = merge([at(new THREE.TorusGeometry(0.026, 0.005, 4, 4), 0, 0.06, bz + 0.006, 0, 0, Math.PI / 4), at(new THREE.BoxGeometry(0.006, 0.04, 0.006), 0, 0.06, bz + 0.008)]);
  // flintlock tucked in the belt, front-left
  const pistolWood = merge([at(new THREE.BoxGeometry(0.026, 0.12, 0.032), 0.07, 0.1, bz + 0.02, 0.1, 0, -0.45), at(ellipsoid(0.02, 0.026, 0.022, 8, 6), 0.093, 0.155, bz + 0.026)]);
  const pistolMetal = merge([at(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 8), 0.04, 0.0, bz + 0.016, 0.1, 0, -0.45), at(new THREE.BoxGeometry(0.02, 0.02, 0.02), 0.06, 0.07, bz + 0.03, 0.1, 0, -0.45)]);
  const pouch = merge([at(ellipsoid(0.045, 0.05, 0.028, 10, 8), -0.16, 0.0, 0.07, 0, -0.6, 0), at(ellipsoid(0.047, 0.022, 0.03, 10, 6), -0.16, 0.03, 0.072, 0, -0.6, 0)]);
  return { hips, belt, buckle, pistolWood, pistolMetal, pouch };
}

// coat skirt panels — each hangs from the waist on its own pivot
const SKIRT_PROF = [
  [-0.55, 0.255],
  [-0.4, 0.232],
  [-0.2, 0.2],
  [-0.05, 0.172],
  [0.02, 0.162],
];
function buildSkirt(a, b) {
  const panel = shell(SKIRT_PROF, { sx: 1.05, sz: 0.82, n: 12, span: () => [a, b] });
  const hem = shell(
    [
      [-0.555, 0.258],
      [-0.52, 0.252],
    ],
    { sx: 1.055, sz: 0.825, n: 12, sub: 1, span: () => [a, b] },
  );
  return { panel, hem };
}

function buildLeg() {
  const thigh = shell(
    [
      [-0.46, 0.0],
      [-0.45, 0.05],
      [-0.38, 0.056],
      [-0.25, 0.068],
      [-0.1, 0.08],
      [0.0, 0.086],
      [0.06, 0.07],
      [0.08, 0.0],
    ],
    { sx: 0.95, sz: 1.05, n: 16, sub: 2 },
  );
  const knee = new THREE.SphereGeometry(0.056, 12, 10);
  const boot = shell(
    [
      [-0.44, 0.0],
      [-0.43, 0.047],
      [-0.35, 0.046],
      [-0.2, 0.058],
      [-0.1, 0.062],
      [0.0, 0.064],
      [0.03, 0.066],
    ],
    { sx: 0.95, sz: 1.05, n: 16, sub: 2 },
  );
  const cuff = shell(
    [
      [0.0, 0.067],
      [0.05, 0.074],
      [0.11, 0.084],
    ],
    { sx: 0.97, sz: 1.08, n: 18, sub: 2, wobble: (phi) => 0.04 * Math.sin(phi * 3) },
  );
  const foot = ellipsoid(0.05, 0.052, 0.13, 16, 12);
  const fp = foot.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    let y = fp.getY(i);
    const z = fp.getZ(i);
    y = Math.max(y, -0.04); // flat sole
    if (z > 0.03) y = Math.min(y, -0.04 + 0.085 * (1 - (z - 0.03) / 0.11)); // low toe box
    fp.setY(i, y);
  }
  foot.computeVertexNormals();
  at(foot, 0, -0.035, 0.05);
  const heel = at(new THREE.BoxGeometry(0.07, 0.03, 0.06), 0, -0.06, -0.045);
  const sole = at(new THREE.BoxGeometry(0.094, 0.012, 0.24), 0, -0.07, 0.045);
  return { thigh, knee, boot, cuff, foot, heelSole: merge([heel, sole]) };
}

function buildArm() {
  const shoulder = at(ellipsoid(0.064, 0.058, 0.07, 14, 10), -0.006, -0.01, 0);
  const upper = shell(
    [
      [-0.3, 0.0],
      [-0.29, 0.047],
      [-0.2, 0.052],
      [-0.08, 0.06],
      [0.0, 0.064],
      [0.03, 0.05],
      [0.05, 0.0],
    ],
    { sx: 0.92, n: 14, sub: 2 },
  );
  const elbow = new THREE.SphereGeometry(0.049, 12, 10);
  const fore = shell(
    [
      [-0.2, 0.0],
      [-0.19, 0.04],
      [-0.1, 0.044],
      [0.0, 0.048],
      [0.02, 0.0],
    ],
    { sx: 0.92, n: 14, sub: 2 },
  );
  const cuff = shell(
    [
      [-0.22, 0.072],
      [-0.17, 0.062],
      [-0.12, 0.052],
    ],
    { sx: 0.95, n: 18, sub: 2 },
  );
  const cuffTrim = merge([
    at(new THREE.TorusGeometry(0.0705, 0.005, 5, 20), 0, -0.22, 0, Math.PI / 2).scale(0.95, 1, 1),
    at(new THREE.SphereGeometry(0.008, 8, 6), 0.062, -0.18, 0.0),
    at(new THREE.SphereGeometry(0.008, 8, 6), 0.058, -0.155, 0.0),
  ]);
  const lace = shell(
    [
      [-0.255, 0.05],
      [-0.23, 0.04],
      [-0.2, 0.032],
    ],
    { n: 28, sub: 2, wobble: (phi, u) => 0.14 * Math.sin(phi * 9) * (1 - u) },
  );
  return { upper: merge([shoulder, upper]), fore: merge([elbow, fore]), cuff, cuffTrim, lace };
}

/**
 * Hand for side s (+1 left, -1 right). Extends down −Y from the wrist,
 * palm facing the body (−s·X), thumb forward (+Z). `curl` = cumulative
 * joint angles for the four fingers; `fist` also closes the thumb.
 */
const FINGERS = [
  { z: 0.026, len: [0.038, 0.024, 0.02], r: 0.0094 },
  { z: 0.0085, len: [0.042, 0.027, 0.021], r: 0.0098 },
  { z: -0.009, len: [0.039, 0.025, 0.02], r: 0.0093 },
  { z: -0.025, len: [0.031, 0.019, 0.017], r: 0.008 },
];
function buildHand(s, fist) {
  const parts = [];
  const wrist = shell(
    [
      [-0.03, 0.0],
      [-0.025, 0.026],
      [0.02, 0.024],
      [0.025, 0.0],
    ],
    { sx: 0.8, n: 12, sub: 1 },
  );
  parts.push(wrist);
  const palm = ellipsoid(0.019, 0.047, 0.04, 14, 10);
  at(palm, s * 0.002, -0.05, 0);
  parts.push(palm);
  FINGERS.forEach((f, i) => {
    const curl = fist ? (i === 0 ? [1.3, 2.75, 3.9] : [1.45, 3.0, 4.25]) : [0.28 + i * 0.05, 0.7 + i * 0.08, 1.1 + i * 0.1];
    let p = V(0, -0.088 + (i === 3 ? 0.006 : 0), f.z);
    f.len.forEach((L, k) => {
      const th = curl[k];
      const q = p.clone().add(V(-s * Math.sin(th) * L, -Math.cos(th) * L, 0));
      const r0 = f.r * (1 - k * 0.1);
      parts.push(seg(p, q, r0, r0 * 0.9, k === 0));
      p = q;
    });
  });
  const thumb = fist ? [V(-s * 0.012, -0.028, 0.03), V(-s * 0.03, -0.047, 0.042), V(-s * 0.043, -0.066, 0.036), V(-s * 0.047, -0.08, 0.022)] : [V(-s * 0.01, -0.028, 0.03), V(-s * 0.02, -0.05, 0.046), V(-s * 0.024, -0.07, 0.05), V(-s * 0.025, -0.088, 0.048)];
  for (let k = 0; k < 3; k++) parts.push(seg(thumb[k], thumb[k + 1], 0.011 - k * 0.0012, 0.0105 - k * 0.0012, k === 0));
  return merge(parts);
}
// where the fist's grip axis (along Z) passes through the hand
const GRIP = (s) => [-s * 0.026, -0.076, 0];

function buildCutlass() {
  const L = 0.7;
  const z0 = 0.062;
  const N = 24;
  const th = 0.0032;
  const lines = (t) => {
    const yc = 0.05 * t * t;
    const w = t < 0.72 ? lerp(0.036, 0.047, t / 0.72) : 0.047 * Math.pow(1 - (t - 0.72) / 0.28, 0.85);
    const clip = t > 0.72 ? (t - 0.72) / 0.28 : 0; // clipped point: spine drops to the tip
    return { z: z0 + L * t, top: yc + w * 0.42 - clip * 0.012, edge: yc - w * 0.58 + clip * 0.006 };
  };
  const pos = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const l = lines(i / N);
    const tt = i === N ? 0 : th;
    pos.push(-tt, l.top, l.z, 0, l.edge, l.z, tt, l.top, l.z);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 3;
    const b = a + 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1); // left face
    idx.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); // right face
    idx.push(a + 2, b + 2, a, a, b + 2, b); // spine
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  blade.setIndex(idx);
  blade.computeVertexNormals();
  const grip = merge([at(new THREE.CylinderGeometry(0.0125, 0.0135, 0.115, 10), 0, 0, -0.002, Math.PI / 2)]);
  const brass = merge([
    at(ellipsoid(0.034, 0.042, 0.007, 14, 8), 0, -0.012, 0.057),
    tube([V(0, -0.045, 0.056), V(0, -0.062, 0.02), V(0, -0.062, -0.03), V(0, -0.03, -0.064)], 0.0052, false, 16, 6),
    at(new THREE.SphereGeometry(0.015, 10, 8), 0, 0, -0.068),
    at(new THREE.CylinderGeometry(0.016, 0.014, 0.012, 10), 0, 0, 0.05, Math.PI / 2),
  ]);
  return { blade, grip, brass };
}

function buildShovel() {
  const wood = merge([at(new THREE.CylinderGeometry(0.016, 0.017, 0.72, 8), 0, -0.28, 0), at(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), 0, 0.08, 0, 0, 0, Math.PI / 2)]);
  const spade = ellipsoid(0.1, 0.14, 0.012, 12, 8);
  const sp = spade.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) > 0.06) sp.setY(i, 0.06 + (sp.getY(i) - 0.06) * 0.3);
  spade.computeVertexNormals();
  const iron = merge([at(spade, 0, -0.74, 0.0), at(new THREE.CylinderGeometry(0.022, 0.018, 0.08, 8), 0, -0.62, 0)]);
  return { wood, iron };
}

function buildAll() {
  return {
    head: buildHead(),
    hair: buildHair(),
    hat: buildTricorn(),
    chest: buildChest(),
    pelvis: buildPelvis(),
    skirt: {
      FL: buildSkirt(0.3, 1.58),
      BL: buildSkirt(1.58, Math.PI - 0.06),
      FR: buildSkirt(TAU - 1.58, TAU - 0.3),
      BR: buildSkirt(Math.PI + 0.06, TAU - 1.58),
    },
    leg: buildLeg(),
    arm: buildArm(),
    hand: { Lopen: buildHand(1, false), Lfist: buildHand(1, true), Rfist: buildHand(-1, true) },
    sword: buildCutlass(),
    shovel: buildShovel(),
    eyes: merge([1, -1].map((x) => new THREE.SphereGeometry(0.0128, 14, 10).translate(x * 0.032, 0, 0.0725))),
    irises: merge([1, -1].map((x) => ellipsoid(0.0072, 0.0072, 0.0035, 12, 8).translate(x * 0.032, 0, 0.0833))),
    lips: ellipsoid(0.016, 0.004, 0.006, 10, 6),
  };
}
const kit = () => geo("hero", () => {
  const all = buildAll();
  // a disposable handle that frees every nested geometry
  const list = [];
  const walk = (o) => Object.values(o).forEach((v) => (v && v.isBufferGeometry ? list.push(v) : v && typeof v === "object" && walk(v)));
  walk(all);
  all.dispose = () => list.forEach((g) => g.dispose());
  return all;
});

// ------------------------------------------------------------ materials
const MAT = {
  coat: () => mat("hero:coat", () => new THREE.MeshStandardMaterial({ color: "#8a1d1b", roughness: 0.82, bumpMap: detailNoise(), bumpScale: 0.6, side: THREE.DoubleSide })),
  dark: () => mat("hero:dark", () => new THREE.MeshStandardMaterial({ color: "#1d1715", roughness: 0.7, side: THREE.DoubleSide })),
  waistcoat: () => mat("hero:waistcoat", () => new THREE.MeshStandardMaterial({ color: "#6e4b1f", roughness: 0.55, metalness: 0.1, bumpMap: detailNoise(), bumpScale: 0.4 })),
  shirt: () => mat("hero:shirt", () => new THREE.MeshStandardMaterial({ color: "#ece3cf", roughness: 0.92, side: THREE.DoubleSide })),
  trousers: () => mat("hero:trousers", () => new THREE.MeshStandardMaterial({ color: "#6b5843", roughness: 0.9, bumpMap: detailNoise(), bumpScale: 0.5 })),
  leather: () => mat("hero:leather", () => new THREE.MeshStandardMaterial({ color: "#2c1c11", roughness: 0.48, bumpMap: detailNoise(), bumpScale: 0.3 })),
  leatherLight: () => mat("hero:leather2", () => new THREE.MeshStandardMaterial({ color: "#4a2f1a", roughness: 0.55, side: THREE.DoubleSide })),
  belt: () => mat("hero:belt", () => new THREE.MeshStandardMaterial({ color: "#1f140c", roughness: 0.5 })),
  skin: () => mat("hero:skin", () => new THREE.MeshStandardMaterial({ color: "#c68f68", roughness: 0.62 })),
  hair: () => mat("hero:hair", () => new THREE.MeshStandardMaterial({ color: "#2b1d13", roughness: 0.72, bumpMap: detailNoise(), bumpScale: 1.5, side: THREE.DoubleSide })),
  felt: () => mat("hero:felt", () => new THREE.MeshStandardMaterial({ color: "#171210", roughness: 0.88, side: THREE.DoubleSide })),
  eye: () => mat("hero:eye", () => new THREE.MeshStandardMaterial({ color: "#efe9df", roughness: 0.25 })),
  iris: () => mat("hero:iris", () => new THREE.MeshStandardMaterial({ color: "#2b1a0d", roughness: 0.15 })),
  lips: () => mat("hero:lips", () => new THREE.MeshStandardMaterial({ color: "#7e4535", roughness: 0.55 })),
  steel: () => mat("hero:steel", () => new THREE.MeshStandardMaterial({ color: "#e4e9ed", roughness: 0.3, metalness: 0.45, side: THREE.DoubleSide })),
  grip: () => mat("hero:grip", () => new THREE.MeshStandardMaterial({ color: "#2a1a10", roughness: 0.6 })),
};

// ------------------------------------------------------------ animation helpers

/** 2-bone IK in the leg's sagittal plane. Returns thigh (fwd +), knee bend (+), abduction. */
function solveLeg(dy, fz, fx, out) {
  const vy = Math.hypot(dy, fx);
  let d = Math.hypot(vy, fz);
  d = Math.min(d, LEG * 0.9995);
  const line = Math.atan2(fz, vy);
  const ca = (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d);
  const ck = (THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN);
  out.thigh = line + Math.acos(Math.max(-1, Math.min(1, ca)));
  out.knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, ck)));
  out.abd = Math.atan2(fx, dy);
  return out;
}

/** Locomotion target for one foot at gait phase p (0..1). */
function footCycle(p, beta, S, lift, run, out) {
  if (p < beta) {
    const s = p / beta;
    out.u = S * (0.5 - s);
    out.y = 0;
    out.pitch = s < 0.18 ? -0.28 * (1 - s / 0.18) : s > 0.68 ? 0.55 * ((s - 0.68) / 0.32) : 0;
  } else {
    const s = (p - beta) / (1 - beta);
    out.u = S * (-0.5 + (0.5 - 0.5 * Math.cos(Math.PI * s))) - run * 0.16 * Math.sin(Math.PI * Math.min(1, s * 1.3));
    out.y = lift * Math.sin(Math.PI * Math.pow(s, 0.8));
    out.pitch = lerp(0.6, -0.25, ease(s * 1.2));
  }
  // keep the toe / heel on the ground when the foot rolls
  out.y += out.pitch > 0 ? 0.12 * Math.sin(out.pitch) : 0.05 * Math.sin(-out.pitch);
  return out;
}

// ------------------------------------------------------------ sword arm IK
/*
 * Slashes are authored in task space: where the grip is (chest frame, +Z
 * forward, character's right = −X) and where the blade points. Each frame
 * the sword arm is solved toward that target by a warm-started coordinate
 * descent over shoulder XYZ, elbow bend + forearm roll and wrist — so the
 * blade really sweeps through the arc and the arm never flips pose.
 */
const K3 = (hx, hy, hz, dx, dy, dz) => {
  const l = Math.hypot(dx, dy, dz);
  return [hx, hy, hz, dx / l, dy / l, dz / l];
};
const SWORD_KEYS = {
  ready: K3(-0.24, -0.3, 0.2, 0.05, 0.35, 1),
  fWind: K3(-0.42, 0.22, -0.02, -0.35, 0.25, -1),
  fSide: K3(-0.4, 0.16, 0.26, -1, 0.05, 0.15),
  fMid: K3(-0.15, 0.1, 0.48, 0.2, 0.0, 1),
  fEnd: K3(0.22, -0.02, 0.32, 1, -0.1, -0.1),
  bWind: K3(0.2, 0.22, 0.12, 0.8, 0.3, -0.55),
  bSide: K3(0.12, 0.13, 0.42, 0.75, 0.1, 0.65),
  bMid: K3(-0.08, 0.08, 0.5, -0.2, 0.0, 1),
  bEnd: K3(-0.5, -0.02, 0.2, -1, -0.1, -0.2),
  oWind: K3(-0.12, 0.55, -0.05, 0.0, 0.25, -1),
  oUp: K3(-0.12, 0.58, 0.16, 0.0, 1, 0.1),
  oMid: K3(-0.1, 0.25, 0.42, 0.0, 0.6, 0.8),
  oEnd: K3(-0.08, -0.22, 0.48, 0.0, -0.75, 0.65),
  block: K3(-0.05, 0.25, 0.35, 1, 0.25, 0.1),
};
// [u, key] tracks per combo step, plus torso twist / bend through the move
const SWINGS = [
  { keys: [[0, "ready"], [0.22, "fWind"], [0.36, "fSide"], [0.46, "fMid"], [0.62, "fEnd"]], twist: [[0, 0], [0.22, -0.55], [0.46, 0.1], [0.62, 0.6]], bend: [[0, 0.1], [0.22, 0.06], [0.62, 0.2]] },
  { keys: [[0, "fEnd"], [0.2, "bWind"], [0.34, "bSide"], [0.44, "bMid"], [0.62, "bEnd"]], twist: [[0, 0.6], [0.2, 0.5], [0.44, -0.1], [0.62, -0.6]], bend: [[0, 0.2], [0.2, 0.08], [0.62, 0.2]] },
  { keys: [[0, "bEnd"], [0.3, "oWind"], [0.4, "oUp"], [0.48, "oMid"], [0.6, "oEnd"]], twist: [[0, -0.5], [0.3, -0.15], [0.6, 0]], bend: [[0, 0.15], [0.3, -0.18], [0.6, 0.45]] },
];
function track(list, u) {
  if (u <= list[0][0]) return list[0];
  for (let i = 1; i < list.length; i++) {
    if (u <= list[i][0]) return [list[i - 1], list[i], ease((u - list[i - 1][0]) / (list[i][0] - list[i - 1][0]))];
  }
  return list[list.length - 1];
}
const trackNum = (list, u) => {
  const r = track(list, u);
  return r.length === 3 ? lerp(r[0][1], r[1][1], r[2]) : r[1];
};
function swordTarget(k, u, out) {
  const r = track(SWINGS[k].keys, u);
  if (r.length !== 3) {
    out.splice(0, 6, ...SWORD_KEYS[r[1]]);
    return out;
  }
  const A = SWORD_KEYS[r[0][1]];
  const B = SWORD_KEYS[r[1][1]];
  for (let i = 0; i < 6; i++) out[i] = lerp(A[i], B[i], r[2]);
  const l = Math.hypot(out[3], out[4], out[5]) || 1;
  out[3] /= l;
  out[4] /= l;
  out[5] /= l;
  return out;
}

// FK chain mirroring the right arm: chest → shoulder → elbow → wrist → grip
const ARM = (() => {
  const sh = new THREE.Object3D();
  sh.position.set(-0.198, 0.195, -0.012);
  const el = new THREE.Object3D();
  el.position.set(0, -0.29, 0);
  const wr = new THREE.Object3D();
  wr.position.set(0, -0.255, 0);
  const gr = new THREE.Object3D();
  gr.position.set(...GRIP(-1));
  const tp = new THREE.Object3D();
  tp.position.set(0, 0, 0.6);
  sh.add(el);
  el.add(wr);
  wr.add(gr);
  gr.add(tp);
  return { sh, el, wr, gr, tp, h: new THREE.Vector3(), t: new THREE.Vector3(), e: new THREE.Vector3() };
})();
// q = [shoulder x, y, z, elbow bend, forearm roll, wrist x, wrist z]
const ARM_LIM = [
  [-3.1, 1.0],
  [-1.6, 1.6],
  [-1.7, 0.5],
  [-2.3, 0],
  [-1.8, 1.8],
  [-1.2, 1.2],
  [-0.7, 0.7],
];
const ARM_NEUT = [-0.3, 0, -0.15, -0.5, 0, 0.2, 0];
function armCost(q, T, prev) {
  const A = ARM;
  A.sh.rotation.set(q[0], q[1], q[2]);
  A.el.rotation.set(q[3], q[4], 0);
  A.wr.rotation.set(q[5], 0, q[6]);
  A.sh.updateMatrixWorld(true);
  A.h.setFromMatrixPosition(A.gr.matrixWorld);
  A.t.setFromMatrixPosition(A.tp.matrixWorld).sub(A.h).normalize();
  A.e.setFromMatrixPosition(A.el.matrixWorld);
  const dx = A.h.x - T[0];
  const dy = A.h.y - T[1];
  const dz = A.h.z - T[2];
  let c = (dx * dx + dy * dy + dz * dz) * 40 + (1 - (A.t.x * T[3] + A.t.y * T[4] + A.t.z * T[5])) * 1.2;
  for (let i = 0; i < 7; i++) c += 0.004 * (q[i] - ARM_NEUT[i]) ** 2 + 0.03 * (q[i] - prev[i]) ** 2;
  if (A.e.x > -0.05) c += (A.e.x + 0.05) ** 2 * 30; // keep the elbow on its own side
  return c;
}
const _prevQ = new Array(7);
function solveArm(q, T) {
  for (let i = 0; i < 7; i++) _prevQ[i] = q[i];
  let c = armCost(q, T, _prevQ);
  for (const step of [0.16, 0.08, 0.04, 0.02, 0.01]) {
    for (let pass = 0; pass < 2; pass++) {
      let improved = false;
      for (let i = 0; i < 7; i++) {
        const v = q[i];
        for (const d of [step, -step]) {
          q[i] = Math.min(ARM_LIM[i][1], Math.max(ARM_LIM[i][0], v + d));
          const n = armCost(q, T, _prevQ);
          if (n < c) {
            c = n;
            improved = true;
            break;
          }
          q[i] = v;
        }
      }
      if (!improved) break;
    }
  }
  return q;
}

const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ------------------------------------------------------------ component
export function PirateHero({ body }) {
  const K = kit();
  const R = useRef({});
  const S = useRef({ speed: 0, run: 0, gait: 0, phase: 0, lastAnim: null, air: 0, land: 0, grounded: true, airT: 0, yaw: body.yaw, yawRate: 0, dx: 0, dz: 1, blink: 0, nextBlink: 2.5, armQ: null, armT: new Array(6).fill(0), deadT: 0, w: { attack: 0, block: 0, dig: 0, open: 0, hurt: 0 } });
  const set = (k) => (el) => (R.current[k] = el);

  useFrame(({ clock }, rawDt) => {
    const P = R.current;
    if (!P.root || !P.pelvis) return;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const t = clock.elapsedTime;
    const s = S.current;
    const st = body.state;
    P.root.position.set(body.x, body.y, body.z);
    P.root.rotation.y = body.yaw;

    // ---- locomotion signals
    const spd = body.speed || 0;
    s.speed += (spd - s.speed) * Math.min(1, dt * 10);
    s.run += (clamp01((s.speed - 2.8) / 3.4) - s.run) * Math.min(1, dt * 6);
    s.gait += (clamp01(s.speed / 1.1) - s.gait) * Math.min(1, dt * 8);
    const run = s.run;
    if (spd > 0.25) {
      const c = Math.cos(body.yaw);
      const sn = Math.sin(body.yaw);
      const lx = (body.vx || 0) * c - (body.vz || 0) * sn;
      const lz = (body.vx || 0) * sn + (body.vz || 0) * c;
      const l = Math.hypot(lx, lz) || 1;
      s.dx += (lx / l - s.dx) * Math.min(1, dt * 8);
      s.dz += (lz / l - s.dz) * Math.min(1, dt * 8);
    }
    const dl = Math.hypot(s.dx, s.dz) || 1;
    const dx = s.dx / dl;
    const dz = s.dz / dl;
    const anim = body.moveAnim ?? 0;
    let moved = s.lastAnim == null ? 0 : anim - s.lastAnim;
    if (moved < 0 || moved > 1.5) moved = 0;
    s.lastAnim = anim;
    const cycle = lerp(1.3, 2.3, run) * lerp(0.5, 1, s.gait);
    s.phase = (s.phase + moved / cycle) % 1;
    const yr = wrapA(body.yaw - s.yaw) / Math.max(dt, 1e-3);
    s.yaw = body.yaw;
    s.yawRate += (yr - s.yawRate) * Math.min(1, dt * 6);

    // airborne / landing
    const grounded = body.grounded !== false;
    if (!grounded) s.airT += dt;
    if (grounded && !s.grounded && s.airT > 0.12) s.land = Math.min(1, 0.4 + s.airT * 1.2);
    if (grounded) s.airT = 0;
    s.grounded = grounded;
    s.air += ((grounded ? 0 : 1) - s.air) * Math.min(1, dt * 10);
    s.land = Math.max(0, s.land - dt * 3.2);
    s.deadT = st === "dead" ? s.deadT + dt : 0;

    // smoothed state weights so poses blend rather than snap
    const W = s.w;
    const blend = (k, on, rate = 14) => (W[k] += ((on ? 1 : 0) - W[k]) * Math.min(1, dt * rate));
    blend("attack", st === "attack", 30);
    blend("block", !!body.blocking && st !== "attack", 16);
    blend("dig", st === "dig", 10);
    blend("open", st === "open", 10);
    blend("hurt", st === "hurt", 20);

    // ---- gait → feet
    let g = s.gait * (1 - 0.65 * W.attack) * (1 - W.dig) * (1 - W.open);
    if (st === "dodge" || st === "dead") g = 0;
    const beta = lerp(0.6, 0.34, run);
    const Sd = cycle * beta;
    const lift = lerp(0.1, 0.27, run) * g;
    const fL = footCycle(s.phase, beta, Sd * g, lift, run, {});
    const fR = footCycle((s.phase + 0.5) % 1, beta, Sd * g, lift, run, {});
    fL.pitch *= g;
    fR.pitch *= g;
    // stance offsets (idle / combat / work), blended in as the gait fades
    const idle = 1 - g;
    let stLz = 0.045 * idle + 0.2 * W.attack + 0.11 * W.block + 0.15 * W.dig + 0.06 * W.open;
    let stRz = -0.035 * idle - 0.18 * W.attack - 0.12 * W.block - 0.1 * W.dig;
    const wide = 0.012 * idle + 0.035 * W.block + 0.03 * W.attack + 0.025 * W.dig;
    const footL = { x: HIP_X + wide + dx * fL.u, y: fL.y, z: dz * fL.u + stLz, pitch: fL.pitch };
    const footR = { x: -HIP_X - wide + dx * fR.u, y: fR.y, z: dz * fR.u + stRz, pitch: fR.pitch };

    // ---- pelvis height: desired, limited by what both legs can reach
    const breath = Math.sin(t * 1.7);
    let want = STAND_Y - 0.035 * run - 0.012 * s.gait + 0.004 * breath * idle;
    want -= 0.13 * s.land + 0.07 * W.attack + 0.06 * W.block + 0.14 * W.dig + 0.12 * W.open + 0.04 * W.hurt;
    const reach = (f, hx) => ANKLE_H + f.y + Math.sqrt(Math.max(0, (LEG * 0.992) ** 2 - f.z * f.z - (f.x - hx) ** 2));
    let hipJ = Math.min(want - HIP_DROP, reach(footL, HIP_X), reach(footR, -HIP_X));
    if (s.air > 0.01) hipJ = lerp(hipJ, want - HIP_DROP, s.air);
    let pelvisY = hipJ + HIP_DROP;

    // ---- legs by IK
    const ikL = solveLeg(hipJ - ANKLE_H - footL.y, footL.z, footL.x - HIP_X, {});
    const ikR = solveLeg(hipJ - ANKLE_H - footR.y, footR.z, footR.x + HIP_X, {});
    let thL = ikL.thigh;
    let knL = ikL.knee;
    let thR = ikR.thigh;
    let knR = ikR.knee;
    let ftL = thL - knL + footL.pitch;
    let ftR = thR - knR + footR.pitch;
    if (s.air > 0.01) {
      const rise = (body.vy || 0) > 0 ? 1 : 0.6;
      const a = s.air;
      thL = lerp(thL, 0.95 * rise, a);
      knL = lerp(knL, 1.35, a);
      thR = lerp(thR, -0.25, a);
      knR = lerp(knR, 0.75, a);
      ftL = lerp(ftL, -0.1, a);
      ftR = lerp(ftR, 0.5, a);
    }

    // ---- torso / arms defaults (locomotion)
    const ph = s.phase * TAU;
    const A = g * (0.32 + run * 0.55);
    let pelvisYaw = -0.13 * g * (1 + run * 0.4) * Math.cos(ph);
    let pelvisRoll = 0.055 * g * (1 - run * 0.5) * Math.cos(ph - beta * Math.PI);
    let pelvisX = 0.018 * g * (1 - run) * Math.cos(ph - beta * Math.PI) + 0.012 * idle * Math.sin(t * 0.45);
    let bend = 0.04 + run * 0.2 + 0.18 * s.land + 0.01 * breath * idle;
    let twist = 0;
    let armLx = A * Math.cos(ph) + 0.06 * idle;
    let armRx = -A * 0.7 * Math.cos(ph) - 0.12;
    let armRy = 0;
    let armLz = 0.13 + run * 0.08 + 0.02 * breath * idle;
    let armRz = -0.15 - run * 0.06;
    let elbL = -(0.22 + run * 1.05) - Math.max(0, -armLx) * 0.6;
    let elbR = -(0.38 + run * 0.85) - Math.max(0, -armRx) * 0.4;
    let wristL = 0.05;
    let wristR = 0.8 - run * 0.35;
    let headYaw = 0.22 * idle * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    let headPitch = 0.04 * idle * Math.sin(t * 0.23);
    let tiltX = 0;
    let roll = Math.max(-0.22, Math.min(0.22, -s.yawRate * s.speed * 0.02));
    let pivotY = 0.9;
    let lift2 = 0;
    let shovel = false;
    let leftFist = false;

    if (s.air > 0.01) {
      armLx = lerp(armLx, -0.7, s.air);
      armLz = lerp(armLz, 0.75, s.air);
      armRz = lerp(armRz, -0.55, s.air);
      armRx = lerp(armRx, -0.5, s.air);
      elbL = lerp(elbL, -0.6, s.air);
      bend = lerp(bend, 0.12, s.air);
    }

    // ---- states
    let rollR = 0;
    let wristRz = 0;
    if (W.attack > 0.01) {
      const k = Math.min(2, body.combo || 0);
      const u = st === "attack" ? Math.min(1, body.stateT / ATTACKS[k].dur) : 1;
      const w = W.attack;
      const tw = trackNum(SWINGS[k].twist, u);
      if (st === "attack") swordTarget(k, u, s.armT);
      twist += tw * w;
      bend = lerp(bend, trackNum(SWINGS[k].bend, u), w);
      armLx = lerp(armLx, -0.45, w);
      armLz = lerp(armLz, 0.55, w);
      elbL = lerp(elbL, -0.95, w);
      leftFist = w > 0.5;
      headYaw = lerp(headYaw, -tw * 0.55, w);
    }
    if (W.block > 0.01) {
      const w = W.block;
      if (st !== "attack" && body.blocking) s.armT.splice(0, 6, ...SWORD_KEYS.block);
      armLx = lerp(armLx, -0.85, w);
      armLz = lerp(armLz, 0.45, w);
      elbL = lerp(elbL, -1.25, w);
      bend = lerp(bend, 0.16, w);
      twist += 0.15 * w;
      leftFist = leftFist || w > 0.5;
    }
    // sword arm: solve toward the swing / guard target and blend it in
    const ikW = Math.max(W.attack, W.block);
    if (ikW > 0.01 && st !== "dodge" && st !== "dead") {
      if (!s.armQ) s.armQ = [armRx, armRy, armRz, elbR, 0, wristR, 0];
      solveArm(s.armQ, s.armT);
      const q = s.armQ;
      armRx = lerp(armRx, q[0], ikW);
      armRy = lerp(armRy, q[1], ikW);
      armRz = lerp(armRz, q[2], ikW);
      elbR = lerp(elbR, q[3], ikW);
      rollR = q[4] * ikW;
      wristR = lerp(wristR, q[5], ikW);
      wristRz = q[6] * ikW;
    } else s.armQ = null;
    if (W.dig > 0.01) {
      const w = W.dig;
      const c = Math.sin(body.stateT * 7);
      shovel = st === "dig";
      leftFist = true;
      bend = lerp(bend, 0.45 + c * 0.15, w);
      armLx = lerp(armLx, -1.0 + c * 0.3, w);
      armRx = lerp(armRx, -1.0 + c * 0.3, w);
      armLz = lerp(armLz, -0.12, w);
      armRz = lerp(armRz, 0.14, w);
      elbL = lerp(elbL, -0.5, w);
      elbR = lerp(elbR, -0.5, w);
      wristR = lerp(wristR, 0, w);
      pelvisY -= 0.03 * c * w;
    }
    if (W.open > 0.01) {
      const w = W.open;
      const k = Math.sin(Math.min(1, body.stateT / 0.6) * Math.PI);
      bend = lerp(bend, 0.15 + 0.4 * k, w);
      armLx = lerp(armLx, -1.0, w);
      armRx = lerp(armRx, -1.0, w);
      armLz = lerp(armLz, 0.25, w);
      armRz = lerp(armRz, -0.25, w);
      elbL = lerp(elbL, -0.4, w);
      elbR = lerp(elbR, -0.4, w);
    }
    if (W.hurt > 0.01) {
      const w = W.hurt;
      bend = lerp(bend, -0.32, w);
      armLx = lerp(armLx, 0.3, w);
      armRx = lerp(armRx, 0.25, w);
      armLz = lerp(armLz, 0.6, w);
      headPitch = lerp(headPitch, -0.3, w);
    }
    if (st === "dodge") {
      // forward roll around the body's centre
      const u = Math.min(1, body.stateT / 0.45);
      const tuck = Math.pow(Math.sin(u * Math.PI), 0.6);
      tiltX = ease(u) * TAU;
      pivotY = 0.6;
      pelvisY = lerp(pelvisY, 0.62, tuck);
      thL = lerp(thL, 1.75, tuck);
      thR = lerp(thR, 1.6, tuck);
      knL = lerp(knL, 2.2, tuck);
      knR = lerp(knR, 2.1, tuck);
      ftL = lerp(ftL, 0.4, tuck);
      ftR = lerp(ftR, 0.4, tuck);
      bend = lerp(bend, 0.95, tuck);
      armLx = lerp(armLx, -1.3, tuck);
      armRx = lerp(armRx, -1.1, tuck);
      elbL = lerp(elbL, -1.4, tuck);
      elbR = lerp(elbR, -1.3, tuck);
      headPitch = lerp(headPitch, 0.65, tuck);
      roll = 0;
    } else if (st === "dead") {
      // own timer: the engine stops ticking the pirate once the run is lost
      const u = Math.min(1, s.deadT / 0.9);
      const e = ease(u);
      tiltX = -e * 1.48;
      pivotY = 0;
      lift2 = 0.13 * e;
      armLz = lerp(armLz, 1.25, e);
      armRz = lerp(armRz, -1.2, e);
      armLx = lerp(armLx, -0.2, e);
      elbL = lerp(elbL, -0.3, e);
      thL = lerp(thL, 0.15, e);
      knL = lerp(knL, 0.35, e);
      thR = lerp(thR, 0.0, e);
      knR = lerp(knR, 0.1, e);
      headYaw = lerp(headYaw, 0.5, e);
      bend = lerp(bend, 0, e);
      roll = 0;
    }

    // blink
    s.nextBlink -= dt;
    if (s.nextBlink <= 0) {
      s.blink = 0.14;
      s.nextBlink = 2 + Math.random() * 3.5;
    }
    s.blink = Math.max(0, s.blink - dt);
    const eyeOpen = s.blink > 0 ? Math.max(0.08, Math.abs(s.blink - 0.07) / 0.07) : 1;

    // ---- apply
    P.tilt.position.y = pivotY + lift2;
    P.tilt.rotation.set(tiltX, 0, roll);
    P.inner.position.y = -pivotY;
    P.pelvis.position.set(pelvisX, pelvisY, 0);
    P.pelvis.rotation.set(0, pelvisYaw + twist * 0.25, pelvisRoll);
    P.spine.rotation.set(bend * 0.55, twist * 0.3, -pelvisRoll * 0.7);
    P.chest.rotation.set(bend * 0.45, -pelvisYaw * 1.6 + twist * 0.45, -pelvisRoll * 0.3);
    const br = 1 + 0.012 * breath * (0.4 + idle * 0.6);
    P.torso.scale.set(br, 1, br);
    P.head.rotation.set(-bend * 0.55 + headPitch, -(pelvisYaw * -0.6 + twist) * 0.6 + headYaw, -pelvisRoll * 0.4);
    P.legL.rotation.set(-thL, 0, ikL.abd * (1 - s.air));
    P.legR.rotation.set(-thR, 0, ikR.abd * (1 - s.air));
    P.kneeL.rotation.x = knL;
    P.kneeR.rotation.x = knR;
    P.footL.rotation.x = ftL;
    P.footR.rotation.x = ftR;
    P.armL.rotation.set(armLx, 0, armLz);
    P.armR.rotation.set(armRx, armRy, armRz);
    P.elbowL.rotation.x = elbL;
    P.elbowR.rotation.set(elbR, rollR, 0);
    P.wristL.rotation.set(wristL, 0, 0.08);
    P.wristR.rotation.set(wristR, 0, wristRz);
    P.eyes.scale.y = eyeOpen;
    P.sword.visible = !shovel;
    P.shovel.visible = shovel;
    P.handLopen.visible = !leftFist;
    P.handLfist.visible = leftFist;

    // ---- secondary motion: coat tails + hair
    const flare = Math.min(0.55, run * 0.35 + s.speed * 0.02 + s.air * 0.35 + (st === "dodge" ? 0.4 : 0)) + Math.sin(t * 11) * 0.025 * run;
    const frontFollow = (th) => -Math.max(0, th) * 0.85 - 0.02;
    const backFollow = (th) => Math.max(0, -th) * 0.7 + flare;
    P.skFL.rotation.x = frontFollow(thL);
    P.skFR.rotation.x = frontFollow(thR);
    P.skBL.rotation.x = backFollow(thL);
    P.skBR.rotation.x = backFollow(thR);
    P.skFL.rotation.z = P.skBL.rotation.z = Math.max(0, ikL.abd) * 0.8;
    P.skFR.rotation.z = P.skBR.rotation.z = Math.min(0, ikR.abd) * 0.8;
    P.hairHang.rotation.x = Math.min(0.5, flare * 0.6 + Math.max(0, -bend) * 0.3);
  });

  const sh = (g, m, extra) => <mesh geometry={g} material={m} castShadow {...extra} />;
  const pl = (g, m, extra) => <mesh geometry={g} material={m} {...extra} />;
  const leg = (side) => {
    const L = side === "L";
    return (
      <group ref={set(`leg${side}`)} position={[L ? HIP_X : -HIP_X, -HIP_DROP, 0]}>
        {sh(K.leg.thigh, MAT.trousers())}
        <group ref={set(`knee${side}`)} position={[0, -THIGH, 0]}>
          {pl(K.leg.knee, MAT.trousers())}
          {sh(K.leg.boot, MAT.leather())}
          {pl(K.leg.cuff, MAT.leatherLight())}
          <group ref={set(`foot${side}`)} position={[0, -SHIN, 0]}>
            {sh(K.leg.foot, MAT.leather())}
            {pl(K.leg.heelSole, MAT.belt())}
          </group>
        </group>
      </group>
    );
  };
  const arm = (side) => {
    const L = side === "L";
    const sx = L ? 1 : -1;
    return (
      <group ref={set(`arm${side}`)} position={[sx * 0.198, 0.195, -0.012]}>
        <group scale={[sx, 1, 1]}>
          {sh(K.arm.upper, MAT.coat())}
        </group>
        <group ref={set(`elbow${side}`)} position={[0, -0.29, 0]}>
          <group scale={[sx, 1, 1]}>
            {sh(K.arm.fore, MAT.coat())}
            {pl(K.arm.cuff, MAT.dark())}
            {pl(K.arm.cuffTrim, M.brass())}
            {pl(K.arm.lace, MAT.shirt())}
          </group>
          <group ref={set(`wrist${side}`)} position={[0, -0.255, 0]}>
            {L ? (
              <>
                {pl(K.hand.Lopen, MAT.skin(), { ref: set("handLopen") })}
                {pl(K.hand.Lfist, MAT.skin(), { ref: set("handLfist"), visible: false })}
              </>
            ) : (
              <>
                {pl(K.hand.Rfist, MAT.skin())}
                <group ref={set("sword")} position={GRIP(-1)}>
                  {sh(K.sword.blade, MAT.steel())}
                  {pl(K.sword.grip, MAT.grip())}
                  {pl(K.sword.brass, M.brass())}
                </group>
                <group ref={set("shovel")} position={GRIP(-1)} rotation={[1.05, 0, 0]} visible={false}>
                  {sh(K.shovel.wood, M.wood())}
                  {sh(K.shovel.iron, M.iron())}
                </group>
              </>
            )}
          </group>
        </group>
      </group>
    );
  };
  const skirt = (k) => (
    <group ref={set(`sk${k}`)} position={[0, 0.07, 0]}>
      {sh(K.skirt[k].panel, MAT.coat())}
      {pl(K.skirt[k].hem, M.brass())}
    </group>
  );

  return (
    <group ref={set("root")} name="pirateHero">
      <group ref={set("tilt")}>
        <group ref={set("inner")}>
          <group ref={set("pelvis")} position={[0, STAND_Y, 0]}>
            {sh(K.pelvis.hips, MAT.trousers())}
            {pl(K.pelvis.belt, MAT.belt())}
            {pl(K.pelvis.buckle, M.brass())}
            {pl(K.pelvis.pistolWood, M.darkWood())}
            {pl(K.pelvis.pistolMetal, M.iron())}
            {pl(K.pelvis.pouch, MAT.leatherLight())}
            {skirt("FL")}
            {skirt("BL")}
            {skirt("FR")}
            {skirt("BR")}
            {leg("L")}
            {leg("R")}
            <group ref={set("spine")} position={[0, 0.06, 0]}>
              <group ref={set("chest")} position={[0, 0.2, 0]}>
                <group ref={set("torso")}>
                  {sh(K.chest.coat, MAT.coat())}
                  {pl(K.chest.waistcoat, MAT.waistcoat())}
                  {pl(K.chest.shirt, MAT.shirt())}
                  {pl(K.chest.lapels, MAT.dark())}
                  {pl(K.chest.pipe, M.brass())}
                  {pl(K.chest.baldric, MAT.belt())}
                </group>
                {arm("L")}
                {arm("R")}
                <group position={[0, 0.255, 0.0]}>
                  {pl(K.chest.neck, MAT.skin())}
                  <group ref={set("head")} position={[0, 0.07, 0.012]} scale={1.06}>
                    {sh(K.head, MAT.skin())}
                    {sh(K.hair.main, MAT.hair())}
                    {pl(K.lips, MAT.lips(), { position: [0, 0.04, 0.091] })}
                    <group ref={set("eyes")} position={[0, 0.11, 0]}>
                      {pl(K.eyes, MAT.eye())}
                      {pl(K.irises, MAT.iris())}
                    </group>
                    <group ref={set("hairHang")} position={HANG_PIVOT}>
                      {sh(K.hair.hang, MAT.hair())}
                    </group>
                    <group position={[0, 0.152, -0.004]} rotation={[0.06, 0, 0]}>
                      {sh(K.hat.felt, MAT.felt())}
                      {pl(K.hat.trim, M.brass())}
                      {pl(K.hat.band, MAT.belt())}
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} material={M.shadow()} renderOrder={1}>
        <circleGeometry args={[0.45, 16]} />
      </mesh>
    </group>
  );
}

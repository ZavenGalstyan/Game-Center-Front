/**
 * Police Escape 3D — procedural cars (original designs, no assets).
 *
 * Each body is an extruded SIDE SILHOUETTE with wheel-arch cut-outs and
 * bevelled edges, then shaped in plan (tapered nose and tail, tucked sills)
 * so it doesn't read as a slab. The glasshouse gets painted window frames
 * with A / B / C pillars, lights sit flush in the bodywork with dark
 * housings, the wheels have rounded tyres, multi-spoke alloys, brake discs
 * and calipers inside dark wheel-well liners.
 *
 * Performance: every body variant is built ONCE and cached; each car only
 * adds meshes that share the cached geometry and the shared materials
 * (paint per colour). Parts are merged by material (a handful of draw calls
 * per car); wheels stay separate so they spin and steer, the body group
 * takes suspension squat, lean and landing compression.
 * disposeCarMaterials() (game unmount) frees the cache.
 *
 * Orientation: front toward +Z, left = +X, ground at y = 0.
 *
 * Variants (opts): police (black / white livery, push bar, door decals,
 * flashing red / blue lightbar with glow sprites) and civilian bodies (no
 * wing, no sport exhaust; a taxi gets a roof sign).
 *
 *   update(st, dt)  st = { speed, steer, wheelSpin, compress, lean, pitchA,
 *                          braking, nitro, boost, air, headlights }
 */
import * as THREE from "three";
import { mergeGeometries as mergeRaw } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function mergeGeometries(list) {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k);
    if (!n.attributes.normal) n.computeVertexNormals();
    return n;
  });
  const out = mergeRaw(flat, false);
  for (const g of flat) g.dispose();
  for (const g of list) g.dispose();
  return out;
}

/* x runs rear (−L/2) → front (+L/2) in each 2D profile. `body` = top contour
 * of the lower body from rear to front; `cabin` = glasshouse from rear base
 * over the roof to the windscreen base. nose / tail = plan-view taper of the
 * body ends; bp = B-pillar position (x); extras pick signature details. */
const STYLES = {
  coupe: {
    L: 4.4, W: 2.0, r: 0.38, tw: 0.36, wb: 2.66, ground: 0.26, inset: 0.1, taper: 0.26, nose: 0.16, tail: 0.08, bp: -0.75,
    body: [[-2.2, 0.4], [-2.23, 0.76], [-2.1, 0.9], [-1.55, 0.92], [0.55, 0.86], [1.55, 0.76], [2.12, 0.6], [2.2, 0.4]],
    cabin: [[-1.85, 0.9], [-1.15, 1.16], [-0.5, 1.28], [0.15, 1.27], [0.95, 0.86]],
    head: { y: 0.66, x: 0.66, w: 0.46, h: 0.1 }, tl: { y: 0.8, x: 0.62, w: 0.46, h: 0.11, bar: false },
    wing: { y: 0.36, z: -1.92, w: 1.86 }, hoodStripes: true, spokes: 5, intakes: true,
  },
  hatch: {
    L: 4.05, W: 1.96, r: 0.37, tw: 0.36, wb: 2.5, ground: 0.27, inset: 0.1, taper: 0.22, nose: 0.14, tail: 0.06, bp: -0.45,
    body: [[-2.02, 0.4], [-2.05, 0.8], [-1.96, 0.96], [-1.45, 0.98], [0.9, 0.92], [1.6, 0.8], [2.0, 0.64], [2.03, 0.4]],
    cabin: [[-1.9, 0.96], [-1.8, 1.26], [-1.45, 1.38], [0.15, 1.38], [1.0, 0.92]],
    head: { y: 0.72, x: 0.62, w: 0.4, h: 0.12 }, tl: { y: 0.92, x: 0.6, w: 0.3, h: 0.2, bar: false },
    wing: { y: 0.46, z: -1.7, w: 1.6, roof: true }, hoodStripes: false, spokes: 6, fog: true, roofVent: true,
  },
  wedge: {
    L: 4.45, W: 2.02, r: 0.37, tw: 0.38, wb: 2.68, ground: 0.22, inset: 0.1, taper: 0.3, nose: 0.2, tail: 0.07, bp: -0.55,
    body: [[-2.22, 0.36], [-2.24, 0.78], [-2.12, 0.88], [-1.2, 0.88], [0.2, 0.82], [1.3, 0.68], [2.02, 0.5], [2.24, 0.42], [2.24, 0.3]],
    cabin: [[-1.35, 0.86], [-0.8, 1.12], [-0.3, 1.16], [0.35, 1.13], [1.2, 0.78]],
    head: { y: 0.55, x: 0.7, w: 0.5, h: 0.06 }, tl: { y: 0.78, x: 0, w: 1.86, h: 0.07, bar: true },
    wing: { y: 0.42, z: -1.95, w: 1.9 }, hoodStripes: false, spokes: 5, intakes: true, louvers: true,
  },
  muscle: {
    L: 4.65, W: 2.1, r: 0.42, tw: 0.42, wb: 2.84, ground: 0.3, inset: 0.08, taper: 0.18, nose: 0.06, tail: 0.04, bp: -0.75,
    body: [[-2.32, 0.46], [-2.35, 0.86], [-2.25, 1.0], [-1.6, 1.02], [0.6, 1.0], [1.7, 0.96], [2.3, 0.84], [2.35, 0.46]],
    cabin: [[-1.7, 1.0], [-1.1, 1.36], [-0.55, 1.42], [0.2, 1.42], [0.85, 1.0]],
    head: { y: 0.78, x: 0.7, w: 0.42, h: 0.14 }, tl: { y: 0.88, x: 0, w: 1.9, h: 0.1, bar: true },
    wing: { y: 0.3, z: -2.0, w: 1.9 }, hoodStripes: true, scoop: true, spokes: 8, chromeBumpers: true,
  },
  hyper: {
    L: 4.7, W: 2.06, r: 0.37, tw: 0.4, wb: 2.78, ground: 0.2, inset: 0.08, taper: 0.34, nose: 0.22, tail: 0.1, bp: -0.4,
    body: [[-2.33, 0.34], [-2.35, 0.82], [-2.18, 0.9], [-1.1, 0.88], [-0.2, 0.8], [1.2, 0.64], [2.08, 0.48], [2.35, 0.4], [2.35, 0.28]],
    cabin: [[-1.25, 0.82], [-0.7, 1.05], [-0.2, 1.11], [0.35, 1.08], [1.18, 0.72]],
    head: { y: 0.5, x: 0.74, w: 0.44, h: 0.06 }, tl: { y: 0.8, x: 0, w: 1.9, h: 0.06, bar: true },
    wing: { y: 0.5, z: -2.05, w: 1.96 }, hoodStripes: false, fin: true, spokes: 10, intakes: true, centreExhaust: true, louvers: true,
  },
  /* grand-touring hypercar: long hood, set-back cabin, swan-neck wing */
  gt: {
    L: 4.8, W: 2.1, r: 0.39, tw: 0.42, wb: 2.86, ground: 0.2, inset: 0.08, taper: 0.3, nose: 0.2, tail: 0.1, bp: -0.95,
    body: [[-2.38, 0.36], [-2.4, 0.84], [-2.26, 0.94], [-1.5, 0.95], [-0.6, 0.9], [0.4, 0.83], [1.5, 0.7], [2.2, 0.52], [2.4, 0.42], [2.4, 0.3]],
    cabin: [[-1.65, 0.93], [-1.05, 1.13], [-0.5, 1.18], [0.0, 1.16], [0.7, 0.85]],
    head: { y: 0.57, x: 0.74, w: 0.5, h: 0.06 }, tl: { y: 0.86, x: 0, w: 1.96, h: 0.06, bar: true },
    wing: { y: 0.5, z: -2.0, w: 2.04, swan: true }, hoodStripes: false, spokes: 10, intakes: true, canards: true, quadExhaust: true, hoodVents: true,
  },
  /* civilians + police */
  sedan: {
    L: 4.5, W: 1.9, r: 0.35, tw: 0.3, wb: 2.74, ground: 0.27, inset: 0.12, taper: 0.16, nose: 0.1, tail: 0.06, bp: -0.35,
    body: [[-2.23, 0.42], [-2.25, 0.78], [-2.15, 1.0], [-1.3, 1.02], [0.95, 0.98], [1.8, 0.88], [2.23, 0.74], [2.25, 0.42]],
    cabin: [[-1.5, 1.0], [-1.05, 1.38], [-0.62, 1.46], [0.45, 1.46], [1.05, 0.98]],
    head: { y: 0.8, x: 0.6, w: 0.38, h: 0.13 }, tl: { y: 0.9, x: 0.58, w: 0.38, h: 0.14, bar: false },
    wing: null, civilian: true, spokes: 5,
  },
  compact: {
    L: 3.85, W: 1.78, r: 0.32, tw: 0.28, wb: 2.42, ground: 0.27, inset: 0.12, taper: 0.14, nose: 0.1, tail: 0.05, bp: -0.55,
    body: [[-1.92, 0.42], [-1.94, 0.8], [-1.87, 0.98], [0.8, 0.94], [1.5, 0.84], [1.9, 0.7], [1.92, 0.42]],
    cabin: [[-1.84, 0.96], [-1.76, 1.4], [-1.42, 1.5], [0.2, 1.5], [0.95, 0.94]],
    head: { y: 0.76, x: 0.56, w: 0.32, h: 0.13 }, tl: { y: 0.98, x: 0.62, w: 0.22, h: 0.26, bar: false },
    wing: null, civilian: true, spokes: 4,
  },
  suv: {
    L: 4.75, W: 1.98, r: 0.41, tw: 0.32, wb: 2.86, ground: 0.4, inset: 0.12, taper: 0.12, nose: 0.08, tail: 0.04, bp: -0.75,
    body: [[-2.36, 0.56], [-2.38, 0.96], [-2.32, 1.18], [1.0, 1.16], [1.92, 1.08], [2.35, 0.94], [2.38, 0.56]],
    cabin: [[-2.28, 1.16], [-2.2, 1.74], [-1.92, 1.82], [0.4, 1.82], [1.16, 1.16]],
    head: { y: 1.0, x: 0.62, w: 0.38, h: 0.14 }, tl: { y: 1.16, x: 0.7, w: 0.2, h: 0.32, bar: false },
    wing: null, civilian: true, spokes: 6, roofRails: true, cladding: true,
  },
  van: {
    L: 5.1, W: 2.0, r: 0.38, tw: 0.3, wb: 3.2, ground: 0.36, inset: 0.12, taper: 0.06, nose: 0.06, tail: 0.02, bp: 0.6,
    body: [[-2.53, 0.5], [-2.55, 1.2], [-2.5, 1.3], [1.5, 1.28], [2.3, 1.08], [2.55, 0.92], [2.55, 0.5]],
    cabin: [[-2.5, 1.28], [-2.48, 2.1], [-2.3, 2.14], [1.1, 2.14], [1.72, 1.28]],
    head: { y: 0.98, x: 0.68, w: 0.36, h: 0.16 }, tl: { y: 1.1, x: 0.82, w: 0.16, h: 0.42, bar: false },
    wing: null, civilian: true, solidCabin: true, spokes: 4,
  },
};

/* ---------- 2D helpers ------------------------------------------------------------------- */

function profileShape(st, contour, withArches) {
  const half = st.L / 2;
  const s = new THREE.Shape();
  const ar = st.r + 0.08;
  const yc = st.r;
  const xf = st.wb / 2;
  const xr = -st.wb / 2;
  const yb = st.ground;
  const first = contour[contour.length - 1];
  if (withArches) {
    s.moveTo(first[0] - 0.04, yb);
    s.lineTo(xf + ar, yb);
    s.lineTo(xf + ar, yc);
    s.absarc(xf, yc, ar, 0, Math.PI, false);
    s.lineTo(xf - ar, yb);
    s.lineTo(xr + ar, yb);
    s.lineTo(xr + ar, yc);
    s.absarc(xr, yc, ar, 0, Math.PI, false);
    s.lineTo(xr - ar, yb);
    s.lineTo(-half + 0.04, yb);
  } else {
    s.moveTo(contour[contour.length - 1][0], contour[contour.length - 1][1]);
    s.lineTo(contour[0][0], contour[0][1]);
  }
  for (const [x, y] of contour) s.lineTo(x, y);
  s.closePath();
  return s;
}

/** Inward offset of a convex polygon (counter-clockwise or clockwise). */
function offsetPoly(pts, d) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    area += x0 * y1 - x1 * y0;
  }
  const sgn = area > 0 ? 1 : -1;
  const lines = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * sgn;
    const ny = (dx / len) * sgn;
    return { px: p[0] + nx * d, py: p[1] + ny * d, dx, dy };
  });
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const a = lines[(i + lines.length - 1) % lines.length];
    const b = lines[i];
    const den = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(den) < 1e-6) {
      out.push([b.px, b.py]);
      continue;
    }
    const t = ((b.px - a.px) * b.dy - (b.py - a.py) * b.dx) / den;
    out.push([a.px + a.dx * t, a.py + a.dy * t]);
  }
  return out;
}

/** Keep the part of a polygon with sign * (x - x0) >= 0. */
function clipX(pts, x0, sign) {
  const out = [];
  const inside = (p) => sign * (p[0] - x0) >= 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) {
      const t = (x0 - a[0]) / (b[0] - a[0]);
      out.push([x0, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** Extrude a side profile across the width, centre it, front → +Z. */
function extrude(shape, width, bevel, curveSegments = 10) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

function taper(g, fromY, toY, amount) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y <= fromY) continue;
    const k = Math.min(1, (y - fromY) / Math.max(0.01, toY - fromY));
    p.setX(i, p.getX(i) * (1 - amount * k));
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/** Plan-view width factor at length position z (1 mid-body, < 1 at the ends). */
function planK(st, z) {
  const half = st.L / 2;
  const zf = st.wb / 2 + st.r * 0.6;
  const zr = -st.wb / 2 - st.r * 0.6;
  if (z > zf) return 1 - (st.nose || 0) * Math.pow(Math.min(1, (z - zf) / (half - zf)), 2);
  if (z < zr) return 1 - (st.tail || 0) * Math.pow(Math.min(1, (zr - z) / (zr + half)), 2);
  return 1;
}

/** Shape the lower body in plan: tapered ends + tucked-in sills. */
function shapeBody(g, st) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const tuck = y < st.ground + 0.12 ? 0.975 : 1;
    p.setX(i, p.getX(i) * planK(st, p.getZ(i)) * tuck);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// the extruded body's profile faces sit this far outside the 2D contour (bevel)
const BEV = 0.064;

const box = (w, h, d, x, y, z) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
};

/** Body height of the lower-body contour at a given length position. */
function bodyTopAt(st, x) {
  const c = st.body;
  for (let i = 0; i < c.length - 1; i++) {
    const [x0, y0] = c[i];
    const [x1, y1] = c[i + 1];
    if (x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && x1 !== x0) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return c[c.length - 1][1];
}

/** Where the front (dir 1) or rear (dir −1) face of the body is at height y:
 *  { z, ang } — ang tilts a flat part so it lies on that face. */
function faceAt(st, y, dir) {
  const c = st.body;
  let best = null;
  for (let i = 0; i < c.length - 1; i++) {
    const [x0, y0] = c[i];
    const [x1, y1] = c[i + 1];
    if (y < Math.min(y0, y1) || y > Math.max(y0, y1) || y0 === y1) continue;
    const z = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    if (best == null || z * dir > best.z * dir) {
      // outward normal in (z, y), tilted up where the face is raked
      const hi = y0 > y1 ? [x0, y0] : [x1, y1];
      const lo = y0 > y1 ? [x1, y1] : [x0, y0];
      const nz = (hi[1] - lo[1]) * dir;
      const ny = (lo[0] - hi[0]) * dir;
      best = { z, ang: Math.atan2(-ny, Math.abs(nz)) * dir };
    }
  }
  return best || { z: (st.L / 2) * dir, ang: 0 };
}

/** A flat lamp / panel lying on the front or rear face. */
function onFace(st, w, h, d, x, y, dir, out = 0) {
  const f = faceAt(st, y, dir);
  const g = new THREE.BoxGeometry(w * planK(st, f.z), h, d);
  g.rotateX(f.ang);
  g.translate(x * planK(st, f.z), y, f.z + dir * (BEV + out - d * 0.25));
  return g;
}

/** A strip along a 2D segment (side profile), at lateral x. */
function strip(a, b, x, w, t, lift = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = new THREE.BoxGeometry(w, t, len);
  g.rotateX(-Math.atan2(b[1] - a[1], b[0] - a[0]));
  g.translate(x, (a[1] + b[1]) / 2 + lift, (a[0] + b[0]) / 2);
  return g;
}

function wheelGeoms(r, width, spokes, segs) {
  // rounded tyre: lathe profile (radius, axial) → axis along X
  const h = width / 2;
  const prof = [
    [r * 0.7, -h + 0.01],
    [r * 0.9, -h],
    [r * 0.975, -h + 0.025],
    [r, -h + 0.06],
    [r, h - 0.06],
    [r * 0.975, h - 0.025],
    [r * 0.9, h],
    [r * 0.7, h - 0.01],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const tire = new THREE.LatheGeometry(prof, segs);
  tire.rotateZ(Math.PI / 2);
  const parts = [];
  // alloy: barrel, dished face, spokes, lip, centre cap
  const barrel = new THREE.CylinderGeometry(r * 0.7, r * 0.7, width * 0.86, segs, 1, true);
  barrel.rotateZ(Math.PI / 2);
  parts.push(barrel);
  const lip = new THREE.TorusGeometry(r * 0.69, 0.018, 4, segs);
  lip.rotateY(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const l = lip.clone();
    l.translate(sx * width * 0.43, 0, 0);
    parts.push(l);
  }
  lip.dispose();
  const n = spokes || 5;
  const thin = n >= 8;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const b = new THREE.BoxGeometry(0.035, r * 0.62, thin ? r * 0.075 : r * 0.13);
      b.translate(0, r * 0.36, 0);
      b.rotateX((i / n) * Math.PI * 2);
      b.translate(sx * (width * 0.4), 0, 0);
      parts.push(b);
    }
    const cap = new THREE.CylinderGeometry(r * 0.13, r * 0.15, 0.05, 10);
    cap.rotateZ(Math.PI / 2);
    cap.translate(sx * (width * 0.42), 0, 0);
    parts.push(cap);
  }
  const disc = new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.03, segs);
  disc.rotateZ(Math.PI / 2);
  const discs = [];
  for (const sx of [-1, 1]) {
    const d = disc.clone();
    d.translate(sx * width * 0.28, 0, 0);
    discs.push(d);
  }
  disc.dispose();
  // caliper: sits on the pivot (does not spin), both faces so it works L / R
  const cal = [];
  for (const sx of [-1, 1]) cal.push(box(0.07, r * 0.3, r * 0.42, sx * width * 0.2, r * 0.36, -r * 0.12));
  return { tire: mergeGeometries([tire]), rim: mergeGeometries(parts), disc: mergeGeometries(discs), caliper: mergeGeometries(cal) };
}

/* ---------- materials (shared, cached) ---------------------------------------------------- */

const matCache = new Map();
function mat(key, make) {
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
}
const geoCache = new Map();
export function disposeCarMaterials() {
  for (const m of matCache.values()) m.dispose();
  matCache.clear();
  for (const set of geoCache.values()) for (const g of Object.values(set.geo)) g?.dispose?.();
  geoCache.clear();
}

const paintMat = (color, quality) =>
  mat(`paint:${color}:${quality}`, () =>
    quality === "low"
      ? new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.35, envMapIntensity: 1 })
      : new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.15 }),
  );
const accentPaint = (color, quality) =>
  mat(`accent:${color}:${quality}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.4, envMapIntensity: 1 }));
const glassMat = (tint) => mat(`glass:${tint}`, () => new THREE.MeshStandardMaterial({ color: tint, metalness: 0.8, roughness: 0.05, envMapIntensity: 1.6 }));
const trimMat = (color) => mat(`trim:${color}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.6 }));
const darkMat = () => mat("dark", () => new THREE.MeshStandardMaterial({ color: "#0c0d10", metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide }));
const tireMat = () => mat("tire", () => new THREE.MeshStandardMaterial({ color: "#161618", metalness: 0, roughness: 0.92 }));
const rimMat = (color) => mat(`rim:${color}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.25, envMapIntensity: 1.3 }));
const discMat = () => mat("disc", () => new THREE.MeshStandardMaterial({ color: "#8a8d93", metalness: 0.8, roughness: 0.45 }));
const caliperMat = (color) => mat(`cal:${color}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.4 }));
const chromeMat = () => mat("chrome", () => new THREE.MeshStandardMaterial({ color: "#d7dae0", metalness: 1, roughness: 0.18 }));

/* ---------- geometry per body variant (cached) -------------------------------------------- */

function bodyGeometry(st, key, opts) {
  if (geoCache.has(key)) return geoCache.get(key);
  const police = !!opts.police;
  const parts = { paint: [], accent: [], glass: [], trim: [], dark: [], chrome: [], head: [], tail: [] };
  const belt = Math.min(...st.cabin.map((p) => p[1]));
  const roof = Math.max(...st.cabin.map((p) => p[1]));
  const half = st.L / 2;
  const W = st.W;
  const ar = st.r + 0.08;

  // lower body with wheel arches, shaped in plan
  parts.paint.push(shapeBody(taper(extrude(profileShape(st, st.body, true), W, 0.08), belt + 0.02, belt + 0.3, 0.02), st));
  parts.trim.push(box(W - 0.5, 0.32, st.L - 0.55, 0, st.ground + 0.14, 0)); // under-tray
  // dark wheel-well liners (upper half-cylinders across the car)
  for (const zc of [st.wb / 2, -st.wb / 2]) {
    const well = new THREE.CylinderGeometry(ar - 0.01, ar - 0.01, W - 0.16, 14, 1, true, -0.25, Math.PI + 0.5);
    well.rotateZ(Math.PI / 2);
    well.translate(0, st.r, zc);
    parts.dark.push(well);
  }

  // glasshouse: tinted glass block + painted frames with A / B / C pillars
  const cw = W - 0.18;
  const cabin = extrude(profileShape(st, st.cabin, false), cw, 0.05, 6);
  taper(cabin, belt, roof, st.taper);
  const shell = st.cabin.map((p) => [p[0], p[1]]);
  if (st.solidCabin) {
    // van: painted box with a windscreen and side windows
    parts.paint.push(cabin);
    const front = st.cabin[st.cabin.length - 1][0];
    parts.glass.push(box(W - 0.32, 0.6, 0.05, 0, belt + 0.42, front - 0.22));
    for (const sx of [-1, 1]) parts.glass.push(box(0.05, 0.5, 1.1, sx * (W / 2 - 0.1), belt + 0.45, front - 0.8));
  } else {
    parts.glass.push(cabin);
    const dlo = offsetPoly(shell, 0.075).map(([x, y]) => [x, Math.max(y, belt + 0.06)]);
    const bp = st.bp ?? 0;
    const holes = [clipX(dlo, bp + 0.06, 1), clipX(dlo, bp - 0.06, -1)].filter((h) => h.length >= 3);
    const frameShape = new THREE.Shape(offsetPoly(shell, 0.015).map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of holes) frameShape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    for (const sx of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(frameShape, { depth: 0.02, bevelEnabled: false, curveSegments: 4 });
      g.translate(0, 0, -0.01 - sx * (cw / 2 + 0.004));
      g.rotateY(-Math.PI / 2);
      parts.accent.push(taper(g, belt, roof, st.taper));
    }
    // A-pillars along the windscreen, C-pillars along the rear screen
    const n = st.cabin.length;
    const aBase = st.cabin[n - 1];
    const aTop = st.cabin[n - 2];
    const cBase = st.cabin[0];
    const cTop = st.cabin[1];
    for (const sx of [-1, 1]) {
      parts.accent.push(taper(strip(aBase, aTop, sx * (cw / 2 - 0.05), 0.1, 0.03, 0.045), belt, roof, st.taper));
      parts.accent.push(taper(strip(cBase, cTop, sx * (cw / 2 - 0.06), 0.12, 0.03, 0.045), belt, roof, st.taper));
    }
    // windscreen wiper
    parts.trim.push(strip([aBase[0] - 0.08, aBase[1] + 0.03], [aBase[0] - 0.14, aBase[1] + 0.1], -0.1, 0.7, 0.015, 0.05));
  }
  const rp = st.cabin.filter((p) => p[1] >= roof - 0.1);
  const x0 = Math.min(...rp.map((p) => p[0])) + 0.05;
  const x1 = Math.max(...rp.map((p) => p[0])) - 0.05;
  const rw = cw * (1 - st.taper) - 0.04;
  parts.accent.push(box(rw, 0.05, x1 - x0, 0, roof + 0.02, (x0 + x1) / 2));

  // racing stripes over hood
  if (st.hoodStripes) {
    const hoodFrom = st.cabin[st.cabin.length - 1][0] + 0.05;
    const hoodTo = half - 0.2;
    const k = 6;
    for (let i = 0; i < k; i++) {
      const a = hoodFrom + ((hoodTo - hoodFrom) * i) / k;
      const b = hoodFrom + ((hoodTo - hoodFrom) * (i + 1)) / k;
      for (const sx of [-1, 1]) parts.accent.push(strip([a, bodyTopAt(st, a)], [b, bodyTopAt(st, b)], sx * 0.22, 0.24, 0.02, 0.085));
    }
  }
  if (st.scoop) {
    parts.accent.push(box(0.62, 0.12, 0.72, 0, bodyTopAt(st, 1.0) + 0.1, 1.0));
    parts.dark.push(box(0.5, 0.07, 0.05, 0, bodyTopAt(st, 1.0) + 0.11, 1.37));
  }
  if (st.hoodVents) for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) parts.dark.push(strip([1.0 + i * 0.12, bodyTopAt(st, 1.0 + i * 0.12)], [1.08 + i * 0.12, bodyTopAt(st, 1.08 + i * 0.12)], sx * 0.45, 0.36, 0.02, 0.07));
  // side skirts
  for (const sx of [-1, 1]) {
    parts.accent.push(box(0.05, 0.12, st.wb - 0.9, sx * (W / 2 * 0.975 + 0.005), st.ground + 0.1, 0));
    if (!st.civilian) parts.accent.push(box(0.02, 0.05, st.L * 0.5, sx * (W / 2 + 0.01), belt - 0.2, 0.1));
  }
  // side intakes ahead of the rear wheels
  if (st.intakes) for (const sx of [-1, 1]) parts.dark.push(box(0.03, (belt - st.ground) * 0.42, 0.55, sx * (W / 2 + 0.002), st.ground + (belt - st.ground) * 0.45, -st.wb / 2 + ar + 0.38));
  // door shut lines + handles (thin dark seams)
  for (const sx of [-1, 1]) {
    const dz = st.bp ?? 0;
    parts.dark.push(box(0.012, belt - st.ground - 0.18, 0.012, sx * (W / 2 + 0.004), (belt + st.ground) / 2 + 0.03, dz - 0.05));
    parts.trim.push(box(0.03, 0.03, 0.16, sx * (W / 2 + 0.01), belt - 0.12, dz - 0.25));
  }
  if (st.civilian) for (const sx of [-1, 1]) parts.dark.push(box(0.012, belt - st.ground - 0.18, 0.012, sx * (W / 2 + 0.004), (belt + st.ground) / 2 + 0.03, st.cabin[st.cabin.length - 1][0] - 0.05));
  if (st.cladding) for (const sx of [-1, 1]) parts.trim.push(box(0.04, 0.16, st.wb - 2 * ar + 0.1, sx * (W / 2 + 0.01), st.ground + 0.12, 0));
  if (st.roofRails) for (const sx of [-1, 1]) parts.chrome.push(box(0.05, 0.05, x1 - x0 + 0.3, sx * (rw / 2 - 0.05), roof + 0.08, (x0 + x1) / 2));

  // lights: dark housings with flush lenses on the body faces
  const hd = st.head;
  for (const sx of [-1, 1]) {
    parts.dark.push(onFace(st, hd.w + 0.08, hd.h + 0.06, 0.06, sx * hd.x, hd.y, 1, 0.005));
    parts.head.push(onFace(st, hd.w, hd.h, 0.06, sx * hd.x, hd.y, 1, 0.02));
    // daytime-running strip under the lens
    parts.head.push(onFace(st, hd.w * 0.8, 0.018, 0.04, sx * hd.x, hd.y - hd.h / 2 - 0.035, 1, 0.02));
  }
  const tl = st.tl;
  if (tl.bar) {
    parts.dark.push(onFace(st, tl.w + 0.06, tl.h + 0.06, 0.06, 0, tl.y, -1, 0.005));
    parts.tail.push(onFace(st, tl.w, tl.h, 0.06, 0, tl.y, -1, 0.02));
  } else
    for (const sx of [-1, 1]) {
      parts.dark.push(onFace(st, tl.w + 0.06, tl.h + 0.06, 0.06, sx * tl.x, tl.y, -1, 0.005));
      parts.tail.push(onFace(st, tl.w, tl.h, 0.06, sx * tl.x, tl.y, -1, 0.02));
    }
  if (st.fog) for (const sx of [-1, 1]) parts.head.push(onFace(st, 0.16, 0.07, 0.05, sx * 0.62, st.ground + 0.2, 1, 0.02));
  // front grille / intake, splitter, rear diffuser, plates
  parts.dark.push(onFace(st, W * 0.5, 0.16, 0.06, 0, Math.max(st.ground + 0.16, hd.y - 0.22), 1, 0.01));
  parts.accent.push(box(W * 0.94, 0.05, 0.3, 0, st.ground + 0.04, half - 0.1));
  parts.dark.push(box(W - 0.3, 0.16, 0.1, 0, st.ground + 0.12, -half - 0.02));
  for (let i = -2; i <= 2; i++) parts.trim.push(box(0.03, 0.16, 0.3, i * 0.28, st.ground + 0.12, -half + 0.2));
  parts.chrome.push(onFace(st, 0.5, 0.12, 0.03, 0, (tl.y + st.ground) / 2 + 0.06, -1, 0.012));
  if (st.chromeBumpers) {
    parts.chrome.push(onFace(st, W * 0.96, 0.08, 0.1, 0, st.ground + 0.24, 1, 0.03));
    parts.chrome.push(onFace(st, W * 0.96, 0.08, 0.1, 0, st.ground + 0.3, -1, 0.03));
  }
  if (st.canards) for (const sx of [-1, 1]) {
    const g = box(0.28, 0.025, 0.2, 0, 0, 0);
    g.rotateZ(sx * 0.25);
    g.translate(sx * (W / 2 - 0.18) * planK(st, half - 0.15), st.ground + 0.24, half - 0.12);
    parts.accent.push(g);
  }
  // mirrors: arm + body-colour cap + dark glass
  const mirrorZ = st.cabin[st.cabin.length - 1][0] - 0.18;
  for (const sx of [-1, 1]) {
    parts.trim.push(box(0.14, 0.03, 0.06, sx * (W / 2 - 0.02), belt + 0.06, mirrorZ));
    parts.paint.push(box(0.12, 0.1, 0.17, sx * (W / 2 + 0.08), belt + 0.1, mirrorZ));
    parts.dark.push(box(0.1, 0.08, 0.02, sx * (W / 2 + 0.08), belt + 0.1, mirrorZ - 0.09));
  }
  if (st.roofVent) parts.dark.push(box(0.5, 0.06, 0.4, 0, roof + 0.05, (x0 + x1) / 2 + 0.25));
  if (st.louvers) {
    const z0 = st.cabin[0][0] - 0.1;
    for (let i = 0; i < 5; i++) parts.dark.push(box(W * 0.56, 0.02, 0.06, 0, bodyTopAt(st, z0 - i * 0.13) + BEV + 0.01, z0 - i * 0.13));
  }
  // police livery: black doors on white, tubular push bar
  if (police) {
    for (const sx of [-1, 1]) parts.accent.push(box(0.03, belt - st.ground - 0.12, st.wb * 0.78, sx * (W / 2 + 0.015), (belt + st.ground) / 2 + 0.02, -0.05));
    const fz = half + 0.14;
    for (const y of [st.ground + 0.2, st.ground + 0.48]) {
      const t = new THREE.CylinderGeometry(0.035, 0.035, W * 0.6, 8);
      t.rotateZ(Math.PI / 2);
      t.translate(0, y, fz);
      parts.trim.push(t);
    }
    for (const sx of [-1, 1]) {
      const u = new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8);
      u.translate(sx * W * 0.26, st.ground + 0.33, fz);
      parts.trim.push(u, box(0.05, 0.05, 0.2, sx * W * 0.26, st.ground + 0.33, fz - 0.1));
    }
  }
  // exhaust: twin / quad / centre pipes (sport cars only)
  const exhaust = [];
  const pipeX = st.civilian ? [] : st.quadExhaust ? [-0.58, -0.42, 0.42, 0.58] : st.centreExhaust ? [-0.1, 0.1] : [-0.42, 0.42];
  for (const px of pipeX) {
    const e = new THREE.CylinderGeometry(0.07, 0.075, 0.24, 12, 1, true);
    e.rotateX(Math.PI / 2);
    const y = st.centreExhaust ? st.ground + 0.24 : st.ground + 0.13;
    e.translate(px, y, -half - 0.04);
    parts.chrome.push(e);
    exhaust.push({ x: px, y, z: -half - 0.16 });
  }
  // rear wing
  const deckY = Math.max(st.body[2][1], st.body[3][1]);
  const wg = st.wing;
  if (wg) {
    const base = wg.roof ? roof : deckY;
    const wingY = base + wg.y;
    parts.accent.push(box(wg.w, 0.05, 0.42, 0, wingY, wg.z));
    for (const sx of [-1, 1]) {
      parts.accent.push(box(0.04, 0.22, 0.48, sx * (wg.w / 2 - 0.01), wingY + 0.06, wg.z));
      // swan-neck supports hang the wing from above; classic ones stand under it
      if (wg.swan) {
        parts.trim.push(box(0.05, wingY + 0.08 - base, 0.12, sx * 0.48, (wingY + 0.08 + base) / 2, wg.z + 0.12));
        parts.trim.push(box(0.05, 0.05, 0.22, sx * 0.48, wingY + 0.08, wg.z + 0.02));
      } else parts.trim.push(box(0.06, wingY - base, 0.14, sx * 0.55, (wingY + base) / 2, wg.z + 0.04));
    }
  }
  if (opts.taxi) parts.accent.push(box(0.7, 0.22, 0.32, 0, roof + 0.16, (x0 + x1) / 2));
  if (st.fin) parts.accent.push(box(0.04, 0.22, 1.0, 0, roof - 0.02, -1.2));

  const geo = {};
  for (const [k, list] of Object.entries(parts)) geo[k] = list.length ? mergeGeometries(list) : null;
  const wg2 = wheelGeoms(st.r, st.tw, st.spokes, opts.lowWheels ? 14 : 22);
  Object.assign(geo, { wTire: wg2.tire, wRim: wg2.rim, wDisc: wg2.disc, wCal: wg2.caliper });
  const set = { geo, exhaust, roof, x0, x1 };
  geoCache.set(key, set);
  return set;
}

/**
 * Builds one car. carDef from data/cars.js. Returns { group, body, update,
 * dispose, dims }. The group's origin is the centre of the footprint on the
 * road; the caller orients and positions it.
 */
export function buildCar(carDef, quality = "medium", opts = {}) {
  const st = STYLES[carDef.body] || STYLES.coupe;
  const police = !!opts.police;
  const C = carDef.colors;
  const W = st.W;
  const lowWheels = quality === "low";
  const key = `${carDef.body}|${police ? "p" : ""}${opts.taxi ? "t" : ""}|${lowWheels ? "l" : "h"}`;
  const { geo, exhaust, roof, x0, x1 } = bodyGeometry(st, key, { ...opts, lowWheels });

  // --- meshes (shared geometry + shared materials) ------------------------------------
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const add = (g, material, shadow = true) => {
    if (!g) return null;
    const m = new THREE.Mesh(g, material);
    m.castShadow = shadow;
    body.add(m);
    return m;
  };
  add(geo.paint, paintMat(C.body, quality));
  add(geo.accent, accentPaint(C.accent, quality));
  add(geo.glass, glassMat(C.glass), false);
  add(geo.trim, trimMat(C.trim));
  add(geo.dark, darkMat(), false);
  add(geo.chrome, chromeMat(), false);
  const headMat = new THREE.MeshStandardMaterial({ color: C.light, emissive: C.light, emissiveIntensity: 1.6, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: "#5a0a0e", emissive: "#ff2030", emissiveIntensity: 1.0, roughness: 0.3 });
  add(geo.head, headMat, false);
  add(geo.tail, tailMat, false);

  // wheels: pivot (steer) → spin; caliper rides the pivot
  const wheels = [];
  const xs = W / 2 - st.inset;
  const calMat = caliperMat(C.caliper || (st.civilian ? "#5b5e64" : "#c8202a"));
  for (const [sx, front] of [
    [1, true],
    [-1, true],
    [1, false],
    [-1, false],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * xs, st.r, (front ? 1 : -1) * (st.wb / 2));
    const spin = new THREE.Group();
    const t = new THREE.Mesh(geo.wTire, tireMat());
    t.castShadow = true;
    const r = new THREE.Mesh(geo.wRim, rimMat(C.rim));
    spin.add(t, r);
    pivot.add(spin);
    // brake disc + caliper only where they can be seen (not on low-detail traffic)
    if (!lowWheels) {
      spin.add(new THREE.Mesh(geo.wDisc, discMat()));
      pivot.add(new THREE.Mesh(geo.wCal, calMat));
    }
    group.add(pivot);
    wheels.push({ pivot, spin, front, baseY: st.r });
  }

  // nitro flames (additive cones) + exhaust glow
  const flameMat = new THREE.MeshBasicMaterial({ color: C.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: "#e8f6ff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const flameGeo = [];
  const flames = [];
  if (exhaust.length) {
    const g1 = new THREE.ConeGeometry(0.14, 1.2, 12, 1, true);
    g1.rotateX(-Math.PI / 2);
    g1.translate(0, 0, -0.6);
    const g2 = new THREE.ConeGeometry(0.07, 0.6, 10, 1, true);
    g2.rotateX(-Math.PI / 2);
    g2.translate(0, 0, -0.3);
    flameGeo.push(g1, g2);
    for (const e of exhaust) {
      const fg = new THREE.Group();
      fg.position.set(e.x, e.y, e.z);
      fg.add(new THREE.Mesh(g1, flameMat), new THREE.Mesh(g2, coreMat));
      fg.visible = false;
      body.add(fg);
      flames.push(fg);
    }
  }

  // police lightbar: chrome base, red / blue lens rows, additive glow sprites
  let bar = null;
  const barGeo = [];
  if (police) {
    const zc = (x0 + x1) / 2;
    const baseG = new THREE.BoxGeometry(1.36, 0.08, 0.34);
    const lensG = new THREE.BoxGeometry(0.6, 0.12, 0.28);
    const capG = new THREE.BoxGeometry(0.08, 0.13, 0.3);
    barGeo.push(baseG, lensG, capG);
    const base = new THREE.Mesh(baseG, chromeMat());
    base.position.set(0, roof + 0.07, zc);
    const red = new THREE.MeshStandardMaterial({ color: "#5a0008", emissive: "#ff1030", emissiveIntensity: 0.3, roughness: 0.2 });
    const blue = new THREE.MeshStandardMaterial({ color: "#000a5a", emissive: "#1050ff", emissiveIntensity: 0.3, roughness: 0.2 });
    const lr = new THREE.Mesh(lensG, red);
    lr.position.set(0.33, roof + 0.17, zc);
    const lb = new THREE.Mesh(lensG, blue);
    lb.position.set(-0.33, roof + 0.17, zc);
    const cm = new THREE.Mesh(capG, trimMat("#16171b"));
    cm.position.set(0, roof + 0.17, zc);
    const gm = (c) => new THREE.SpriteMaterial({ map: opts.glowTex || null, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const gr = new THREE.Sprite(gm("#ff2040"));
    gr.position.copy(lr.position);
    gr.scale.setScalar(3.4);
    const gb = new THREE.Sprite(gm("#2a6aff"));
    gb.position.copy(lb.position);
    gb.scale.setScalar(3.4);
    body.add(base, lr, lb, cm, gr, gb);
    if (opts.decal) {
      const belt = Math.min(...st.cabin.map((p) => p[1]));
      const dg = new THREE.PlaneGeometry(1.5, 0.34);
      barGeo.push(dg);
      for (const sx of [-1, 1]) {
        const d = new THREE.Mesh(dg, opts.decal);
        d.position.set(sx * (W / 2 + 0.03), belt - 0.2, -0.05);
        d.rotation.y = (sx * Math.PI) / 2;
        body.add(d);
      }
    }
    bar = { red, blue, gr, gb };
  }

  // tag the cached (shared) geometry so scene-wide disposers leave it alone
  const shared = new Set(Object.values(geo));
  group.traverse((o) => {
    if (o.isMesh && shared.has(o.geometry)) o.userData.sharedGeo = true;
  });

  const S = { flick: 0, lean: 0, pitch: 0, bounce: 0 };
  function update(s, dt) {
    // wheels
    for (const w of wheels) {
      w.spin.rotation.x = s.wheelSpin;
      if (w.front) w.pivot.rotation.y = s.steer * 0.42;
      w.pivot.position.y = w.baseY + (s.air ? -0.06 : 0);
    }
    // body: squat on compression, lean into turns, pitch on throttle / brake
    S.lean += ((s.lean || 0) - S.lean) * Math.min(1, dt * 6);
    S.pitch += ((s.pitchA || 0) - S.pitch) * Math.min(1, dt * 5);
    body.position.y = -s.compress * 0.35 + (s.air ? 0.04 : 0);
    body.rotation.z = -S.lean * 0.05;
    body.rotation.x = S.pitch * 0.025;
    // lights
    tailMat.emissiveIntensity = s.braking ? 3.2 : 1.0;
    headMat.emissiveIntensity = s.headlights ? 3 : 1.6;
    // police lights: a red / blue double-flash pattern
    if (bar) {
      const on = s.siren != null;
      const t = (s.siren || 0) % 0.8;
      const rOn = on && (t < 0.08 || (t > 0.16 && t < 0.24));
      const bOn = on && ((t > 0.4 && t < 0.48) || (t > 0.56 && t < 0.64));
      bar.red.emissiveIntensity = rOn ? 6 : on ? 0.8 : 0.3;
      bar.blue.emissiveIntensity = bOn ? 6 : on ? 0.8 : 0.3;
      bar.gr.material.opacity = rOn ? 0.95 : 0;
      bar.gb.material.opacity = bOn ? 0.95 : 0;
    }
    // flames
    S.flick += dt * 40;
    const on = s.nitro ? 1 : s.boost ? 0.55 : 0;
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.visible = on > 0;
      if (on) {
        const k = 0.75 + Math.sin(S.flick + i * 1.7) * 0.15 + Math.random() * 0.2;
        f.scale.set(1, 1, k * (0.6 + on * 0.6));
        flameMat.opacity = 0.75 * on;
        coreMat.opacity = 0.9 * on;
      }
    }
  }

  return {
    group,
    body,
    wheels,
    update,
    dims: { L: st.L, W, r: st.r, roof },
    dispose() {
      // body / wheel geometry is shared (cached per variant): only per-car resources here
      for (const g of flameGeo) g.dispose();
      headMat.dispose();
      tailMat.dispose();
      flameMat.dispose();
      coreMat.dispose();
      for (const g of barGeo) g.dispose();
      if (bar) {
        bar.red.dispose();
        bar.blue.dispose();
        bar.gr.material.dispose();
        bar.gb.material.dispose();
      }
    },
  };
}

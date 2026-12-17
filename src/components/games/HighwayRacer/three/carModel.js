/**
 * Highway Racer — procedural vehicles (original, fictional designs).
 *
 * Each body is an extruded SIDE SILHOUETTE with real wheel-arch cut-outs and
 * bevelled edges, shaped in plan (tapered nose and tail, tucked sills), with
 * a tapered glasshouse framed by painted A / B / C pillars, flush lamp
 * clusters in dark housings, mirrors on arms, door shut lines and rounded
 * tyres on multi-spoke alloys inside dark wheel wells.
 *
 * Player cars keep separate parts (wheels spin and steer, body leans);
 * traffic is merged by material into a handful of meshes and every
 * geometry set is cached per variant, so a full road of cars stays cheap.
 *
 * Traffic variety: each collision type (engine/config.js VEHICLES) has
 * visual variants with the SAME footprint, so hitboxes always match:
 *   sedan → saloon | sports fastback   hatch → compact | tall city wagon
 *   suv   → SUV | pickup              van, truck
 *
 * Built front toward +Z internally, then turned to face -Z (the game's
 * convention); ground at y = 0, centred on x = 0, z = 0.
 */
import * as THREE from "three";
import { mergeGeometries as mergeRaw } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  accentMat, blobMat, chromeMat, glassMat, headMat, paintMat, playerTailMat, rimMat, tailMat, tireMat, trimMat,
} from "./materials.js";

/** merge parts of mixed origin (extrudes are non-indexed, primitives indexed):
 *  normalise to non-indexed position + normal first */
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

const darkMat = () => {
  darkMat.m = darkMat.m || new THREE.MeshStandardMaterial({ color: "#0c0d10", metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide });
  return darkMat.m;
};

/* ------------------------------------------------------------------ styles
 * x runs rear (-L/2) → front (+L/2) in the 2D profile. `body` is the top
 * contour of the lower body from rear to front; `cabin` the glasshouse from
 * rear base over the roof to the windscreen base. nose / tail: plan taper of
 * the ends; bp: B-pillar position. */
const STYLES = {
  hatch: {
    L: 4.1, W: 1.84, r: 0.33, wb: 2.52, ground: 0.27, wheelInset: 0.13, taper: 0.2, nose: 0.14, tail: 0.06, bp: -0.5, spokes: 6,
    body: [[-2.05, 0.4], [-2.07, 0.7], [-1.98, 0.9], [-1.4, 0.95], [1.05, 0.9], [1.7, 0.8], [2.03, 0.66], [2.05, 0.42]],
    cabin: [[-1.9, 0.92], [-1.78, 1.2], [-1.45, 1.36], [0.2, 1.38], [1.15, 0.92]],
    head: { y: 0.72, x: 0.62, w: 0.36, h: 0.12 }, tl: { y: 0.84, x: 0.56, w: 0.42, h: 0.12, bar: false },
  },
  gt: {
    L: 4.55, W: 1.94, r: 0.35, wb: 2.75, ground: 0.24, wheelInset: 0.14, taper: 0.24, nose: 0.18, tail: 0.08, bp: -0.75, spokes: 10, intakes: true,
    body: [[-2.27, 0.38], [-2.3, 0.68], [-2.18, 0.84], [-1.5, 0.88], [-0.4, 0.88], [1.0, 0.86], [1.9, 0.72], [2.28, 0.58], [2.29, 0.38]],
    cabin: [[-1.65, 0.86], [-1.05, 1.18], [-0.55, 1.26], [0.3, 1.25], [1.15, 0.86]],
    head: { y: 0.64, x: 0.66, w: 0.42, h: 0.1 }, tl: { y: 0.76, x: 0.0, w: 1.7, h: 0.08, bar: true },
  },
  wedge: {
    L: 4.42, W: 1.98, r: 0.34, wb: 2.64, ground: 0.22, wheelInset: 0.12, taper: 0.28, nose: 0.2, tail: 0.07, bp: -0.55, spokes: 5, intakes: true, louvers: true,
    body: [[-2.2, 0.36], [-2.22, 0.74], [-2.1, 0.86], [-1.2, 0.86], [0.2, 0.82], [1.3, 0.7], [2.0, 0.54], [2.22, 0.46], [2.22, 0.32]],
    cabin: [[-1.35, 0.84], [-0.8, 1.1], [-0.3, 1.14], [0.35, 1.12], [1.2, 0.8]],
    head: { y: 0.56, x: 0.7, w: 0.46, h: 0.07 }, tl: { y: 0.76, x: 0.0, w: 1.8, h: 0.07, bar: true },
  },
  coupe: {
    L: 4.5, W: 1.92, r: 0.35, wb: 2.7, ground: 0.24, wheelInset: 0.13, taper: 0.25, nose: 0.16, tail: 0.08, bp: -0.8, spokes: 5,
    body: [[-2.25, 0.38], [-2.28, 0.72], [-2.15, 0.86], [-1.6, 0.86], [0.6, 0.84], [1.6, 0.74], [2.2, 0.58], [2.25, 0.38]],
    cabin: [[-2.0, 0.86], [-1.2, 1.08], [-0.45, 1.22], [0.25, 1.22], [1.1, 0.84]],
    head: { y: 0.64, x: 0.66, w: 0.44, h: 0.08 }, tl: { y: 0.8, x: 0.62, w: 0.38, h: 0.1, bar: false },
  },
  hyper: {
    L: 4.62, W: 2.02, r: 0.35, wb: 2.72, ground: 0.2, wheelInset: 0.1, taper: 0.32, nose: 0.22, tail: 0.1, bp: -0.4, spokes: 10, intakes: true, louvers: true,
    body: [[-2.3, 0.34], [-2.32, 0.8], [-2.15, 0.88], [-1.1, 0.86], [-0.2, 0.8], [1.2, 0.66], [2.05, 0.5], [2.31, 0.42], [2.31, 0.3]],
    cabin: [[-1.25, 0.82], [-0.7, 1.04], [-0.2, 1.1], [0.35, 1.08], [1.15, 0.74]],
    head: { y: 0.5, x: 0.72, w: 0.42, h: 0.06 }, tl: { y: 0.8, x: 0.0, w: 1.86, h: 0.06, bar: true },
  },
  /* traffic (footprints = engine/config.js VEHICLES) */
  sedan: {
    L: 4.4, W: 1.82, r: 0.33, wb: 2.68, ground: 0.27, wheelInset: 0.13, taper: 0.16, nose: 0.1, tail: 0.06, bp: -0.3, spokes: 5, civ: true, rearDoor: true,
    body: [[-2.18, 0.42], [-2.2, 0.76], [-2.1, 0.98], [-1.25, 1.0], [0.95, 0.96], [1.8, 0.86], [2.18, 0.72], [2.2, 0.42]],
    cabin: [[-1.45, 0.98], [-1.0, 1.36], [-0.6, 1.44], [0.45, 1.44], [1.05, 0.96]],
    head: { y: 0.8, x: 0.6, w: 0.36, h: 0.13 }, tl: { y: 0.9, x: 0.58, w: 0.36, h: 0.14, bar: false },
  },
  sport: {
    L: 4.4, W: 1.82, r: 0.34, wb: 2.62, ground: 0.22, wheelInset: 0.12, taper: 0.26, nose: 0.18, tail: 0.08, bp: -0.7, spokes: 10, civ: true, intakes: true,
    body: [[-2.18, 0.38], [-2.2, 0.72], [-2.1, 0.84], [-1.5, 0.86], [0.5, 0.82], [1.5, 0.72], [2.12, 0.56], [2.2, 0.38]],
    cabin: [[-1.9, 0.84], [-1.1, 1.06], [-0.45, 1.2], [0.2, 1.2], [1.05, 0.82]],
    head: { y: 0.62, x: 0.62, w: 0.42, h: 0.07 }, tl: { y: 0.78, x: 0, w: 1.6, h: 0.06, bar: true }, duck: true,
  },
  compact: {
    L: 3.8, W: 1.76, r: 0.31, wb: 2.4, ground: 0.27, wheelInset: 0.12, taper: 0.14, nose: 0.1, tail: 0.05, bp: -0.5, spokes: 4, civ: true,
    body: [[-1.9, 0.42], [-1.92, 0.8], [-1.85, 0.98], [0.8, 0.94], [1.5, 0.84], [1.88, 0.7], [1.9, 0.42]],
    cabin: [[-1.82, 0.96], [-1.74, 1.4], [-1.4, 1.5], [0.2, 1.5], [0.95, 0.94]],
    head: { y: 0.76, x: 0.56, w: 0.32, h: 0.13 }, tl: { y: 0.98, x: 0.62, w: 0.22, h: 0.26, bar: false },
  },
  citywagon: {
    L: 3.8, W: 1.76, r: 0.31, wb: 2.44, ground: 0.28, wheelInset: 0.12, taper: 0.08, nose: 0.12, tail: 0.03, bp: -0.35, spokes: 6, civ: true, rearDoor: true, roofRails: true,
    body: [[-1.88, 0.42], [-1.9, 0.86], [-1.86, 0.96], [1.0, 0.94], [1.6, 0.86], [1.88, 0.72], [1.9, 0.42]],
    cabin: [[-1.84, 0.94], [-1.82, 1.58], [-1.6, 1.64], [0.4, 1.64], [1.2, 0.94]],
    head: { y: 0.78, x: 0.58, w: 0.3, h: 0.14 }, tl: { y: 1.05, x: 0.7, w: 0.16, h: 0.4, bar: false },
  },
  suv: {
    L: 4.7, W: 1.96, r: 0.4, wb: 2.85, ground: 0.4, wheelInset: 0.12, taper: 0.12, nose: 0.08, tail: 0.04, bp: -0.75, spokes: 6, civ: true, rearDoor: true, roofRails: true, cladding: true,
    body: [[-2.33, 0.55], [-2.35, 0.95], [-2.3, 1.16], [1.0, 1.14], [1.9, 1.06], [2.32, 0.92], [2.35, 0.55]],
    cabin: [[-2.25, 1.14], [-2.18, 1.72], [-1.9, 1.8], [0.4, 1.8], [1.15, 1.14]],
    head: { y: 0.98, x: 0.62, w: 0.38, h: 0.14 }, tl: { y: 1.14, x: 0.7, w: 0.2, h: 0.32, bar: false },
  },
  pickup: {
    L: 4.7, W: 1.96, r: 0.4, wb: 2.95, ground: 0.42, wheelInset: 0.12, taper: 0.1, nose: 0.06, tail: 0.02, bp: 0.05, spokes: 6, civ: true, cladding: true,
    body: [[-2.33, 0.55], [-2.35, 1.12], [-2.3, 1.16], [1.0, 1.14], [1.9, 1.08], [2.32, 0.94], [2.35, 0.55]],
    cabin: [[-0.65, 1.14], [-0.6, 1.76], [-0.45, 1.82], [0.4, 1.82], [1.15, 1.14]],
    head: { y: 1.0, x: 0.64, w: 0.36, h: 0.14 }, tl: { y: 0.98, x: 0.82, w: 0.16, h: 0.3, bar: false },
    bed: { x0: -2.3, x1: -0.7, top: 1.42 },
  },
  van: {
    L: 5.1, W: 2.0, r: 0.38, wb: 3.2, ground: 0.36, wheelInset: 0.12, taper: 0.06, nose: 0.06, tail: 0.02, bp: 0.6, spokes: 4, civ: true,
    body: [[-2.53, 0.5], [-2.55, 1.2], [-2.5, 1.3], [1.5, 1.28], [2.3, 1.08], [2.55, 0.92], [2.55, 0.5]],
    cabin: [[-2.5, 1.28], [-2.48, 2.12], [-2.3, 2.16], [1.1, 2.16], [1.72, 1.28]],
    head: { y: 0.98, x: 0.68, w: 0.36, h: 0.16 }, tl: { y: 1.1, x: 0.82, w: 0.16, h: 0.42, bar: false },
    solidCabin: true,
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
const BEV = 0.048;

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


/* ------------------------------------------------------------------ parts */

/** Geometry parts of one vehicle (front +Z while building), by material key. */
function buildParts(styleKey, look = {}) {
  const st = STYLES[styleKey];
  const parts = { paint: [], glass: [], trim: [], dark: [], head: [], tail: [], chrome: [], accent: [] };
  const belt = Math.min(...st.cabin.map((p) => p[1]));
  const roof = Math.max(...st.cabin.map((p) => p[1]));
  const half = st.L / 2;
  const W = st.W;
  const ar = st.r + 0.08;

  // lower body with wheel arches, shaped in plan; dark under-tray and wells
  parts.paint.push(shapeBody(taper(extrude(profileShape(st, st.body, true), W, 0.06), belt + 0.02, belt + 0.3, 0.02), st));
  parts.trim.push(box(W - 0.46, 0.34, st.L - 0.5, 0, st.ground + 0.14, 0));
  for (const zc of [st.wb / 2, -st.wb / 2]) {
    const well = new THREE.CylinderGeometry(ar - 0.01, ar - 0.01, W - 0.14, 12, 1, true, -0.25, Math.PI + 0.5);
    well.rotateZ(Math.PI / 2);
    well.translate(0, st.r, zc);
    parts.dark.push(well);
  }

  // glasshouse: tinted block + painted frames (A / B / C pillars)
  const cw = W - 0.16;
  const cabin = extrude(profileShape(st, st.cabin, false), cw, 0.05, 6);
  taper(cabin, belt, roof, st.taper);
  const shell = st.cabin.map((p) => [p[0], p[1]]);
  const front = st.cabin[st.cabin.length - 1][0];
  if (st.solidCabin) {
    // van: painted box, windscreen and cab side windows
    parts.paint.push(cabin);
    parts.glass.push(box(W - 0.3, 0.62, 0.05, 0, belt + 0.42, front - 0.25));
    for (const sx of [-1, 1]) parts.glass.push(box(0.04, 0.5, 0.9, sx * (cw / 2 + 0.005), belt + 0.45, front - 0.75));
    for (const sx of [-1, 1]) parts.dark.push(box(0.012, 0.9, 0.012, sx * (W / 2 + 0.004), belt + 0.05, front - 1.3)); // sliding-door seam
  } else {
    parts.glass.push(cabin);
    const dlo = offsetPoly(shell, 0.075).map(([x, y]) => [x, Math.max(y, belt + 0.06)]);
    const bp = st.bp ?? 0;
    const holes = [clipX(dlo, bp + 0.06, 1), clipX(dlo, bp - 0.06, -1)].filter((h) => h.length >= 3);
    const frameShape = new THREE.Shape(offsetPoly(shell, 0.015).map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of holes) frameShape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const frameKey = st.civ ? "paint" : "accent";
    for (const sx of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(frameShape, { depth: 0.02, bevelEnabled: false, curveSegments: 4 });
      g.translate(0, 0, -0.01 - sx * (cw / 2 + 0.004));
      g.rotateY(-Math.PI / 2);
      parts[frameKey].push(taper(g, belt, roof, st.taper));
    }
    const n = st.cabin.length;
    for (const sx of [-1, 1]) {
      parts[frameKey].push(taper(strip(st.cabin[n - 1], st.cabin[n - 2], sx * (cw / 2 - 0.05), 0.1, 0.03, 0.045), belt, roof, st.taper));
      parts[frameKey].push(taper(strip(st.cabin[0], st.cabin[1], sx * (cw / 2 - 0.06), 0.12, 0.03, 0.045), belt, roof, st.taper));
    }
    // roof panel, slightly proud
    const rp = st.cabin.filter((p) => p[1] >= roof - 0.1);
    const x0 = Math.min(...rp.map((p) => p[0])) + 0.05;
    const x1 = Math.max(...rp.map((p) => p[0])) - 0.05;
    const rw = cw * (1 - st.taper) - 0.04;
    parts.paint.push(box(rw, 0.05, x1 - x0, 0, roof + 0.02, (x0 + x1) / 2));
    if (st.roofRails) for (const sx of [-1, 1]) parts.chrome.push(box(0.05, 0.05, x1 - x0 + 0.2, sx * (rw / 2 - 0.05), roof + 0.08, (x0 + x1) / 2));
  }
  // pickup bed: side walls, tailgate, dark liner
  if (st.bed) {
    const { x0, x1, top } = st.bed;
    const base = bodyTopAt(st, (x0 + x1) / 2) + BEV;
    for (const sx of [-1, 1]) parts.paint.push(box(0.07, top - base, x1 - x0, sx * (W / 2 - 0.05), (top + base) / 2, (x0 + x1) / 2));
    parts.paint.push(box(W - 0.06, top - base, 0.07, 0, (top + base) / 2, x0 + 0.02));
    parts.paint.push(box(W - 0.06, top - base, 0.07, 0, (top + base) / 2, x1 - 0.02));
    parts.dark.push(box(W - 0.2, 0.02, x1 - x0 - 0.1, 0, base + 0.01, (x0 + x1) / 2));
  }

  // lights: dark housings + flush lenses; DRL strip under the headlights
  const hd = st.head;
  for (const sx of [-1, 1]) {
    parts.dark.push(onFace(st, hd.w + 0.08, hd.h + 0.06, 0.06, sx * hd.x, hd.y, 1, 0.005));
    parts.head.push(onFace(st, hd.w, hd.h, 0.06, sx * hd.x, hd.y, 1, 0.02));
    if (!st.civ) parts.head.push(onFace(st, hd.w * 0.8, 0.018, 0.04, sx * hd.x, hd.y - hd.h / 2 - 0.035, 1, 0.02));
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
  // grille, bumpers, diffuser, plates
  parts.dark.push(onFace(st, W * (st.civ ? 0.44 : 0.5), 0.15, 0.06, 0, Math.max(st.ground + 0.16, hd.y - 0.21), 1, 0.01));
  parts.trim.push(onFace(st, W * 0.9, 0.12, 0.08, 0, st.ground + 0.1, 1, 0.012));
  parts.trim.push(box(W - 0.24, 0.16, 0.1, 0, st.ground + 0.13, -half - 0.02));
  parts.chrome.push(onFace(st, 0.5, 0.12, 0.03, 0, Math.min(tl.y - 0.2, st.ground + 0.45), -1, 0.012));
  // mirrors: arm + body-colour cap + dark glass
  const mirrorZ = front - 0.18;
  for (const sx of [-1, 1]) {
    parts.trim.push(box(0.12, 0.03, 0.06, sx * (W / 2 - 0.02), belt + 0.06, mirrorZ));
    parts.paint.push(box(0.11, 0.1, 0.16, sx * (W / 2 + 0.06), belt + 0.1, mirrorZ));
    parts.dark.push(box(0.09, 0.08, 0.02, sx * (W / 2 + 0.06), belt + 0.1, mirrorZ - 0.085));
  }
  // door shut lines + handles
  for (const sx of [-1, 1]) {
    const seams = [st.bp ?? 0];
    if (st.rearDoor) seams.push(front - 0.08);
    for (const dz of seams) parts.dark.push(box(0.012, belt - st.ground - 0.2, 0.012, sx * (W / 2 + 0.004), (belt + st.ground) / 2 + 0.03, dz - 0.04));
    parts.trim.push(box(0.03, 0.03, 0.15, sx * (W / 2 + 0.01), belt - 0.12, (st.bp ?? 0) - 0.25));
    if (st.cladding) parts.trim.push(box(0.04, 0.16, st.wb - 2 * ar + 0.1, sx * (W / 2 + 0.01), st.ground + 0.12, 0));
    if (st.intakes) parts.dark.push(box(0.03, (belt - st.ground) * 0.42, 0.5, sx * (W / 2 + 0.002), st.ground + (belt - st.ground) * 0.45, -st.wb / 2 + ar + 0.36));
  }
  if (st.louvers) {
    const z0 = st.cabin[0][0] - 0.1;
    for (let i = 0; i < 5; i++) parts.dark.push(box(W * 0.56, 0.02, 0.06, 0, bodyTopAt(st, z0 - i * 0.13) + BEV + 0.01, z0 - i * 0.13));
  }
  // exhaust (sporty: player cars + sports traffic)
  if (look.sporty || styleKey === "sport") {
    for (const sx of [-1, 1]) {
      const e = new THREE.CylinderGeometry(0.055, 0.06, 0.2, 10, 1, true);
      e.rotateX(Math.PI / 2);
      e.translate(sx * 0.42, st.ground + 0.1, -half - 0.04);
      parts.chrome.push(e);
    }
  }
  // spoilers
  const deckY = (st.body[3] ? Math.max(st.body[2][1], st.body[3][1]) : 0.9) + BEV;
  const spoiler = look.spoiler || (st.duck ? "duck" : "none");
  if (spoiler === "wing") {
    parts.trim.push(box(W - 0.2, 0.04, 0.32, 0, deckY + 0.26, -half + 0.28));
    for (const sx of [-1, 1]) parts.trim.push(box(0.05, 0.26, 0.12, sx * 0.55, deckY + 0.12, -half + 0.3));
    for (const sx of [-1, 1]) parts.trim.push(box(0.03, 0.14, 0.36, sx * (W / 2 - 0.1), deckY + 0.24, -half + 0.28));
  } else if (spoiler === "duck") {
    parts.paint.push(box(W - 0.4, 0.06, 0.22, 0, deckY + 0.02, -half + 0.22));
  } else if (spoiler === "lip") {
    parts.trim.push(box(W - 0.4, 0.04, 0.12, 0, deckY + 0.01, -half + 0.1));
  }
  // side stripe
  if (look.stripe) for (const sx of [-1, 1]) parts.accent.push(box(0.02, 0.05, st.L * 0.6, sx * (W / 2 + 0.008), belt - 0.18, 0.1));

  // turn to the game's convention: front toward -Z
  for (const list of Object.values(parts)) for (const g of list) g.rotateY(Math.PI);
  return { st, parts, belt, roof };
}

function wheelPositions(st) {
  const xs = st.W / 2 - st.wheelInset;
  return [
    { x: -xs, z: -st.wb / 2, front: true },
    { x: xs, z: -st.wb / 2, front: true },
    { x: -xs, z: st.wb / 2, front: false },
    { x: xs, z: st.wb / 2, front: false },
  ];
}

function blob(L, W) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.35, L * 1.12), blobMat());
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.renderOrder = 1;
  return m;
}

/* ================================================================== player */
/**
 * Player car: { group, body, wheels[{pivot, spin}], tailMat, flames[], dims }.
 * `body` takes lean / pitch / bounce; wheels spin around X, fronts steer.
 */
export function buildPlayerCar(car, quality = "medium") {
  const look = { ...car.look, sporty: true };
  const { st, parts } = buildParts(look.style, look);
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const add = (list, material, shadow = true) => {
    if (!list.length) return null;
    const m = new THREE.Mesh(mergeGeometries(list), material);
    m.castShadow = shadow;
    body.add(m);
    return m;
  };
  add(parts.paint, paintMat(look.paint, quality));
  add(parts.glass, glassMat(), false);
  add(parts.trim, trimMat());
  add(parts.dark, darkMat(), false);
  add(parts.chrome, chromeMat(), false);
  add(parts.accent, accentMat(look.stripe || look.accent));
  add(parts.head, headMat(), false);
  const tail = playerTailMat();
  add(parts.tail, tail, false);

  const wg = wheelGeoms(st.r, 0.28, st.spokes, quality === "low" ? 14 : 22);
  const wheels = [];
  for (const wp of wheelPositions(st)) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, st.r, wp.z);
    const spin = new THREE.Group();
    const t = new THREE.Mesh(wg.tire, tireMat());
    t.castShadow = true;
    spin.add(t, new THREE.Mesh(wg.rim, rimMat(look.rim)), new THREE.Mesh(wg.disc, chromeMat()));
    pivot.add(spin, new THREE.Mesh(wg.caliper, accentMat(look.caliper || "#c8202a")));
    group.add(pivot);
    wheels.push({ pivot, spin, front: wp.front });
  }

  // boost flames at the exhaust tips
  const flames = [];
  const flameGeo = new THREE.ConeGeometry(0.09, 0.7, 10, 1, true);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, 0.35);
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(
      flameGeo,
      new THREE.MeshBasicMaterial({ color: "#7fd8ff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    m.position.set(sx * 0.42, st.ground + 0.1, st.L / 2 + 0.1);
    m.visible = false;
    body.add(m);
    flames.push(m);
  }

  group.add(blob(st.L, st.W));
  const wheelGeo = Object.values(wg);
  return {
    group,
    body,
    wheels,
    tailMat: tail,
    flames,
    dims: { L: st.L, W: st.W, r: st.r, rearZ: st.L / 2 },
    dispose() {
      body.traverse((o) => {
        if (o.isMesh && o.parent === body && !flames.includes(o)) o.geometry.dispose();
      });
      for (const g of wheelGeo) g.dispose();
      flameGeo.dispose();
      for (const f of flames) f.material.dispose();
      group.children.forEach((c) => c.isMesh && c.geometry.dispose()); // blob
    },
  };
}

/* ================================================================== traffic */
/** visual variants per collision type (same footprint as engine/config.js) */
const TRAFFIC_VARIANTS = { sedan: ["sedan", "sport"], hatch: ["compact", "citywagon"], suv: ["suv", "pickup"], van: ["van"], truck: ["truck"] };
export const TRAFFIC_PAINTS = ["#d7dbe2", "#2b2f38", "#b8222a", "#2a5aa8", "#e3e5e8", "#5e6b74", "#2f7a55", "#c98a2a"];

const trafficCache = new Map();

/** merged geometry set for one traffic variant (shared by every car of it) */
function trafficGeometry(variant) {
  let g = trafficCache.get(variant);
  if (g) return g;
  if (variant === "truck") g = truckGeometry();
  else {
    const { st, parts } = buildParts(variant, {});
    const wg = wheelGeoms(st.r, 0.26, st.spokes, 14);
    for (const wp of wheelPositions(st)) {
      parts.trim.push(wg.tire.clone().translate(wp.x, st.r, wp.z));
      // alloy face on the outside only (flip for the left side)
      const rim = wg.rim.clone();
      if (wp.x < 0) rim.rotateY(Math.PI);
      parts.chrome.push(rim.translate(wp.x, st.r, wp.z));
    }
    for (const x of Object.values(wg)) x.dispose();
    g = { L: st.L, W: st.W };
    for (const k of Object.keys(parts)) g[k] = parts[k].length ? mergeGeometries(parts[k]) : null;
  }
  trafficCache.set(variant, g);
  return g;
}

function truckGeometry() {
  // box truck: cab with sloped windscreen, sleeper roof fairing + cargo box, 9.2 m long
  const parts = { paint: [], glass: [], trim: [], dark: [], head: [], tail: [], chrome: [], cargo: [] };
  const W = 2.36;
  const L = 9.2;
  const half = L / 2;
  const cabL = 2.2;
  const cabFront = -half;
  parts.paint.push(box(W - 0.06, 1.5, cabL, 0, 1.45, cabFront + cabL / 2));
  parts.paint.push(box(W - 0.2, 0.9, cabL - 0.3, 0, 2.6, cabFront + cabL / 2 + 0.1));
  const fairing = box(W - 0.24, 0.5, 0.9, 0, 3.25, cabFront + cabL - 0.5);
  parts.paint.push(fairing);
  parts.glass.push(box(W - 0.3, 0.7, 0.05, 0, 2.55, cabFront - 0.02 + 0.18));
  for (const sx of [-1, 1]) parts.glass.push(box(0.04, 0.6, 1.0, sx * (W / 2 - 0.1), 2.55, cabFront + 0.8));
  parts.dark.push(box(W * 0.62, 0.62, 0.06, 0, 1.25, cabFront - 0.02)); // grille
  for (let i = 0; i < 5; i++) parts.chrome.push(box(W * 0.6, 0.03, 0.03, 0, 1.0 + i * 0.13, cabFront - 0.06));
  parts.trim.push(box(W, 0.3, 0.16, 0, 0.62, cabFront - 0.04)); // bumper
  for (const sx of [-1, 1]) {
    parts.dark.push(box(0.4, 0.22, 0.06, sx * 0.82, 0.92, cabFront - 0.04));
    parts.head.push(box(0.34, 0.16, 0.06, sx * 0.82, 0.92, cabFront - 0.06));
    parts.chrome.push(box(0.06, 0.06, 0.5, sx * (W / 2 + 0.12), 2.5, cabFront + 0.55)); // mirror arms
    parts.dark.push(box(0.08, 0.36, 0.22, sx * (W / 2 + 0.16), 2.4, cabFront + 0.35)); // mirrors
    parts.chrome.push(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 10).translate(sx * (W / 2 - 0.05), 2.0, cabFront + cabL - 0.05)); // stacks
    parts.trim.push(box(0.08, 0.5, 4.6, sx * (W / 2 - 0.02), 0.72, 0.6)); // side skirts
  }
  // cargo box with rib lines
  const boxL = L - cabL - 0.25;
  const bz = cabFront + cabL + 0.25 + boxL / 2;
  parts.cargo.push(box(W, 2.75, boxL, 0, 1.0 + 2.75 / 2, bz));
  for (let i = 0; i <= 6; i++) for (const sx of [-1, 1]) parts.trim.push(box(0.03, 2.7, 0.05, sx * (W / 2 + 0.01), 2.37, bz - boxL / 2 + 0.1 + (i * (boxL - 0.2)) / 6));
  parts.trim.push(box(W - 0.1, 0.12, L - 0.4, 0, 0.62, 0.1));
  parts.trim.push(box(W, 0.18, 0.12, 0, 0.7, half - 0.05));
  parts.dark.push(box(0.02, 2.6, 0.02, 0, 2.38, half + 0.01)); // rear door seam
  for (const sx of [-1, 1]) {
    parts.dark.push(box(0.28, 0.36, 0.05, sx * 0.95, 1.05, half + 0.01));
    parts.tail.push(box(0.22, 0.3, 0.06, sx * 0.95, 1.05, half + 0.03));
  }
  // wheels: front axle + tandem rear, rounded tyres, steel hubs
  const wg = wheelGeoms(0.5, 0.36, 8, 16);
  for (const z of [cabFront + 1.3, half - 2.4, half - 1.3]) {
    for (const sx of [-1, 1]) {
      parts.trim.push(wg.tire.clone().translate(sx * (W / 2 - 0.2), 0.5, z));
      const rim = wg.rim.clone();
      if (sx < 0) rim.rotateY(Math.PI);
      parts.chrome.push(rim.translate(sx * (W / 2 - 0.2), 0.5, z));
    }
  }
  for (const x of Object.values(wg)) x.dispose();
  const g = { L, W };
  for (const k of Object.keys(parts)) g[k] = parts[k].length ? mergeGeometries(parts[k]) : null;
  return g;
}

let variantTick = 0;
/** A traffic vehicle view: a group of ≤ 8 merged meshes. Paint is swappable. */
export function buildTraffic(type, variant) {
  const list = TRAFFIC_VARIANTS[type] || [type];
  const v = variant ?? list[variantTick++ % list.length];
  const g = trafficGeometry(v);
  const group = new THREE.Group();
  const meshes = {};
  const MATS = {
    paint: paintMat(TRAFFIC_PAINTS[0]),
    glass: glassMat(),
    trim: trimMat(),
    dark: darkMat(),
    head: headMat(),
    tail: tailMat(),
    chrome: chromeMat(),
    cargo: paintMat("#e9ebee"),
  };
  for (const k of Object.keys(MATS)) {
    if (!g[k]) continue;
    const m = new THREE.Mesh(g[k], MATS[k]);
    m.castShadow = k === "paint" || k === "cargo";
    group.add(m);
    meshes[k] = m;
  }
  group.add(blob(g.L, g.W));
  return {
    group,
    type,
    variant: v,
    tailY: STYLES[v] ? STYLES[v].tl.y : null,
    setPaint(i) {
      if (meshes.paint) meshes.paint.material = paintMat(TRAFFIC_PAINTS[i % TRAFFIC_PAINTS.length]);
    },
  };
}
export function disposeVehicleGeometry() {
  for (const g of trafficCache.values()) for (const v of Object.values(g)) if (v && v.dispose) v.dispose();
  trafficCache.clear();
  if (darkMat.m) {
    darkMat.m.dispose();
    darkMat.m = null;
  }
}

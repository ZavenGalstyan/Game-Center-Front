/**
 * Hulk: Open World 3D — instanced rendering of every prop.
 *
 * One InstancedMesh pair (coloured body + fixed-colour details) per prop
 * type; each sim prop owns a slot and its instance matrix / colour is only
 * rewritten when its `ver` changes (moving, carried, damaged, destroyed).
 * Damage states read at a glance: damaged = darker + dented, destroyed =
 * charred wreck (cars) or gone; toppled lamps rotate about their base;
 * thrown props tumble about their centre.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stripeTex } from "./textures.js";

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x = 0, y = 0, z = 0, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
const merge = (list) => {
  const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  list.forEach((x) => x.dispose());
  return g;
};
/** give a geometry a flat vertex colour (detail / glow meshes of vehicles use vertex colours) */
const paint = (g, hex) => {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
};
/** side-profile solid: pts are [z, y] (front = +z), extruded across the car width w, centred on x0 */
function side(pts, w, { x0 = 0, bevel = 0, arches = null, yb = 0 } = {}) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  // bottom edge rear → front, notched by the wheel arches
  if (arches) {
    for (const [z, yc, r] of arches) {
      s.lineTo(z - r, yb);
      s.absarc(z, yc, r, Math.PI, 0, true);
      s.lineTo(z + r, yb);
    }
  }
  s.closePath();
  const d = Math.max(0.01, w - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, curveSegments: 5, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1 });
  g.translate(0, 0, -d / 2);
  g.rotateY(-Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}
/** a thin strip along the profile segment a → b (pillars), t thick, w wide, at x0 */
const strip = (a, b, t, w, x0) => {
  const dz = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dz, dy);
  const nz = (-dy / l) * (t / 2);
  const ny = (dz / l) * (t / 2);
  return side([[a[0] + nz, a[1] + ny], [b[0] + nz, b[1] + ny], [b[0] - nz, b[1] - ny], [a[0] - nz, a[1] - ny]], w, { x0 });
};

/**
 * Low-poly vehicle models: a bevelled side-profile hull with wheel arches,
 * a glass cabin under a body-coloured roof and pillars, wheels with rims,
 * bumpers, grille, mirrors and glowing lamps. Three meshes per model:
 * body (instance colour), detail (vertex colours), glow (unlit lamps).
 * Every model fits the sim's collision box for its prop type.
 */
const MODELS = {
  sedan: {
    W: 1.9, hull: [[2.26, 0.34], [2.3, 0.62], [2.16, 0.84], [0.95, 0.96], [-1.45, 0.99], [-2.12, 0.92], [-2.26, 0.68], [-2.25, 0.34]],
    cabin: [[0.95, 0.95], [0.2, 1.42], [-0.85, 1.44], [-1.5, 0.98]], wheels: [1.38, -1.38], r: 0.36,
    lampF: [2.24, 0.74], lampR: [-2.23, 0.8],
  },
  hatch: {
    W: 1.84, hull: [[2.06, 0.34], [2.1, 0.62], [1.96, 0.86], [0.85, 0.98], [-1.92, 1.0], [-2.06, 0.9], [-2.07, 0.34]],
    cabin: [[0.85, 0.97], [0.12, 1.46], [-1.6, 1.47], [-1.98, 1.0]], wheels: [1.3, -1.32], r: 0.35,
    lampF: [2.04, 0.75], lampR: [-2.05, 0.82],
  },
  coupe: {
    W: 1.94, hull: [[2.26, 0.3], [2.32, 0.55], [2.12, 0.75], [0.75, 0.87], [-1.6, 0.91], [-2.22, 0.86], [-2.3, 0.6], [-2.27, 0.3]],
    cabin: [[0.75, 0.86], [-0.12, 1.25], [-0.9, 1.26], [-1.8, 0.9]], wheels: [1.42, -1.4], r: 0.37,
    lampF: [2.24, 0.66], lampR: [-2.27, 0.74], spoiler: true,
  },
  suv: {
    W: 1.98, hull: [[2.28, 0.44], [2.31, 0.8], [2.18, 1.02], [1.15, 1.12], [-2.22, 1.14], [-2.3, 1.02], [-2.3, 0.44]],
    cabin: [[1.15, 1.11], [0.5, 1.68], [-2.0, 1.7], [-2.2, 1.13]], wheels: [1.45, -1.45], r: 0.42,
    lampF: [2.27, 0.9], lampR: [-2.28, 0.95], rails: true,
  },
  van: {
    W: 2.22, hull: [[2.56, 0.42], [2.6, 0.9], [2.45, 1.16], [1.86, 1.3], [1.26, 2.2], [1.0, 2.28], [-2.5, 2.3], [-2.6, 2.16], [-2.6, 0.42]],
    cabin: null, wheels: [1.72, -1.72], r: 0.4,
    lampF: [2.55, 1.0], lampR: [-2.6, 1.05],
  },
};
const GLASS = "#1c2733";
const TRIM = "#202327";

function carGeo(model, { taxi = false } = {}) {
  const M = MODELS[model];
  const { W, r } = M;
  const L2 = Math.max(...M.hull.map((p) => p[0]));
  const yb = M.hull[0][1];
  const arches = [[M.wheels[1], r, r + 0.07], [M.wheels[0], r, r + 0.07]];
  const body = [side(M.hull, W, { bevel: 0.07, arches, yb })];
  const det = [];
  const glow = [];
  const C = M.cabin;
  if (C) {
    const cw = W * 0.82;
    det.push(paint(side(C, cw), GLASS));
    // roof, pillars (A, B, C)
    const [, c1, c2] = C;
    body.push(side([[c1[0] + 0.04, c1[1] - 0.02], [c2[0] - 0.04, c2[1] - 0.02], [c2[0] - 0.08, c2[1] + 0.05], [c1[0] - 0.02, c1[1] + 0.05]], cw + 0.06, { bevel: 0.02 }));
    const bz = (c1[0] + c2[0]) / 2 - 0.05;
    for (const sx of [1, -1]) {
      const x = (sx * cw) / 2;
      body.push(strip(C[0], C[1], 0.09, 0.06, x), strip(C[2], C[3], 0.14, 0.06, x), strip([bz, C[0][1]], [bz, c1[1] + 0.01], 0.11, 0.06, x));
      // mirror on a short stalk at the A-pillar base
      body.push(box(0.16, 0.12, 0.1, sx * (W / 2 + 0.06), C[0][1] + 0.08, C[0][0] - 0.12));
      det.push(paint(box(0.03, 0.08, 0.06, sx * (W / 2 + 0.145), C[0][1] + 0.08, C[0][0] - 0.12), "#9aa7b2"));
    }
    if (M.rails) for (const sx of [1, -1]) det.push(paint(box(0.05, 0.06, c1[0] - c2[0], sx * cw * 0.4, c2[1] + 0.08, (c1[0] + c2[0]) / 2), TRIM));
    if (M.spoiler) {
      body.push(box(W * 0.84, 0.04, 0.26, 0, M.hull.at(-3)[1] + 0.16, -L2 + 0.22));
      for (const sx of [1, -1]) det.push(paint(box(0.05, 0.14, 0.08, sx * W * 0.3, M.hull.at(-3)[1] + 0.07, -L2 + 0.24), TRIM));
    }
    if (taxi) {
      det.push(paint(box(0.62, 0.06, 0.3, 0, c1[1] + 0.07, (c1[0] + c2[0]) / 2), TRIM));
      glow.push(paint(box(0.56, 0.2, 0.26, 0, c1[1] + 0.2, (c1[0] + c2[0]) / 2), "#fff1b8"));
    }
  } else {
    // van: windscreen + cab side windows + a rear side window, all slightly proud of the hull
    det.push(paint(side([[1.9, 1.33], [1.3, 2.17], [0.55, 2.17], [0.55, 1.33]], W + 0.02), GLASS));
    det.push(paint(side([[1.98, 1.36], [1.4, 2.16], [1.2, 2.16], [1.78, 1.36]], W * 0.88), GLASS));
    for (const sx of [1, -1]) {
      det.push(paint(box(0.02, 0.62, 1.6, (sx * (W + 0.02)) / 2, 1.78, -1.5), GLASS));
      body.push(box(0.16, 0.14, 0.1, sx * (W / 2 + 0.06), 1.5, 1.7));
      det.push(paint(box(0.03, 0.1, 0.06, sx * (W / 2 + 0.145), 1.5, 1.7), "#9aa7b2"));
    }
    det.push(paint(box(0.04, 0.05, 2.2, 0, 1.05, 0).translate((W + 0.01) / 2, 0, -0.4), TRIM), paint(box(0.04, 0.05, 2.2, 0, 1.05, 0).translate(-(W + 0.01) / 2, 0, -0.4), TRIM));
  }
  // wheels: tyre, rim, hub
  for (const z of M.wheels) {
    for (const sx of [1, -1]) {
      const x = sx * (W / 2 - 0.14);
      det.push(paint(new THREE.CylinderGeometry(r, r, 0.26, 14).rotateZ(Math.PI / 2).translate(x, r, z), "#151618"));
      det.push(paint(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.27, 10).rotateZ(Math.PI / 2).translate(x + sx * 0.005, r, z), "#c4c8cd"));
      det.push(paint(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.28, 6).rotateZ(Math.PI / 2).translate(x + sx * 0.01, r, z), "#6c7178"));
    }
  }
  // bumpers, grille, side skirts, plates
  const [lfz, lfy] = M.lampF;
  const [lrz, lry] = M.lampR;
  det.push(paint(box(W * 0.98, 0.2, 0.2, 0, yb + 0.1, L2 - 0.05), TRIM), paint(box(W * 0.98, 0.2, 0.2, 0, yb + 0.1, -L2 + 0.05), TRIM));
  det.push(paint(box(W * 0.46, 0.14, 0.05, 0, lfy - 0.02, lfz - 0.01), "#111316"));
  det.push(paint(box(0.42, 0.12, 0.03, 0, yb + 0.12, L2 + 0.06), "#eceae3"), paint(box(0.42, 0.12, 0.03, 0, yb + 0.12, -L2 - 0.06), "#eceae3"));
  for (const sx of [1, -1]) det.push(paint(box(0.04, 0.08, (M.wheels[0] - M.wheels[1]) - r * 2 - 0.2, sx * (W / 2 + 0.005), yb + 0.06, (M.wheels[0] + M.wheels[1]) / 2), TRIM));
  // lamps (proud of the bevelled hull): headlights, indicators, tail lights
  for (const sx of [1, -1]) {
    glow.push(paint(box(0.42, 0.16, 0.12, sx * (W / 2 - 0.33), lfy, lfz + 0.04), "#fff6dc"));
    glow.push(paint(box(0.12, 0.1, 0.12, sx * (W / 2 - 0.08), lfy - 0.01, lfz + 0.02), "#ffab2e"));
    glow.push(paint(box(0.38, 0.16, 0.12, sx * (W / 2 - 0.27), lry, lrz - 0.04), "#d21f1a"));
  }
  return { body: merge(body), detail: merge(det), glow: merge(glow), detailColor: "#ffffff", detailVC: true };
}

const CAR_MODELS = ["car:sedan", "car:hatch", "car:coupe", "car:suv"];
const isVehicle = (type) => type === "car" || type === "van" || type === "taxi";
/** instancing key: plain cars pick one of four body styles from their colour seed */
const renderKey = (p) => (p.type === "car" ? CAR_MODELS[Math.floor((p.color >>> 0) / 10) % CAR_MODELS.length] : p.type);

const SPECS = {
  "car:sedan": { ...carGeo("sedan"), bodyColor: null },
  "car:hatch": { ...carGeo("hatch"), bodyColor: null },
  "car:coupe": { ...carGeo("coupe"), bodyColor: null },
  "car:suv": { ...carGeo("suv"), bodyColor: null },
  taxi: { ...carGeo("sedan", { taxi: true }), bodyColor: "#f2c12e" },
  van: { ...carGeo("van"), bodyColor: null },
  barrel: { body: merge([cyl(0.45, 0.45, 1.24, 0, 0.62, 0, 14)]), detail: merge([cyl(0.47, 0.47, 0.07, 0, 0.3, 0, 14), cyl(0.47, 0.47, 0.07, 0, 0.95, 0, 14)]), bodyColor: null, detailColor: "#2a2a2a" },
  crate: { body: box(1.6, 1.6, 1.6, 0, 0.8, 0), detail: merge([box(1.64, 0.14, 1.64, 0, 0.1, 0), box(1.64, 0.14, 1.64, 0, 1.5, 0), box(0.14, 1.64, 1.64, 0, 0.8, 0)]), bodyColor: "#a77a47", detailColor: "#6e4f2c" },
  mcrate: { body: box(2.2, 1.3, 1.5, 0, 0.65, 0), detail: merge([box(2.24, 0.1, 1.54, 0, 1.25, 0), box(0.12, 1.32, 1.54, 0.6, 0.65, 0), box(0.12, 1.32, 1.54, -0.6, 0.65, 0)]), bodyColor: "#4f5a3b", detailColor: "#2e3324" },
  concrete: {
    body: (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.45, 0);
      s.lineTo(0.45, 0);
      s.lineTo(0.2, 0.35);
      s.lineTo(0.14, 1.1);
      s.lineTo(-0.14, 1.1);
      s.lineTo(-0.2, 0.35);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 3.0, bevelEnabled: false });
      g.rotateY(Math.PI / 2);
      g.translate(-1.5, 0, 0);
      return g;
    })(),
    detail: null,
    bodyColor: "#b5b0a6",
  },
  bench: { body: merge([box(2.0, 0.1, 0.5, 0, 0.5, 0), box(2.0, 0.45, 0.08, 0, 0.8, -0.24)]), detail: merge([box(0.08, 0.5, 0.5, 0.85, 0.25, 0), box(0.08, 0.5, 0.5, -0.85, 0.25, 0)]), bodyColor: "#8a5a34", detailColor: "#2b2b2b" },
  bin: { body: cyl(0.33, 0.3, 0.95, 0, 0.48, 0, 10), detail: cyl(0.36, 0.36, 0.08, 0, 0.98, 0, 10), bodyColor: "#2f5a3a", detailColor: "#222" },
  hydrant: { body: merge([cyl(0.18, 0.2, 0.7, 0, 0.35, 0, 10), cyl(0.12, 0.18, 0.2, 0, 0.8, 0, 10), box(0.55, 0.12, 0.12, 0, 0.5, 0)]), detail: null, bodyColor: "#c0302a" },
  lamp: { body: merge([cyl(0.09, 0.14, 6.4, 0, 3.2, 0, 8), box(0.08, 0.08, 1.6, 0, 6.3, 0.75)]), detail: box(0.45, 0.16, 0.7, 0, 6.2, 1.5), bodyColor: "#3a3f45", detailColor: "#fff3c8", detailEmissive: true },
  light: { body: merge([cyl(0.1, 0.12, 5.8, 0, 2.9, 0, 8), box(0.1, 0.1, 3.4, 0, 5.6, 1.7), box(0.45, 1.1, 0.4, 0, 5.1, 3.2)]), detail: merge([box(0.2, 0.2, 0.06, 0, 5.45, 3.42), box(0.2, 0.2, 0.06, 0, 5.1, 3.42), box(0.2, 0.2, 0.06, 0, 4.75, 3.42)]), bodyColor: "#2f3338", detailColor: "#ff5a3a", detailEmissive: true },
  fence: { body: merge([box(4.0, 0.12, 0.08, 0, 0.35, 0), box(4.0, 0.12, 0.08, 0, 0.95, 0), ...Array.from({ length: 9 }, (_, i) => box(0.16, 1.2, 0.06, -1.8 + i * 0.45, 0.6, 0.02))]), detail: null, bodyColor: "#ece6da" },
  barricade: { body: box(5.2, 1.5, 0.9, 0, 0.75, 0), detail: null, bodyColor: "#ffffff", striped: true },
  sandbag: { body: merge(Array.from({ length: 6 }, (_, i) => new THREE.CapsuleGeometry(0.28, 0.7, 3, 8).rotateZ(Math.PI / 2).translate(-0.85 + (i % 3) * 0.85, 0.28 + Math.floor(i / 3) * 0.5, 0))), detail: null, bodyColor: "#a6946a" },
  wallSec: { body: box(10, 6, 1.2, 0, 3, 0), detail: merge([box(10.2, 0.4, 1.3, 0, 6.1, 0), box(0.4, 6, 1.3, -4.9, 3, 0), box(0.4, 6, 1.3, 4.9, 3, 0)]), bodyColor: "#8e939a", detailColor: "#5d6268" },
  generator: { body: box(2.8, 2.0, 2.0, 0, 1.0, 0), detail: merge([box(2.9, 0.3, 2.1, 0, 2.1, 0), cyl(0.18, 0.18, 1.2, 0.8, 2.6, 0.5, 8), box(0.4, 0.8, 0.1, 0, 1.1, 1.02)]), bodyColor: "#d6a72a", detailColor: "#2b2e31" },
  fuelTank: { body: cyl(2.2, 2.2, 4.8, 0, 2.6, 0, 18), detail: merge([cyl(2.25, 2.25, 0.5, 0, 2.6, 0, 18), cyl(1.0, 2.2, 0.6, 0, 5.3, 0, 18), box(0.3, 5.2, 0.3, 2.2, 2.6, 0)]), bodyColor: "#e4e0d6", detailColor: "#b8332a" },
  reactor: { body: merge([cyl(2.4, 2.4, 5.6, 0, 2.8, 0, 20), cyl(1.6, 2.4, 0.8, 0, 6.0, 0, 20)]), detail: merge([cyl(2.45, 2.45, 0.35, 0, 1.5, 0, 20), cyl(2.45, 2.45, 0.35, 0, 3.0, 0, 20), cyl(2.45, 2.45, 0.35, 0, 4.5, 0, 20)]), bodyColor: "#55606b", detailColor: "#5af0ff", detailEmissive: true },
  debris: {
    body: merge(Array.from({ length: 7 }, (_, i) => box(1.2 + (i % 3) * 0.5, 0.6 + (i % 2) * 0.5, 1.0 + (i % 4) * 0.3, -1.2 + (i % 4) * 0.8, 0.4 + (i % 3) * 0.3, -0.7 + (i % 3) * 0.6).rotateY(i * 0.7))),
    detail: merge([box(0.15, 2.6, 0.15, 0.6, 1.0, 0.2).rotateZ(0.6), box(0.15, 2.2, 0.15, -0.8, 0.9, -0.3).rotateZ(-0.7)]),
    bodyColor: "#8c8478",
    detailColor: "#5a3d2a",
  },
  shieldGen: { body: merge([cyl(1.0, 1.3, 2.6, 0, 1.3, 0, 10), box(2.2, 0.5, 2.2, 0, 0.25, 0)]), detail: merge([cyl(0.5, 0.5, 1.0, 0, 3.0, 0, 12), cyl(0.15, 0.15, 1.6, 0, 3.8, 0, 6)]), bodyColor: "#2b3240", detailColor: "#3ff2ff", detailEmissive: true },
  target: { body: box(2.8, 2.8, 0.3, 0, 1.4, 0), detail: null, bodyColor: "#ffffff" },
};
const CAR_COLORS = ["#b8332a", "#2a5fb8", "#e8e6e0", "#1f1f22", "#7d8288", "#2f7a4a", "#d8c25a", "#6b2a7a", "#c46a2a", "#3a4a5a"].map((c) => new THREE.Color(c));

export function createPropRenderer(scene, { shadows = true } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const types = new Map(); // type → { body, detail, cap, used, free[] }
  const mats = [];
  const stripe = stripeTex();
  stripe.repeat.set(1, 1);
  function makeType(type, cap) {
    const S = SPECS[type];
    const veh = isVehicle(type.split(":")[0]);
    const bodyMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: veh ? 0.32 : 0.8, metalness: veh ? 0.45 : 0.1, map: S.striped ? stripe : null });
    mats.push(bodyMat);
    const body = new THREE.InstancedMesh(S.body, bodyMat, cap);
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.castShadow = shadows;
    body.receiveShadow = shadows;
    body.count = 0; // drawn up to the used high-water mark (see alloc)
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++) {
      body.setMatrixAt(i, zero);
      body.setColorAt(i, new THREE.Color(S.bodyColor || "#ffffff"));
    }
    group.add(body);
    let detail = null;
    if (S.detail) {
      const dm = new THREE.MeshStandardMaterial({ color: S.detailColor || "#222", vertexColors: !!S.detailVC, roughness: S.detailVC ? 0.3 : 0.5, metalness: 0.3, emissive: S.detailEmissive ? S.detailColor : "#000", emissiveIntensity: S.detailEmissive ? 1.3 : 0 });
      mats.push(dm);
      detail = new THREE.InstancedMesh(S.detail, dm, cap);
      detail.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      detail.castShadow = shadows && type !== "lamp";
      detail.count = 0;
      for (let i = 0; i < cap; i++) detail.setMatrixAt(i, zero);
      group.add(detail);
    }
    // unlit lamps (vehicles): hidden on wrecks
    let glow = null;
    if (S.glow) {
      const gm = new THREE.MeshBasicMaterial({ vertexColors: true });
      mats.push(gm);
      glow = new THREE.InstancedMesh(S.glow, gm, cap);
      glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      glow.count = 0;
      for (let i = 0; i < cap; i++) glow.setMatrixAt(i, zero);
      group.add(glow);
    }
    return { body, detail, glow, cap, next: 0, free: [] };
  }
  function grow(type) {
    const old = types.get(type);
    const t = makeType(type, Math.ceil(old.cap * 1.6) + 32);
    for (let i = 0; i < old.cap; i++) {
      const m = new THREE.Matrix4();
      old.body.getMatrixAt(i, m);
      t.body.setMatrixAt(i, m);
      const c = new THREE.Color();
      old.body.getColorAt(i, c);
      t.body.setColorAt(i, c);
      if (old.detail) {
        old.detail.getMatrixAt(i, m);
        t.detail.setMatrixAt(i, m);
      }
      if (old.glow) {
        old.glow.getMatrixAt(i, m);
        t.glow.setMatrixAt(i, m);
      }
    }
    t.next = old.next;
    t.free = old.free;
    drawn(t);
    group.remove(old.body);
    old.body.dispose();
    if (old.detail) {
      group.remove(old.detail);
      old.detail.dispose();
    }
    if (old.glow) {
      group.remove(old.glow);
      old.glow.dispose();
    }
    types.set(type, t);
    return t;
  }
  const slots = []; // prop index → {type, i, ver}
  const m4 = new THREE.Matrix4();
  const mT = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);

  function alloc(type) {
    let t = types.get(type);
    if (!t) {
      t = makeType(type, 64);
      types.set(type, t);
    }
    if (t.free.length) return t.free.pop();
    if (t.next >= t.cap) t = grow(type);
    const i = t.next++;
    drawn(t);
    return i;
  }
  /** only the used slots are drawn — empty pool slots would still cost vertex work */
  function drawn(t) {
    t.body.count = t.next;
    if (t.detail) t.detail.count = t.next;
    if (t.glow) t.glow.count = t.next;
  }
  function release(slot) {
    const t = types.get(slot.type);
    t.body.setMatrixAt(slot.i, zero);
    if (t.detail) t.detail.setMatrixAt(slot.i, zero);
    if (t.glow) t.glow.setMatrixAt(slot.i, zero);
    t.body.instanceMatrix.needsUpdate = true;
    if (t.detail) t.detail.instanceMatrix.needsUpdate = true;
    if (t.glow) t.glow.instanceMatrix.needsUpdate = true;
    t.free.push(slot.i);
  }

  /** initial bulk allocation sized to the city's prop counts */
  function reserve(props) {
    const counts = {};
    for (const p of props) counts[renderKey(p)] = (counts[renderKey(p)] || 0) + 1;
    for (const [type, n] of Object.entries(counts)) if (!types.has(type)) types.set(type, makeType(type, n + 48));
  }

  function writeProp(p, slot) {
    const t = types.get(slot.type);
    if (p.mode === "gone") {
      t.body.setMatrixAt(slot.i, zero);
      if (t.detail) t.detail.setMatrixAt(slot.i, zero);
      if (t.glow) t.glow.setMatrixAt(slot.i, zero);
      return t;
    }
    const d = p.def;
    const wreck = p.state === 2;
    // pose: base at (x, y, z), yaw rot; topple (lamps) about the base; tumble about the centre
    if ((p.type === "lamp" || p.type === "light") && p.rx) {
      e.set(0, p.fallYaw || 0, 0);
      q.setFromEuler(e);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.rx);
      q.multiply(tilt);
      const yaw2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot - (p.fallYaw || 0));
      q.multiply(yaw2);
      v.set(p.x, p.y, p.z);
      sc.set(1, 1, 1);
      m4.compose(v, q, sc);
    } else {
      e.set(0, p.rot, 0, "YXZ");
      q.setFromEuler(e);
      if (p.rx) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.rx));
      v.set(p.x, p.y + d.hy, p.z);
      sc.set(1, wreck && isVehicle(p.type) ? 0.72 : 1, 1);
      m4.compose(v, q, sc);
      mT.makeTranslation(0, -d.hy, 0);
      m4.multiply(mT);
    }
    t.body.setMatrixAt(slot.i, m4);
    if (t.detail) t.detail.setMatrixAt(slot.i, m4);
    if (t.glow) t.glow.setMatrixAt(slot.i, wreck ? zero : m4);
    // colour: palette for cars, darken by damage, charred wrecks
    const S = SPECS[slot.type];
    if (S.bodyColor) col.set(S.bodyColor);
    else if (p.type === "barrel") col.set(p.red ? "#b8332a" : "#2a5fb8");
    else if (p.military) col.set("#4f5a3b");
    else col.copy(CAR_COLORS[(p.color >>> 0) % CAR_COLORS.length]);
    if (p.state === 1) col.multiplyScalar(0.72);
    if (wreck) col.set(p.burnt ? "#1a1816" : "#2c2824");
    if (p.inert && p.type === "reactor") col.multiplyScalar(0.9);
    t.body.setColorAt(slot.i, col);
    return t;
  }

  return {
    group,
    reserve,
    /** sync every prop whose version changed */
    sync(props) {
      const dirty = new Set();
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        let slot = slots[i];
        const key = renderKey(p);
        if (slot && slot.type !== key) {
          release(slot);
          dirty.add(slot.type);
          slot = slots[i] = null;
        }
        if (!slot) {
          if (p.mode === "gone") continue;
          slot = slots[i] = { type: key, i: alloc(key), ver: -1 };
        }
        if (slot.ver === p.ver) continue;
        slot.ver = p.ver;
        writeProp(p, slot);
        dirty.add(key);
      }
      for (const type of dirty) {
        const t = types.get(type);
        t.body.instanceMatrix.needsUpdate = true;
        if (t.body.instanceColor) t.body.instanceColor.needsUpdate = true;
        if (t.detail) t.detail.instanceMatrix.needsUpdate = true;
        if (t.glow) t.glow.instanceMatrix.needsUpdate = true;
        t.body.computeBoundingSphere();
        if (t.detail) t.detail.computeBoundingSphere();
        if (t.glow) t.glow.computeBoundingSphere();
      }
    },
    reset() {
      for (const s of slots) if (s) release(s);
      slots.length = 0;
    },
    dispose() {
      for (const t of types.values()) {
        t.body.dispose();
        if (t.detail) t.detail.dispose();
        if (t.glow) t.glow.dispose();
      }
      for (const m of mats) m.dispose();
      for (const S of Object.values(SPECS)) {
        // shared geometries live for the module; nothing to free per instance
        void S;
      }
      scene.remove(group);
    },
  };
}

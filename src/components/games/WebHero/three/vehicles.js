/**
 * Web Hero — street vehicles: parked cars (engine colliders) and moving
 * traffic (visual only). Original procedural models, four body types:
 *
 *   sedan · suv · taxi (sedan + roof sign + checker strip) · van
 *
 * Each body is a side profile extruded across the car with rounded
 * (bevelled) edges and real wheel arches cut out, a narrower greenhouse on
 * top, glass (side windows, windscreen, rear window), head / tail lights,
 * grille, bumpers, plates, side skirts, door seams + handles and mirrors.
 * Wheels are lathed tyres with spoked rims.
 *
 * Draw-call budget: per body type the parts are merged into 4 geometries
 * (paint · glass+chrome · trim · lights; per-vertex colours where a material
 * holds several tones) and drawn as InstancedMeshes; every wheel of every
 * vehicle is one more InstancedMesh. ≈ 17 draw calls for all vehicles.
 *
 * Models face +Z, wheels on the ground (y = 0), centred on the wheelbase.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const KINDS = ["sedan", "suv", "taxi", "van"];

// side-profile dimensions (metres; z forward, y up)
const SPEC = {
  sedan: { L: 4.5, W: 1.8, yb: 0.3, R: 0.33, zf: 1.36, zr: -1.36, nose: 0.74, belt: 0.92, ws: 0.72, roofF: 0.02, roofR: -0.88, back: -1.42, deck: 0.95, roof: 1.42, Wc: 1.5 },
  suv: { L: 4.62, W: 1.9, yb: 0.4, R: 0.38, zf: 1.42, zr: -1.42, nose: 0.95, belt: 1.1, ws: 0.92, roofF: 0.22, roofR: -1.98, back: -2.2, deck: 1.1, roof: 1.76, Wc: 1.62, hatch: true },
  van: { L: 4.95, W: 1.95, yb: 0.34, R: 0.35, zf: 1.72, zr: -1.42, nose: 0.92, belt: 1.05, ws: 1.62, roofF: 1.0, roofR: -2.37, back: -2.41, deck: 1.05, roof: 2.08, Wc: 1.82, cargo: true },
};
SPEC.taxi = { ...SPEC.sedan, taxi: true };

const BEV = 0.06; // body edge rounding
const BEVC = 0.045; // greenhouse edge rounding
const TRACK = 0.21; // wheel inset from the body side

// vertex colours (linear-ish sRGB) for the multi-tone materials
const COL = {
  glass: [0.05, 0.07, 0.09],
  chrome: [0.82, 0.83, 0.85],
  black: [0.045, 0.045, 0.05],
  plastic: [0.11, 0.11, 0.12],
  plate: [0.88, 0.88, 0.84],
  checker: [0.06, 0.06, 0.06],
  head: [1, 0.98, 0.9],
  amber: [1, 0.55, 0.08],
  tail: [0.85, 0.04, 0.04],
  taxiSign: [1, 0.93, 0.62],
};

/* ------------------------------------------------------------------ geometry helpers */
function prep(g, col) {
  let o = g.index ? g.toNonIndexed() : g;
  if (o !== g) g.dispose();
  for (const k of Object.keys(o.attributes)) if (k !== "position" && k !== "normal") o.deleteAttribute(k);
  if (col) {
    const n = o.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(col, i * 3);
    o.setAttribute("color", new THREE.BufferAttribute(c, 3));
  }
  return o;
}
function boxAt(w, h, d, x, y, z, col, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return prep(g, col);
}
/** extrude a side profile (shape x = car z, shape y = height) across width w */
function extrudeProfile(shape, w, bev, curveSegments = 8) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, w - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments });
  g.translate(0, 0, -(w - 2 * bev) / 2);
  g.rotateY(-Math.PI / 2); // shape x → world +z, extrusion → world x
  return g;
}
/**
 * a flat quad lying on the slope (z0,y0)→(z1,y1), pushed out along its
 * normal (0, −dz, dy)/len. Pass the end with the larger z first (z1 < z0) so
 * the quad faces up and out of the cabin.
 */
function slopeQuad(z0, y0, z1, y1, width, out, trim, col) {
  const dz = z1 - z0;
  const dy = y1 - y0;
  const len = Math.hypot(dz, dy);
  const g = new THREE.PlaneGeometry(width, Math.max(0.05, len - trim * 2));
  g.rotateX(Math.atan2(dz, dy));
  g.translate(0, (y0 + y1) / 2 - (dz / len) * out, (z0 + z1) / 2 + (dy / len) * out);
  return prep(g, col);
}
const lerp = (a, b, k) => a + (b - a) * k;

/* ------------------------------------------------------------------ body builder */
function buildBody(S) {
  const paint = [];
  const glass = [];
  const trim = [];
  const lights = [];
  const f = S.L / 2 - BEV; // profile extents (the bevel adds BEV all round)
  const r = -S.L / 2 + BEV;
  const yb = S.yb;
  const Ra = S.R + 0.07; // arch radius
  const hw = S.W / 2;

  // ---- lower body with wheel arches
  const sh = new THREE.Shape();
  sh.moveTo(r + 0.16, yb);
  sh.lineTo(S.zr - Ra, yb);
  sh.absarc(S.zr, yb, Ra, Math.PI, 0, true);
  sh.lineTo(S.zf - Ra, yb);
  sh.absarc(S.zf, yb, Ra, Math.PI, 0, true);
  sh.lineTo(f - 0.18, yb);
  sh.quadraticCurveTo(f, yb, f, yb + 0.18);
  sh.lineTo(f, S.nose - 0.14);
  sh.quadraticCurveTo(f, S.nose, f - 0.22, S.nose + 0.02);
  sh.lineTo(S.ws, S.belt);
  sh.lineTo(S.back, S.belt);
  if (S.cargo || S.hatch) {
    sh.lineTo(r, S.belt);
  } else {
    sh.lineTo(r + 0.2, S.deck);
    sh.quadraticCurveTo(r, S.deck, r, S.deck - 0.16);
  }
  sh.lineTo(r, yb + 0.16);
  sh.quadraticCurveTo(r, yb, r + 0.16, yb);
  paint.push(prep(extrudeProfile(sh, S.W, BEV, 7)));

  // ---- greenhouse (painted pillars + roof)
  const top = S.belt - 0.04;
  const gh = new THREE.Shape();
  gh.moveTo(S.ws + 0.02, top);
  gh.lineTo(S.roofF + 0.06, S.roof - 0.04);
  gh.quadraticCurveTo(S.roofF, S.roof, S.roofF - 0.1, S.roof);
  gh.lineTo(S.roofR + 0.1, S.roof);
  gh.quadraticCurveTo(S.roofR, S.roof, S.roofR - 0.03, S.roof - 0.05);
  gh.lineTo(S.back, top);
  gh.closePath();
  paint.push(prep(extrudeProfile(gh, S.Wc, BEVC, 4)));

  // ---- glass: side windows as one slab slightly wider than the greenhouse
  const slopeZ = (y, za, ya, zb, yb2) => za + ((zb - za) * (y - ya)) / (yb2 - ya);
  const gy0 = S.belt + 0.04;
  const gy1 = S.roof - 0.07;
  const fz0 = slopeZ(gy0, S.ws + 0.02, top, S.roofF + 0.06, S.roof - 0.04) - 0.07;
  const fz1 = slopeZ(gy1, S.ws + 0.02, top, S.roofF + 0.06, S.roof - 0.04) - 0.05;
  let rz0 = slopeZ(gy0, S.back, top, S.roofR - 0.03, S.roof - 0.05) + 0.08;
  let rz1 = slopeZ(gy1, S.back, top, S.roofR - 0.03, S.roof - 0.05) + 0.06;
  const bz = S.cargo ? S.ws - 0.95 : lerp(fz1, rz1, 0.5) - 0.05; // B-pillar
  if (S.cargo) rz0 = rz1 = bz; // vans: cab windows only, a solid cargo box behind
  const sw = new THREE.Shape();
  sw.moveTo(fz0, gy0);
  sw.lineTo(fz1, gy1);
  sw.lineTo(rz1, gy1);
  sw.lineTo(rz0, gy0);
  sw.closePath();
  glass.push(prep(extrudeProfile(sw, S.Wc + 2 * BEVC + 0.02, 0.002, 1), COL.glass));
  // B-pillar over the glass
  if (!S.cargo) trim.push(boxAt(S.Wc + 2 * BEVC + 0.035, gy1 - gy0 + 0.02, 0.08, 0, (gy0 + gy1) / 2, bz, COL.black));
  // windscreen + rear window
  glass.push(slopeQuad(S.ws + 0.02, top, S.roofF + 0.06, S.roof - 0.04, S.Wc - 0.1, BEVC + 0.008, 0.06, COL.glass));
  if (!S.cargo) glass.push(slopeQuad(S.roofR - 0.03, S.roof - 0.05, S.back, top, S.Wc - 0.12, BEVC + 0.008, 0.06, COL.glass));
  else {
    // twin rear-door windows + the centre seam between the doors
    for (const sx of [-1, 1]) glass.push(boxAt(S.Wc * 0.36, 0.34, 0.02, sx * S.Wc * 0.22, S.belt + 0.4, S.back - BEVC - 0.004, COL.glass));
    trim.push(boxAt(0.014, S.roof - yb - 0.2, 0.014, 0, (S.roof + yb) / 2, r - BEV - 0.002, COL.black));
  }
  // wipers
  trim.push(boxAt(0.5, 0.015, 0.03, -0.25, top + 0.04, S.ws - 0.02, COL.black, 0, 0.12), boxAt(0.5, 0.015, 0.03, 0.3, top + 0.04, S.ws - 0.02, COL.black, 0, 0.12));

  // ---- lights
  const front = f + BEV;
  const rear = r - BEV;
  const hy = S.nose - 0.15;
  for (const sx of [-1, 1]) {
    lights.push(boxAt(0.38, 0.12, 0.08, sx * (hw - 0.27), hy, front - 0.035, COL.head));
    lights.push(boxAt(0.1, 0.06, 0.06, sx * (hw - 0.07), hy - 0.01, front - 0.06, COL.amber));
    if (S.cargo) lights.push(boxAt(0.14, 0.42, 0.06, sx * (hw - 0.1), S.belt - 0.12, rear + 0.02, COL.tail));
    else lights.push(boxAt(0.44, 0.13, 0.08, sx * (hw - 0.27), S.deck - 0.13, rear + 0.035, COL.tail));
    // fog / reflector strip low on the bumpers
    lights.push(boxAt(0.12, 0.04, 0.04, sx * (hw - 0.25), yb + 0.14, rear - 0.04, COL.tail));
  }
  // grille + bumpers + plates
  trim.push(boxAt(S.W * 0.42, 0.15, 0.06, 0, hy - 0.04, front - 0.015, COL.black));
  for (let i = 0; i < 3; i++) trim.push(boxAt(S.W * 0.4, 0.012, 0.07, 0, hy - 0.09 + i * 0.045, front - 0.012, COL.chrome));
  trim.push(boxAt(S.W - 0.08, 0.13, 0.1, 0, yb + 0.07, front - 0.03, COL.plastic));
  trim.push(boxAt(S.W - 0.08, 0.13, 0.1, 0, yb + 0.07, rear + 0.03, COL.plastic));
  trim.push(boxAt(0.5, 0.11, 0.02, 0, yb + 0.22, front + 0.005, COL.plate));
  trim.push(boxAt(0.5, 0.11, 0.02, 0, S.cargo ? yb + 0.3 : S.deck - 0.34, rear - 0.005, COL.plate));

  // ---- sides: skirts, arch liners, seams, handles, mirrors
  const skirtLen = S.zf - S.zr - 2 * Ra - 0.06;
  for (const sx of [-1, 1]) {
    trim.push(boxAt(0.05, 0.09, skirtLen, sx * (hw - 0.005), yb + 0.045, (S.zf + S.zr) / 2, COL.plastic));
    // door seams (thin dark lines standing just proud of the panels)
    const seams = S.cargo ? [S.ws - 0.05, bz, bz - 1.45] : [S.ws - 0.04, bz, S.back + 0.12];
    for (const z of seams) {
      // a seam over a wheel arch starts at the arch top, not inside it
      const y0 = Math.abs(z - S.zr) < Ra || Math.abs(z - S.zf) < Ra ? yb + Ra + 0.03 : yb + 0.08;
      const h = S.belt - 0.04 - y0;
      trim.push(boxAt(0.012, h, 0.012, sx * (hw + 0.003), y0 + h / 2, z, COL.black));
    }
    // handles
    const hz = S.cargo ? [bz + 0.22, bz - 0.3] : [bz + 0.25, S.back + 0.4];
    for (const z of hz) glass.push(boxAt(0.03, 0.035, 0.17, sx * (hw + 0.01), S.belt - 0.12, z, COL.chrome));
    // mirror: stalk + painted housing + dark glass
    const mx = sx * (S.Wc / 2 + BEVC + 0.1);
    paint.push(boxAt(0.18, 0.04, 0.05, sx * (S.Wc / 2 + 0.06), S.belt + 0.05, S.ws - 0.08));
    paint.push(boxAt(0.16, 0.12, 0.1, mx, S.belt + 0.1, S.ws - 0.1));
    trim.push(boxAt(0.13, 0.09, 0.01, mx, S.belt + 0.1, S.ws - 0.156, COL.black));
  }
  // wheel-arch liners (between the wheels, so nothing is see-through under the arches)
  for (const z of [S.zf, S.zr]) trim.push(boxAt(S.W - 2 * (TRACK + 0.14), Ra, 2 * Ra, 0, yb + Ra / 2, z, COL.black));
  trim.push(boxAt(S.W - 0.4, 0.14, S.L - 0.5, 0, yb + 0.04, (front + rear) / 2, COL.black));

  // ---- type extras
  if (S.taxi) {
    lights.push(boxAt(0.62, 0.17, 0.24, 0, S.roof + BEVC + 0.085, (S.roofF + S.roofR) / 2 + 0.1, COL.taxiSign));
    trim.push(boxAt(0.66, 0.03, 0.28, 0, S.roof + BEVC + 0.015, (S.roofF + S.roofR) / 2 + 0.1, COL.black));
    // checker band along both sides
    const n = 16;
    const z0 = S.zr + 0.2;
    const step = (S.zf - S.zr - 0.4) / n;
    for (const sx of [-1, 1]) for (let i = 0; i < n; i++) for (let row = 0; row < 2; row++) if ((i + row) % 2 === 0) trim.push(boxAt(0.012, 0.055, step, sx * (hw + 0.004), S.belt - 0.26 + row * 0.055, z0 + (i + 0.5) * step, COL.checker));
  }
  if (S === SPEC.suv) {
    for (const sx of [-1, 1]) {
      trim.push(boxAt(0.05, 0.04, S.roofF - S.roofR - 0.3, sx * (S.Wc / 2 - 0.1), S.roof + BEVC + 0.06, (S.roofF + S.roofR) / 2, COL.plastic));
      for (const z of [S.roofF - 0.25, S.roofR + 0.25]) trim.push(boxAt(0.05, 0.06, 0.06, sx * (S.Wc / 2 - 0.1), S.roof + BEVC + 0.02, z, COL.plastic));
      // chunky lower cladding
      trim.push(boxAt(0.03, 0.16, skirtLen + 0.3, sx * (hw + 0.004), yb + 0.13, (S.zf + S.zr) / 2, COL.plastic));
    }
  }
  if (S.cargo) {
    // roof rack bars on the cargo van
    for (const z of [-0.4, -1.3]) trim.push(boxAt(S.Wc - 0.1, 0.04, 0.05, 0, S.roof + BEVC + 0.04, z, COL.plastic));
  }

  const merge = (arr) => {
    const g = mergeGeometries(arr, false);
    for (const a of arr) a.dispose();
    g.computeBoundingSphere();
    return g;
  };
  return { paint: merge(paint), glass: merge(glass), trim: merge(trim), lights: merge(lights) };
}

/** a tyre with a spoked rim, axis along X, radius 1 (instances scale it) */
function buildWheel() {
  const R = 1;
  const ri = 0.64;
  const hw = 0.33;
  const pts = [
    new THREE.Vector2(ri, -hw),
    new THREE.Vector2(R - 0.1, -hw),
    new THREE.Vector2(R - 0.02, -hw + 0.07),
    new THREE.Vector2(R, -hw + 0.16),
    new THREE.Vector2(R, hw - 0.16),
    new THREE.Vector2(R - 0.02, hw - 0.07),
    new THREE.Vector2(R - 0.1, hw),
    new THREE.Vector2(ri, hw),
  ];
  const parts = [];
  const tyre = new THREE.LatheGeometry(pts, 18);
  tyre.rotateZ(Math.PI / 2);
  parts.push(prep(tyre, [0.05, 0.05, 0.055]));
  const disc = new THREE.CylinderGeometry(ri + 0.01, ri + 0.01, hw * 2 - 0.16, 18);
  disc.rotateZ(Math.PI / 2);
  parts.push(prep(disc, [0.32, 0.33, 0.35]));
  for (const sx of [-1, 1]) {
    const hub = new THREE.CylinderGeometry(0.16, 0.18, 0.06, 10);
    hub.rotateZ(Math.PI / 2);
    hub.translate(sx * (hw - 0.06), 0, 0);
    parts.push(prep(hub, [0.78, 0.79, 0.82]));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const sp = new THREE.BoxGeometry(0.05, ri - 0.12, 0.13);
      sp.translate(0, (ri - 0.12) / 2 + 0.1, 0);
      sp.rotateX(a);
      sp.translate(sx * (hw - 0.07), 0, 0);
      parts.push(prep(sp, [0.8, 0.81, 0.84]));
    }
  }
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return g;
}

/* ------------------------------------------------------------------ paint colours */
const CAR_COLS = ["#f2f2ef", "#16171a", "#a3a8ad", "#5b6067", "#8a1c1f", "#1f3c70", "#2c4a3a", "#c9c2ae", "#3d72b8", "#b8392b", "#dcd9d2", "#2a2d33", "#6b2440", "#d8902a"];
const VAN_COLS = ["#f4f4f1", "#e9e9e6", "#a9adb2", "#2f5f9a", "#d8d4c8", "#b8392b"];
export function paintFor(kind, tint) {
  if (kind === "taxi") return "#f2c218";
  const list = kind === "van" ? VAN_COLS : CAR_COLS;
  return list[Math.floor(tint * list.length) % list.length];
}

/* ------------------------------------------------------------------ the fleet */
const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _r = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** distant wheels: a plain 10-sided drum (dark tread, grey rim faces) */
function buildFarWheel() {
  const g = prep(new THREE.CylinderGeometry(1, 1, 0.62, 10).rotateZ(Math.PI / 2));
  const n = g.attributes.normal;
  const c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) c.set(Math.abs(n.getX(i)) > 0.9 ? [0.42, 0.43, 0.45] : [0.05, 0.05, 0.055], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

let shared = null; // body + wheel geometries are built once per session
function sharedGeometry() {
  if (!shared) {
    shared = { wheel: buildWheel(), farWheel: buildFarWheel() };
    for (const k of KINDS) shared[k] = buildBody(SPEC[k]);
  }
  return shared;
}

const PARTS = ["paint", "glass", "trim", "lights"];
const VIS_DIST = 190; // m: beyond this a vehicle is not drawn (fog hides it)
const WHEEL_LOD = 40; // m: spoked wheels inside, plain drums outside
const _f = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _sph = new THREE.Sphere(new THREE.Vector3(), 3.2);

/**
 * vehicles: [{ kind, tint, scale? }]. place() stores each vehicle's pose;
 * commit(camera) culls by distance + view frustum and packs only the visible
 * vehicles into the front of every InstancedMesh (count = visible), so
 * off-screen cars cost nothing.
 */
export function createFleet(vehicles, { shadows, envMap, night }) {
  const G = sharedGeometry();
  const group = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.12, envMap, envMapIntensity: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.9, envMap, envMapIntensity: 1.2 }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15, envMap, envMapIntensity: 0.3 }),
    lights: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: night ? "#ffffff" : "#d8d8d8" }),
    wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45, envMap, envMapIntensity: 0.5 }),
  };
  const byKind = {};
  for (const k of KINDS) byKind[k] = vehicles.filter((v) => v.kind === k);
  const meshes = {};
  const instanced = (geo, mat, n, cast, receive) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    im.castShadow = shadows && cast;
    im.receiveShadow = shadows && receive;
    im.frustumCulled = false; // culled per instance in commit()
    im.count = 0;
    group.add(im);
    return im;
  };
  for (const k of KINDS) {
    const n = byKind[k].length;
    if (!n) continue;
    meshes[k] = {};
    for (const part of PARTS) meshes[k][part] = instanced(G[k][part], mats[part], n, part === "paint" || part === "trim", part === "paint");
    meshes[k].paint.setColorAt(0, _c); // allocate instanceColor
  }
  const wheels = instanced(G.wheel, mats.wheel, vehicles.length * 4, true, false);
  const farWheels = instanced(G.farWheel, mats.wheel, vehicles.length * 4, false, false);

  vehicles.forEach((v) => {
    v._S = SPEC[v.kind];
    v._spin = 0;
    v._m = new THREE.Matrix4();
    v._wm = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
    v._col = new THREE.Color(paintFor(v.kind, v.tint));
  });

  /** pose vehicle v: ground position, heading, body pitch (nose-dive), wheel spin / steer */
  function place(v, x, z, ry, pitch = 0, spinDelta = 0, steer = 0) {
    const S = v._S;
    const sc = v.scale || 1;
    v._spin = (v._spin + spinDelta / (S.R * sc)) % (Math.PI * 2);
    // body: yaw, then pitch about the wheelbase centre
    _e.set(pitch, ry, 0, "YXZ");
    _q.setFromEuler(_e);
    v._m.compose(_p.set(x, 0, z), _q, _s.set(sc, sc, sc));
    // wheels follow the un-pitched chassis
    _e.set(0, ry, 0);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, 0, z), _q, _s.set(sc, sc, sc));
    let k = 0;
    for (const wz of [S.zf, S.zr]) {
      for (const sx of [-1, 1]) {
        _e.set(v._spin, wz === S.zf ? steer : 0, 0, "YXZ");
        _q.setFromEuler(_e);
        _r.compose(_p.set(sx * (S.W / 2 - TRACK), S.R, wz), _q, _s.set(S.R, S.R, S.R));
        v._wm[k++].multiplyMatrices(_m, _r);
      }
    }
    v._x = x;
    v._z = z;
  }

  /** cull + pack the visible vehicles into the instanced meshes */
  function commit(camera) {
    if (camera) {
      _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _f.setFromProjectionMatrix(_pm);
    }
    let nw = 0;
    let nf = 0;
    for (const k in meshes) {
      const M = meshes[k];
      let n = 0;
      for (const v of byKind[k]) {
        let d = 0;
        if (camera) {
          d = Math.hypot(v._x - camera.position.x, v._z - camera.position.z);
          if (d > VIS_DIST) continue;
          _sph.center.set(v._x, 1, v._z);
          if (!_f.intersectsSphere(_sph)) continue;
        }
        for (const part of PARTS) M[part].setMatrixAt(n, v._m);
        M.paint.setColorAt(n, v._col);
        n++;
        if (d < WHEEL_LOD) for (const w of v._wm) wheels.setMatrixAt(nw++, w);
        else for (const w of v._wm) farWheels.setMatrixAt(nf++, w);
      }
      for (const part of PARTS) {
        M[part].count = n;
        M[part].instanceMatrix.needsUpdate = true;
      }
      M.paint.instanceColor.needsUpdate = true;
    }
    wheels.count = nw;
    farWheels.count = nf;
    wheels.instanceMatrix.needsUpdate = true;
    farWheels.instanceMatrix.needsUpdate = true;
  }
  function dispose() {
    for (const m of Object.values(mats)) m.dispose();
    group.traverse((o) => o.isInstancedMesh && o.dispose());
    // body geometries are shared for the session (every district reuses them)
  }
  return { group, place, commit, dispose };
}

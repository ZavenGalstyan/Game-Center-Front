/**
 * Downhill Riders — the bike and rider model (plain Three.js) with a
 * procedural, blended animation rig.
 *
 *   root ── pitch/lean ── spin (360 trick) ── suspension ──┬─ bike (frame,
 *                                                         │  rear wheel,
 *                                                         │  cranks, front
 *                                                         │  assembly: fork,
 *                                                         │  wheel, bars)
 *                                                         └─ rider
 *
 * The rider's legs and arms are 2-bone IK chains: feet stay on the pedals
 * as the cranks turn, hands on the grips as the bars steer. Every pose
 * parameter (crouch, tuck, arm raise, trick angles…) is smoothed, so
 * PEDAL → COAST → LEAN → JUMP → AIR → LAND → TRICK → CRASH → VICTORY blend
 * without pops.
 *
 * Local frame: +z forward, +y up, +x left. Wheel radius 0.37 m, wheelbase
 * 1.2 m; the root sits on the ground under the bottom bracket.
 *
 * Bike and head geometry is built once per bike and cached (merged by
 * material: a handful of draw calls per bike); only the rider's limbs are
 * separate meshes because the rig moves them every frame.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp } from "../engine/rng.js";

const UP = new THREE.Vector3(0, 1, 0);
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitSphere = new THREE.SphereGeometry(1, 12, 9);
const SKIN = "#e2b48c";
// tapered limb (thicker at the joint it hangs from), unit length along +Y, centred
const limbGeo = new THREE.CylinderGeometry(0.82, 1, 1, 10);
// torso: a lathe profile — waist, wider ribcage, rounded shoulders (unit height, base at 0)
const torsoGeo = (() => {
  const pts = [[0.01, 0], [0.78, 0.02], [0.82, 0.25], [0.95, 0.55], [1.02, 0.78], [0.9, 0.93], [0.5, 1.0], [0.01, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 14);
})();
const padGeo = new THREE.BoxGeometry(0.12, 0.17, 0.05);

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpD = new THREE.Vector3();

function limb(mesh, A, B, r) {
  tmpA.subVectors(B, A);
  const len = tmpA.length();
  mesh.position.addVectors(A, B).multiplyScalar(0.5);
  if (len > 1e-5) mesh.quaternion.setFromUnitVectors(UP, tmpA.multiplyScalar(1 / len));
  mesh.scale.set(r, Math.max(1e-3, len), r);
}

/** Two-bone IK: joint position for root A reaching target T, bending toward `bend`. */
function ik(A, T, l1, l2, bend, out) {
  tmpB.subVectors(T, A);
  let d = tmpB.length();
  const maxD = l1 + l2 - 1e-3;
  if (d > maxD) d = maxD;
  if (d < 0.05) d = 0.05;
  tmpB.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  tmpC.copy(bend).addScaledVector(tmpB, -bend.dot(tmpB)).normalize();
  out.copy(A).addScaledVector(tmpB, l1 * cosA).addScaledVector(tmpC, l1 * sinA);
  return out;
}

const ease = (t) => t * t * (3 - 2 * t);

/* ---------- bikes: one spec per garage bike, geometry built once and cached ---------------- */

/*
 * Each successive unlock is a step up in hardware, and it shows:
 *   trailblazer  alloy hardtail, single-crown fork, 24 spokes
 *   swift        light butted hardtail, tapered tubes, 28 spokes
 *   gravity      full-suspension downhill: dual-crown fork, coil shock
 *   phantom      aero carbon full-sus, deep carbon rims, integrated cockpit
 *   ridgeline    enduro full-sus, gold stanchions, piggyback shock, wide bar
 *   legend       carbon DH flagship: gold dual crown, gold coil, deep rims,
 *                gold hubs and spokes, gloss frame
 */
const BIKE_SPECS = {
  trailblazer: { fs: false, dual: false, tube: 1.0, spokes: 24, deep: false, gloss: 18, coil: false, stanch: "chrome", bar: 0.37, aero: 1, gold: false },
  swift: { fs: false, dual: false, tube: 0.88, spokes: 28, deep: false, gloss: 40, coil: false, stanch: "black", bar: 0.37, aero: 1, gold: false, taper: true },
  gravity: { fs: true, dual: true, tube: 1.18, spokes: 32, deep: false, gloss: 40, coil: true, stanch: "chrome", bar: 0.39, aero: 1, gold: false },
  phantom: { fs: true, dual: false, tube: 1.08, spokes: 24, deep: true, gloss: 80, coil: false, stanch: "black", bar: 0.38, aero: 0.62, gold: false, integrated: true },
  ridgeline: { fs: true, dual: false, tube: 1.12, spokes: 32, deep: false, gloss: 60, coil: false, stanch: "gold", bar: 0.4, aero: 0.85, gold: false, piggy: true },
  legend: { fs: true, dual: true, tube: 1.14, spokes: 32, deep: true, gloss: 140, coil: true, stanch: "gold", bar: 0.4, aero: 0.8, gold: true, taper: true, pearl: "#f4f0e4" },
};

const vv = (x, y, z) => new THREE.Vector3(x, y, z);
const qTmp = new THREE.Quaternion();

/** Tapered tube from A (radius r0) to B (radius r1); flat < 1 squashes it sideways (aero). */
function tubeGeo(A, B, r0, r1 = r0, segs = 8, flat = 1) {
  const d = new THREE.Vector3().subVectors(B, A);
  const len = Math.max(1e-4, d.length());
  const g = new THREE.CylinderGeometry(r1, r0, len, segs, 1);
  if (flat !== 1) g.scale(flat, 1, 1);
  g.translate(0, len / 2, 0);
  qTmp.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
  g.applyQuaternion(qTmp);
  g.translate(A.x, A.y, A.z);
  return g;
}
const boxGeo = (w, h, d, x, y, z, rx = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return g;
};
/** Coil spring around the A→B axis. */
function springGeo(A, B, r, turns, wire) {
  const pts = [];
  const n = turns * 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, t, Math.sin(a) * r));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 4, false);
  const d = new THREE.Vector3().subVectors(B, A);
  const len = d.length();
  g.scale(1, len, 1);
  qTmp.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
  g.applyQuaternion(qTmp);
  g.translate(A.x, A.y, A.z);
  return g;
}
function merge(list) {
  if (!list.length) return null;
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k);
    if (n !== g) g.dispose();
    return n;
  });
  const out = mergeGeometries(flat, false);
  for (const g of flat) g.dispose();
  return out;
}

// frame key points (bike local frame), shared by the model and the rider rig
const BB = vv(0, 0.34, -0.04);
const REAR_AX = vv(0, 0.36, -0.62);
const HEAD_TOP = vv(0, 0.99, 0.45);
const HEAD_BOT = vv(0, 0.8, 0.51);
const HEAD_ANGLE = -0.3;
const AXLE_LOCAL = vv(0, -0.47, 0);

const bikeCache = new Map();
/** Cached merged geometry for one bike spec: { frame, accent, dark, metal, gold, front*, wheel*, ... }. */
function bikeGeometry(key) {
  if (bikeCache.has(key)) return bikeCache.get(key);
  const S = BIKE_SPECS[key] || BIKE_SPECS.trailblazer;
  const T = S.tube;
  const P = { frame: [], accent: [], dark: [], metal: [], stanch: [] };
  const F = { frame: [], accent: [], dark: [], metal: [], stanch: [] };
  const tube = (list, A, B, r0, r1, flat = S.aero) => list.push(tubeGeo(A, B, r0 * T, (r1 ?? r0) * T, 10, flat));

  // --- frame ---------------------------------------------------------------
  const seatTop = vv(0, 0.84, -0.2);
  tube(P.frame, BB, HEAD_BOT, S.taper ? 0.036 : 0.032, S.taper ? 0.03 : 0.032); // down tube
  tube(P.frame, vv(0, 0.8, -0.17), vv(0, 0.94, 0.43), 0.026, S.taper ? 0.03 : 0.026); // top tube
  tube(P.frame, HEAD_BOT.clone().add(vv(0, -0.03, 0.01)), HEAD_TOP.clone().add(vv(0, 0.03, -0.01)), 0.04, 0.036, 1); // head tube
  P.frame.push(boxGeo(0.07, 0.07, 0.08, 0, BB.y, BB.z)); // BB shell
  if (!S.fs) {
    tube(P.frame, BB, seatTop, 0.026, 0.024, 1); // seat tube
    for (const sx of [1, -1]) {
      tube(P.frame, vv(sx * 0.035, BB.y, BB.z), vv(sx * 0.065, REAR_AX.y, REAR_AX.z), 0.016, 0.013, 1); // chainstays
      tube(P.frame, vv(sx * 0.03, 0.79, -0.19), vv(sx * 0.065, REAR_AX.y + 0.01, REAR_AX.z), 0.014, 0.012, 1); // seatstays
      P.frame.push(boxGeo(0.012, 0.06, 0.06, sx * 0.068, REAR_AX.y, REAR_AX.z)); // dropout
    }
  } else {
    // front triangle + swingarm with linkage and rear shock
    const pivot = vv(0, 0.5, -0.1);
    const rocker = vv(0, 0.78, -0.24);
    tube(P.frame, BB, vv(0, 0.82, -0.19), 0.028, 0.026, 1); // seat tube
    tube(P.frame, pivot, vv(0, 0.66, 0.1), 0.024, 0.022); // shock mount strut
    for (const sx of [1, -1]) {
      tube(P.frame, vv(sx * 0.04, pivot.y, pivot.z), vv(sx * 0.066, REAR_AX.y, REAR_AX.z), 0.022, 0.016, S.aero); // chainstays
      tube(P.frame, vv(sx * 0.066, REAR_AX.y + 0.01, REAR_AX.z), vv(sx * 0.05, rocker.y - 0.02, rocker.z), 0.016, 0.018, S.aero); // seatstays
      P.frame.push(boxGeo(0.014, 0.07, 0.07, sx * 0.068, REAR_AX.y, REAR_AX.z));
      P.accent.push(boxGeo(0.014, 0.045, 0.2, sx * 0.045, rocker.y + 0.005, rocker.z + 0.08, -0.15)); // rocker plates
    }
    P.dark.push(tubeGeo(vv(-0.06, pivot.y, pivot.z), vv(0.06, pivot.y, pivot.z), 0.022, 0.022, 10));
    // shock: body + shaft (+ coil or piggyback)
    const sA = vv(0, 0.62, 0.08);
    const sB = vv(0, 0.79, -0.15);
    P.dark.push(tubeGeo(sA, sB, 0.012, 0.012, 8));
    const mid = sA.clone().lerp(sB, 0.45);
    P.accent.push(tubeGeo(sA.clone().lerp(sB, 0.08), mid, 0.024, 0.024, 10));
    if (S.coil) P.stanch.push(springGeo(sA.clone().lerp(sB, 0.12), sB.clone().lerp(sA, 0.12), 0.034, 7, 0.006));
    if (S.piggy) P.accent.push(tubeGeo(sA.clone().lerp(sB, 0.15).add(vv(0.038, 0.01, 0)), mid.clone().add(vv(0.038, 0.02, 0)), 0.017, 0.017, 8));
  }
  // seat post (dropper, low) + saddle
  P.dark.push(tubeGeo(vv(0, 0.82, -0.19), vv(0, 0.9, -0.22), 0.015, 0.015, 8));
  const saddle = new THREE.SphereGeometry(1, 10, 6);
  saddle.scale(0.07, 0.028, 0.14);
  saddle.translate(0, 0.925, -0.25);
  P.dark.push(saddle);
  P.accent.push(boxGeo(0.1, 0.012, 0.06, 0, 0.94, -0.33));
  // drivetrain: chainring, chain runs, chain guide on DH bikes, rear brake caliper
  const ring = new THREE.CylinderGeometry(0.085, 0.085, 0.008, 18);
  ring.rotateZ(Math.PI / 2);
  ring.translate(-0.055, BB.y, BB.z);
  P.metal.push(ring);
  P.dark.push(tubeGeo(vv(-0.058, BB.y + 0.085, BB.z), vv(-0.06, REAR_AX.y + 0.05, REAR_AX.z), 0.006, 0.006, 4));
  P.dark.push(tubeGeo(vv(-0.058, BB.y - 0.085, BB.z), vv(-0.06, REAR_AX.y - 0.03, REAR_AX.z), 0.006, 0.006, 4));
  if (S.fs) P.accent.push(boxGeo(0.012, 0.05, 0.12, -0.065, BB.y + 0.07, BB.z - 0.02));
  P.dark.push(boxGeo(0.03, 0.05, 0.07, 0.075, REAR_AX.y + 0.07, REAR_AX.z + 0.06));
  // cassette on the rear hub (drive side)
  for (let i = 0; i < 6; i++) {
    const c = new THREE.CylinderGeometry(0.03 + i * 0.008, 0.03 + i * 0.008, 0.004, 14);
    c.rotateZ(Math.PI / 2);
    c.translate(-0.03 - i * 0.006, REAR_AX.y, REAR_AX.z);
    P.metal.push(c);
  }

  // --- front assembly (steer frame: origin at the head tube bottom) -----------------
  const crownLo = 0.0;
  for (const sx of [0.065, -0.065]) {
    F.stanch.push(tubeGeo(vv(sx, S.dual ? 0.24 : crownLo + 0.02, 0), vv(sx, -0.25, 0), 0.019, 0.019, 10));
    F.accent.push(tubeGeo(vv(sx, -0.22, 0), vv(sx, -0.48, 0.0), 0.026, 0.024, 10)); // lowers
    F.dark.push(boxGeo(0.02, 0.05, 0.05, sx * 1.05, -0.47, 0)); // dropouts
  }
  F.accent.push(boxGeo(0.17, 0.035, 0.05, 0, -0.24, 0.035)); // brace
  F.frame.push(boxGeo(0.18, 0.04, 0.07, 0, crownLo, 0.0)); // lower crown
  if (S.dual) F.frame.push(boxGeo(0.18, 0.035, 0.07, 0, 0.215, 0.0)); // top crown
  F.dark.push(tubeGeo(vv(0, 0.0, 0), vv(0, 0.22, 0), 0.022, 0.022, 8)); // steerer
  // stem + riser bar (sweeps up to the grips) + grips + brake levers
  const stemTop = S.dual ? 0.245 : 0.23;
  const gy = stemTop + 0.05;
  const B = S.bar;
  if (S.integrated) F.frame.push(tubeGeo(vv(0, stemTop - 0.02, 0), vv(0, stemTop + 0.01, 0.08), 0.03, 0.026, 8, 0.7));
  else F.dark.push(boxGeo(0.045, 0.04, 0.09, 0, stemTop, 0.035));
  const barList = S.integrated ? F.frame : F.dark;
  for (const sx of [1, -1]) {
    barList.push(tubeGeo(vv(0, stemTop + 0.01, 0.07), vv(sx * 0.11, stemTop + 0.015, 0.07), 0.016, 0.016, 8));
    barList.push(tubeGeo(vv(sx * 0.11, stemTop + 0.015, 0.07), vv(sx * 0.18, gy, 0.065), 0.016, 0.014, 8));
    barList.push(tubeGeo(vv(sx * 0.18, gy, 0.065), vv(sx * B, gy + 0.005, 0.055), 0.014, 0.014, 8));
    F.dark.push(tubeGeo(vv(sx * (B - 0.12), gy + 0.005, 0.057), vv(sx * (B + 0.01), gy + 0.005, 0.055), 0.019, 0.019, 8)); // grip
    F.accent.push(tubeGeo(vv(sx * (B - 0.125), gy + 0.005, 0.057), vv(sx * (B - 0.135), gy + 0.005, 0.057), 0.022, 0.022, 8)); // lock-on collar
    F.metal.push(tubeGeo(vv(sx * (B - 0.15), gy + 0.01, 0.06), vv(sx * (B - 0.06), gy + 0.0, 0.13), 0.006, 0.005, 4)); // brake lever
    F.dark.push(boxGeo(0.04, 0.03, 0.035, sx * (B - 0.15), gy + 0.01, 0.06)); // master cylinder
  }
  F.dark.push(boxGeo(0.03, 0.05, 0.07, 0.085, -0.43, -0.05)); // front caliper

  // --- wheel (shared by front and rear) -----------------------------------------------
  const W = { tire: [], rim: [], spoke: [], hub: [] };
  const tire = new THREE.TorusGeometry(0.318, 0.052, 8, 34);
  tire.rotateY(Math.PI / 2);
  W.tire.push(tire);
  const nK = 34;
  for (let i = 0; i < nK; i++) {
    const a = (i / nK) * Math.PI * 2;
    for (const sx of [-1, 1]) {
      const kb = new THREE.BoxGeometry(0.026, 0.016, 0.03);
      kb.translate(sx * 0.026, 0.366, 0);
      kb.rotateX(a + (sx > 0 ? 0 : Math.PI / nK));
      W.tire.push(kb);
    }
  }
  const rim = new THREE.TorusGeometry(0.278, 0.016, 5, 30);
  rim.rotateY(Math.PI / 2);
  W.rim.push(rim);
  if (S.deep) {
    const band = new THREE.CylinderGeometry(0.27, 0.27, 0.03, 30, 1, true);
    band.rotateZ(Math.PI / 2);
    const inner = new THREE.CylinderGeometry(0.235, 0.235, 0.022, 30, 1, true);
    inner.rotateZ(Math.PI / 2);
    W.rim.push(band, inner);
    for (const sx of [-1, 1]) {
      const wall = new THREE.RingGeometry(0.235, 0.272, 30, 1);
      wall.rotateY((sx * Math.PI) / 2);
      wall.translate(sx * 0.015, 0, 0);
      W.rim.push(wall);
    }
  }
  const rimIn = S.deep ? 0.238 : 0.266;
  const n = S.spokes;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const a = (i / n) * Math.PI * 2;
    const a2 = a + (side > 0 ? 0.55 : -0.55); // crossed lacing
    W.spoke.push(tubeGeo(vv(side * 0.032, Math.sin(a2) * 0.03, Math.cos(a2) * 0.03), vv(side * 0.008, Math.sin(a) * rimIn, Math.cos(a) * rimIn), 0.0022, 0.0022, 3));
  }
  W.hub.push(tubeGeo(vv(-0.05, 0, 0), vv(0.05, 0, 0), 0.022, 0.022, 10));
  for (const sx of [-1, 1]) W.hub.push(tubeGeo(vv(sx * 0.028, 0, 0), vv(sx * 0.036, 0, 0), 0.036, 0.036, 12));
  // disc rotor with spider
  const rotor = new THREE.RingGeometry(0.075, 0.1, 24, 1);
  rotor.rotateY(Math.PI / 2);
  rotor.translate(0.058, 0, 0);
  const rotor2 = rotor.clone().rotateY(Math.PI);
  rotor2.translate(0.116, 0, 0);
  W.spoke.push(rotor, rotor2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    W.spoke.push(tubeGeo(vv(0.058, Math.sin(a) * 0.02, Math.cos(a) * 0.02), vv(0.058, Math.sin(a) * 0.078, Math.cos(a) * 0.078), 0.006, 0.006, 4));
  }

  // pedal: platform + pins
  const ped = [boxGeo(0.095, 0.018, 0.1, 0, 0, 0)];
  for (const px of [-0.035, 0.035]) for (const pz of [-0.04, 0.04]) ped.push(boxGeo(0.008, 0.03, 0.008, px, 0, pz));

  const g = {
    frame: merge(P.frame),
    accent: merge(P.accent),
    dark: merge(P.dark),
    metal: merge(P.metal),
    stanch: merge(P.stanch),
    fFrame: merge(F.frame),
    fAccent: merge(F.accent),
    fDark: merge(F.dark),
    fMetal: merge(F.metal),
    fStanch: merge(F.stanch),
    wTire: merge(W.tire),
    wRim: merge(W.rim),
    wSpoke: merge(W.spoke),
    wHub: merge(W.hub),
    pedal: merge(ped),
    crank: (() => {
      const c = new THREE.BoxGeometry(0.022, 0.17, 0.034);
      c.translate(0, 0, 0);
      return c;
    })(),
    grips: [vv(B - 0.06, gy + 0.005, 0.056), vv(-(B - 0.06), gy + 0.005, 0.056)],
  };
  bikeCache.set(key, g);
  return g;
}

/* ---------- rider head: merged helmet shell, goggles, face (cached) ------------------- */
let headGeoCache = null;
function headGeometry() {
  if (headGeoCache) return headGeoCache;
  const shell = new THREE.SphereGeometry(1, 16, 12);
  shell.scale(0.138, 0.145, 0.162);
  const chin = new THREE.TorusGeometry(0.115, 0.034, 6, 14, Math.PI);
  chin.rotateX(Math.PI / 2);
  chin.rotateY(Math.PI);
  chin.scale(1, 1, 1.25);
  chin.translate(0, -0.078, 0.03);
  const peak = new THREE.BoxGeometry(0.21, 0.016, 0.12);
  peak.rotateX(-0.28);
  peak.translate(0, 0.088, 0.168);
  const helmet = merge([shell, chin, peak]);
  const vent = boxGeo(0.055, 0.022, 0.06, 0, -0.08, 0.172);
  const strap = new THREE.CylinderGeometry(0.143, 0.143, 0.032, 16, 1, true);
  strap.translate(0, 0.012, 0);
  const stripe = new THREE.BoxGeometry(0.03, 0.012, 0.3);
  stripe.translate(0, 0.146, -0.01);
  const accent = merge([vent, strap, stripe]);
  const frame = boxGeo(0.19, 0.062, 0.05, 0, 0.006, 0.138);
  const lens = boxGeo(0.17, 0.045, 0.012, 0, 0.007, 0.166);
  // face inside the helmet opening: cheeks + nose, visible between goggles and chin bar
  const face = new THREE.SphereGeometry(1, 12, 8);
  face.scale(0.095, 0.075, 0.08);
  face.translate(0, -0.045, 0.085);
  const nose = new THREE.ConeGeometry(0.016, 0.04, 6);
  nose.rotateX(Math.PI / 2 + 0.5);
  nose.translate(0, -0.035, 0.168);
  const skin = merge([face, nose]);
  headGeoCache = { helmet, accent, frame, lens, skin };
  return headGeoCache;
}

export function createRider(colors, opts = {}) {
  const mats = [];
  const M = (color, extra = {}) => {
    const m = new THREE.MeshLambertMaterial({ color, ...extra });
    mats.push(m);
    return m;
  };
  const mFrame = M(colors.frame);
  const mAccent = M(colors.accent);
  const mRim = M(colors.rim);
  const mTire = M(colors.tire);
  const mJersey = M(colors.jersey);
  const mJersey2 = M(colors.jersey2);
  const mPants = M(colors.pants);
  const mGloves = M(colors.gloves);
  const mShoes = M(colors.shoes);
  const mHelmet = M(colors.helmet);
  const mVisor = M(colors.visor);
  const mSkin = M(SKIN);
  const mDark = M("#26272c");
  const mChrome = M("#c9ced6");
  const mLens = new THREE.MeshPhongMaterial({ color: "#ff9a2a", emissive: "#552200", shininess: 120, specular: "#ffffff" });
  mats.push(mLens);
  const mSole = M("#e8e4dc");
  const shadows = !!opts.shadows;

  const root = new THREE.Group();
  const tilt = new THREE.Group(); // pitch + lean
  const spin = new THREE.Group(); // 360
  const susp = new THREE.Group();
  const bike = new THREE.Group();
  const riderG = new THREE.Group();
  root.add(tilt);
  tilt.add(spin);
  spin.add(susp);
  susp.add(bike, riderG);

  const mesh = (geo, mat, parent, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadows && cast;
    parent.add(m);
    return m;
  };

  // --- bike (cached merged geometry per bike) --------------------------------------
  const spec = BIKE_SPECS[opts.bike] || BIKE_SPECS.trailblazer;
  const G = bikeGeometry(BIKE_SPECS[opts.bike] ? opts.bike : "trailblazer");
  // LEGEND: pearl-white gloss frame with gold hardware; others in their colour
  const mFrameGloss = new THREE.MeshPhongMaterial({ color: spec.pearl || colors.frame, shininess: spec.gloss, specular: spec.pearl ? "#9a9a9a" : "#5a5a5a" });
  const mGold = new THREE.MeshPhongMaterial({ color: "#d9a92e", shininess: 90, specular: "#fff0b8" });
  mats.push(mFrameGloss, mGold);
  const mStanch = spec.stanch === "gold" ? mGold : spec.stanch === "black" ? mDark : mChrome;
  const mSpoke = spec.gold ? mGold : mChrome;
  const mHub = spec.gold ? mGold : mDark;
  const add = (geo, mat, parent, cast = true) => (geo ? mesh(geo, mat, parent, cast) : null);
  add(G.frame, mFrameGloss, bike);
  const mBikeAccent = spec.gold ? mGold : mAccent;
  add(G.accent, mBikeAccent, bike);
  add(G.dark, mDark, bike);
  add(G.metal, mChrome, bike, false);
  add(G.stanch, mStanch, bike, false);
  const wheel = () => {
    const g = new THREE.Group();
    add(G.wTire, mTire, g);
    add(G.wRim, mRim, g);
    add(G.wSpoke, mSpoke, g, false);
    add(G.wHub, mHub, g, false);
    return g;
  };
  const rearW = wheel();
  rearW.position.copy(REAR_AX);
  bike.add(rearW);
  // front assembly turns about the head tube
  const steerAxis = new THREE.Group();
  steerAxis.position.copy(HEAD_BOT);
  steerAxis.rotation.x = HEAD_ANGLE;
  bike.add(steerAxis);
  const front = new THREE.Group();
  steerAxis.add(front);
  const frontW = wheel();
  frontW.position.copy(AXLE_LOCAL);
  front.add(frontW);
  add(G.fFrame, mFrameGloss, front);
  add(G.fAccent, mBikeAccent, front);
  add(G.fDark, mDark, front);
  add(G.fMetal, mChrome, front, false);
  add(G.fStanch, mStanch, front, false);
  const barL = G.grips[0];
  const barR = G.grips[1];
  // cranks + pedals
  const cranks = new THREE.Group();
  cranks.position.copy(BB);
  bike.add(cranks);
  const crankArms = [];
  const pedals = [];
  for (const side of [1, -1]) {
    const arm = mesh(G.crank, spec.gold ? mGold : mDark, cranks);
    crankArms.push(arm);
    pedals.push(mesh(G.pedal, mDark, cranks));
    arm.userData.side = side;
  }

  // --- rider (≈1.78 m, downhill kit: full-face helmet, goggles, long-sleeve
  // jersey, hydration pack, gloves, long pants with knee pads, flat shoes) ----
  const torso = mesh(torsoGeo, mJersey, riderG);
  const stripe = mesh(torsoGeo, mJersey2, riderG);
  const pack = mesh(unitBox, mDark, riderG);
  const packStrapL = mesh(unitBox, mAccent, riderG);
  const packStrapR = mesh(unitBox, mAccent, riderG);
  const pelvis = mesh(unitSphere, mPants, riderG);
  const neck = mesh(limbGeo, mSkin, riderG);
  const head = new THREE.Group();
  riderG.add(head);
  const HG = headGeometry();
  mesh(HG.helmet, mHelmet, head);
  mesh(HG.accent, mAccent, head, false);
  mesh(HG.frame, mVisor, head, false);
  mesh(HG.lens, mLens, head, false);
  mesh(HG.skin, mSkin, head, false);
  const L = { thigh: [], shin: [], knee: [], kneePad: [], foot: [], sole: [], shoulder: [], upper: [], elbow: [], fore: [], hand: [], fingers: [] };
  for (let k = 0; k < 2; k++) {
    L.thigh.push(mesh(limbGeo, mPants, riderG));
    L.shin.push(mesh(limbGeo, mPants, riderG));
    L.knee.push(mesh(unitSphere, mPants, riderG));
    L.kneePad.push(mesh(padGeo, mDark, riderG));
    L.foot.push(mesh(unitSphere, mShoes, riderG));
    L.sole.push(mesh(unitBox, mSole, riderG));
    L.shoulder.push(mesh(unitSphere, mJersey, riderG));
    L.upper.push(mesh(limbGeo, mJersey, riderG));
    L.elbow.push(mesh(unitSphere, mJersey2, riderG));
    L.fore.push(mesh(limbGeo, mJersey2, riderG));
    L.hand.push(mesh(unitBox, mGloves, riderG));
    L.fingers.push(mesh(unitBox, mGloves, riderG));
  }
  // blob shadow (separate, placed on the ground by the caller)
  const blob = opts.blobTex
    ? new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), new THREE.MeshBasicMaterial({ map: opts.blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }))
    : null;
  if (blob) {
    blob.rotation.x = -Math.PI / 2;
    blob.renderOrder = 2;
    mats.push(blob.material);
  }

  // --- pose state (smoothed) ---------------------------------------------------------------
  const P = { crouch: 0, tuck: 0, armUp: 0, crankA: 0, steer: 0, lean: 0, pitch: 0, whip: 0, table: 0, bar: 0, spin: 0, standing: 0, crash: 0, back: 0, speed: 0 };
  const hipW = 0.105;
  const shW = 0.2;
  const THIGH = 0.45;
  const SHIN = 0.45;
  const UPPER = 0.33;
  const FORE = 0.31;
  const pedPos = [new THREE.Vector3(), new THREE.Vector3()];
  const knee = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const hip = new THREE.Vector3();
  const sh = new THREE.Vector3();
  const grip = new THREE.Vector3();
  const foot = new THREE.Vector3();
  const pelvisC = new THREE.Vector3();
  const chest = new THREE.Vector3();
  const headC = new THREE.Vector3();
  // reach diagnostics (distance / limb length, > 1 means the limb is stretched)
  const rig = { arm: 0, leg: 0 };
  const tmpE = new THREE.Euler();
  const tmpQ = new THREE.Quaternion();
  const bendKnee = new THREE.Vector3();
  const bendElbow = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const bk = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();

  /**
   * s: { speed, pedal (rad), pedaling, braking, steer (−1..1), lean, pitch,
   *      air, compress, trick: {kind,p,dir}|null, crash: {t,fell}|null,
   *      victory (0..1), stand (bool), wheelSpin }
   */
  function update(s, dt) {
    const k = (rate) => Math.min(1, dt * rate);
    const air = !!s.air;
    const tr = s.trick;
    const C = s.crash;
    P.speed += ((s.speed || 0) - P.speed) * k(3);
    // attack position: lower and tighter as speed rises, legs soak up the hits
    const speedTuck = clamp((P.speed - 12) / 16, 0, 1);
    const crouchT = (air ? 0.5 : 0.22 + clamp(s.compress, -0.3, 1) * 0.7) + speedTuck * 0.28;
    P.crouch += (crouchT - P.crouch) * k(10);
    P.tuck += ((air ? 1 : 0) - P.tuck) * k(6);
    P.back += ((s.braking ? 1 : 0) - P.back) * k(6);
    P.armUp += ((s.victory || 0) - P.armUp) * k(4);
    P.steer += ((s.steer || 0) - P.steer) * k(10);
    P.lean += ((s.lean || 0) - P.lean) * k(12);
    P.pitch += ((s.pitch || 0) - P.pitch) * k(air ? 4 : 10);
    P.standing += ((s.stand ? 1 : 0) - P.standing) * k(5);
    P.crash += ((C ? 1 : 0) - P.crash) * k(C ? 8 : 3);
    // tricks: authored curves that return to neutral by p = 1
    let whipT = 0;
    let tableT = 0;
    let barT = 0;
    let spinT = 0;
    if (tr) {
      const p = clamp(tr.p, 0, 1);
      const bell = Math.sin(p * Math.PI);
      if (tr.kind === "whip") whipT = bell * tr.dir;
      if (tr.kind === "tabletop") tableT = bell;
      if (tr.kind === "barspin") barT = ease(p) * Math.PI * 2;
      if (tr.kind === "spin") spinT = ease(p) * Math.PI * 2 * tr.dir;
    }
    P.whip += (whipT - P.whip) * k(18);
    P.table += (tableT - P.table) * k(18);
    P.bar = barT; // exact, wraps to 0
    P.spin = spinT;

    // cranks: turn when pedalling, level out when coasting
    if (s.pedaling) P.crankA = s.pedal * 2;
    else {
      const lvl = Math.round((P.crankA - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
      P.crankA += (lvl - P.crankA) * k(6);
    }
    cranks.rotation.x = P.crankA;
    crankArms.forEach((arm, i) => {
      const a = i === 0 ? 0 : Math.PI;
      const side = arm.userData.side;
      arm.position.set(side * 0.085, Math.cos(a) * 0.085, Math.sin(a) * 0.085);
      arm.rotation.x = a;
      pedals[i].position.set(side * 0.13, Math.cos(a) * 0.17, Math.sin(a) * 0.17);
      pedals[i].rotation.x = -P.crankA;
    });
    const spinRate = s.wheelSpin ?? 0;
    rearW.rotation.x = spinRate;
    frontW.rotation.x = spinRate;
    front.rotation.y = P.steer * 0.32 + P.bar;

    // body attitude: the bike leans into the turn, the rider stays more upright
    tilt.rotation.set(P.pitch, 0, P.lean * (1 - P.standing));
    spin.rotation.y = P.spin;
    susp.position.y = -clamp(s.compress, -0.3, 1) * 0.07;
    // whip / tabletop act on the bike under the rider; in the air the bike is pulled up
    bike.rotation.set(-P.tuck * 0.06, P.whip * 0.9, P.whip * 0.35 + P.table * 1.15);
    bike.position.set(P.table * 0.12, P.table * 0.1 + P.tuck * 0.08, 0);

    // --- rider pose ---------------------------------------------------------------------
    bike.updateMatrix();
    const pedalRock = s.pedaling && !air ? Math.sin(P.crankA) : 0;
    const upright = 1 - P.standing;
    riderG.position.set(-P.lean * 0.12 * upright + pedalRock * 0.025, 0, 0);
    riderG.rotation.set(C ? 0 : 0, 0, -P.lean * 0.45 * upright + P.table * 0.25 + pedalRock * 0.04);
    for (let i = 0; i < 2; i++) {
      const ped = pedals[i];
      tmpD.copy(ped.position).applyEuler(cranks.rotation).add(cranks.position);
      pedPos[i].copy(tmpD).applyMatrix4(bike.matrix);
    }
    const st = P.standing;
    const cr = P.crouch;
    // hips hang back over the rear wheel (more under braking), chest low over the bars
    // attack position: standing on the pedals above the dropped saddle, hips
    // back, chest forward over the stem, elbows and knees bent to soak hits
    pelvisC.set(0, 1.07 - cr * 0.22 - P.tuck * 0.06 + Math.abs(pedalRock) * 0.03, -0.29 - cr * 0.09 - P.back * 0.12);
    chest.set(0, pelvisC.y + 0.31 - cr * 0.09 + P.back * 0.05, pelvisC.z + 0.42 + cr * 0.05 - P.back * 0.05);
    if (st > 0.01) {
      // standing beside the bike (menu)
      pelvisC.lerp(v1.set(0.62, 0.96, -0.05), st);
      chest.lerp(v2.set(0.63, 1.46, 0.0), st);
    }
    // crash: thrown forward, tumbling
    let tumble = 0;
    if (C) {
      const t = C.t;
      tumble = t * (C.fell ? 6 : 9) * Math.exp(-t * (C.fell ? 0.3 : 1.2));
      const fly = Math.min(t, 0.8);
      pelvisC.z += fly * 1.6 + 0.2;
      pelvisC.y += Math.max(0, 0.7 * Math.sin(Math.min(t, 0.6) * 5)) - (C.fell ? 0 : Math.min(t, 0.8) * 0.9);
      chest.z += fly * 1.8 + 0.25;
      chest.y = pelvisC.y + 0.3;
    }
    riderG.rotation.x = tumble;
    // body follows the bars: when a trick (tabletop, whip) or a hard steer pulls
    // the grips away, shift chest (and some hip) toward them instead of
    // stretching the arms
    if (!C && st < 0.5 && !(P.bar > 0.3 && P.bar < Math.PI * 2 - 0.3)) {
      front.updateMatrixWorld(true);
      riderG.updateMatrixWorld(true);
      let best = 0;
      for (let i = 0; i < 2; i++) {
        tmpD.copy(i === 0 ? barL : barR);
        front.localToWorld(tmpD);
        riderG.worldToLocal(tmpD);
        v1.set(chest.x + (i === 0 ? shW : -shW), chest.y, chest.z);
        const ex = v1.distanceTo(tmpD) - (UPPER + FORE) * 0.92;
        if (ex > best) {
          best = ex;
          v2.subVectors(tmpD, v1).normalize();
        }
      }
      if (best > 0) {
        chest.addScaledVector(v2, best);
        pelvisC.addScaledVector(v2, best * 0.45);
      }
    }
    // torso (lathe: waist → ribcage → shoulders)
    v1.subVectors(chest, pelvisC);
    const tl = v1.length();
    fwd.copy(v1).normalize();
    tmpQ.setFromUnitVectors(UP, fwd);
    bk.set(0, 0, -1).applyQuaternion(tmpQ);
    torso.position.copy(pelvisC).addScaledVector(fwd, -0.04);
    torso.quaternion.copy(tmpQ);
    torso.scale.set(0.2, tl + 0.12, 0.145);
    stripe.position.copy(pelvisC).addScaledVector(fwd, tl * 0.5);
    stripe.quaternion.copy(tmpQ);
    stripe.scale.set(0.207, (tl + 0.12) * 0.16, 0.152);
    // hydration pack on the back, straps over the chest
    pack.position.copy(pelvisC).addScaledVector(fwd, tl * 0.6).addScaledVector(bk, 0.15);
    pack.quaternion.copy(tmpQ);
    pack.scale.set(0.24, 0.32, 0.09);
    [packStrapL, packStrapR].forEach((strap, j) => {
      strap.position.copy(pelvisC).addScaledVector(fwd, tl * 0.72);
      strap.position.x += (j ? -1 : 1) * 0.085;
      strap.quaternion.copy(tmpQ);
      strap.scale.set(0.035, 0.32, 0.31);
    });
    pelvis.position.copy(pelvisC);
    pelvis.quaternion.copy(tmpQ);
    pelvis.scale.set(0.17, 0.13, 0.13);
    // head: held level, eyes up the trail and into the turn
    headC.copy(chest).addScaledVector(fwd, 0.1);
    headC.y += 0.09;
    headC.z += 0.04;
    limb(neck, chest, headC, 0.055);
    head.position.copy(headC);
    head.position.y += 0.045;
    tmpE.set(-0.1 + cr * 0.25 - P.pitch * 0.6 - st * 0.1, P.steer * 0.35 + st * 0.5, -P.lean * 0.3 * upright);
    head.quaternion.setFromEuler(tmpE);
    // legs (knees out a little, pads on)
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      hip.set(pelvisC.x + side * hipW, pelvisC.y - 0.02, pelvisC.z);
      if (st > 0.5) foot.set(0.62 + side * 0.13, 0.06, -0.05 + side * 0.08);
      else if (C) foot.set(side * 0.2, pelvisC.y - 0.75, pelvisC.z + 0.2 + Math.sin(C.t * 7 + i) * 0.2);
      else foot.copy(pedPos[i]).add(v1.set(side * 0.01, 0.05, 0));
      if (i === 0) rig.leg = 0;
      rig.leg = Math.max(rig.leg, hip.distanceTo(foot) / (THIGH + SHIN));
      bendKnee.set(side * 0.35, 0.1, 1);
      ik(hip, foot, THIGH, SHIN, bendKnee, knee);
      limb(L.thigh[i], hip, knee, 0.085);
      limb(L.shin[i], knee, foot, 0.06);
      L.knee[i].position.copy(knee);
      L.knee[i].scale.setScalar(0.068);
      // knee pad on the front of the knee, along the shin
      v1.subVectors(foot, knee).normalize();
      v2.subVectors(hip, knee).normalize();
      v3.addVectors(v1, v2).normalize().multiplyScalar(-1);
      L.kneePad[i].position.copy(knee).addScaledVector(v3, 0.045).addScaledVector(v1, 0.04);
      L.kneePad[i].quaternion.setFromUnitVectors(UP, v1);
      L.foot[i].position.copy(foot).add(v1.set(0, 0.04, 0.035));
      L.foot[i].scale.set(0.058, 0.045, 0.135);
      L.sole[i].position.copy(foot).add(v1.set(0, 0.0, 0.035));
      L.sole[i].scale.set(0.11, 0.02, 0.27);
    }
    // arms: elbows out and bent (ready to absorb), hands wrapped on the grips
    front.updateMatrixWorld(true);
    riderG.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      sh.copy(chest).addScaledVector(fwd, -0.04);
      sh.x += side * shW;
      L.shoulder[i].position.copy(sh);
      L.shoulder[i].scale.setScalar(0.07);
      tmpD.copy(i === 0 ? barL : barR);
      front.localToWorld(tmpD);
      riderG.worldToLocal(tmpD);
      grip.copy(tmpD);
      const freeHands = P.bar > 0.3 && P.bar < Math.PI * 2 - 0.3;
      if (freeHands) grip.set(side * 0.42, chest.y + 0.05, chest.z + 0.25);
      if (st > 0.5 && i === 0) grip.set(0.84, 0.92, 0.02);
      if (C) grip.set(side * 0.5, chest.y + 0.3 * Math.sin(C.t * 6 + i), chest.z + 0.3);
      const up = P.armUp * (i === 0 ? 1 : opts.bothArms ? 1 : 0.0);
      if (up > 0.01) grip.lerp(v2.set(sh.x + side * 0.15, sh.y + 0.62, sh.z + 0.05), up);
      if (i === 0) rig.arm = 0;
      rig.arm = Math.max(rig.arm, sh.distanceTo(grip) / (UPPER + FORE));
      bendElbow.set(side * 1.0, -0.15, -0.35);
      ik(sh, grip, UPPER, FORE, bendElbow, elbow);
      limb(L.upper[i], sh, elbow, 0.055);
      limb(L.fore[i], elbow, grip, 0.045);
      L.elbow[i].position.copy(elbow);
      L.elbow[i].scale.setScalar(0.055);
      v1.subVectors(grip, elbow).normalize();
      L.hand[i].position.copy(grip);
      L.hand[i].quaternion.setFromUnitVectors(UP, v1);
      L.hand[i].scale.set(0.085, 0.09, 0.05);
      L.fingers[i].position.copy(grip).addScaledVector(v1, 0.04);
      L.fingers[i].position.y -= 0.025;
      L.fingers[i].quaternion.copy(L.hand[i].quaternion);
      L.fingers[i].scale.set(0.08, 0.05, 0.06);
    }
  }

  function dispose() {
    for (const m of mats) m.dispose();
    if (blob) blob.geometry.dispose();
  }

  update({ speed: 0, pedal: 0, steer: 0, lean: 0, pitch: 0, compress: 0 }, 1);
  return { root, update, dispose, blob, bike, riderG, spec, rig };
}

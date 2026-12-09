/**
 * Delivery Rush — the traffic fleet.
 *
 * Five silhouettes (compact, sedan, taxi, van, box truck) built with the same
 * accumulator as everything else, but kept as bare geometry so the traffic
 * system can render each type with an InstancedMesh.
 *
 * Paint is the one thing that varies per car, so the paint channel is authored
 * in near-white shading values and tinted at runtime through instanceColor —
 * ten cars of one type, ten colours, one draw call.
 */

import * as THREE from "three";
import { MeshAcc } from "./geom.js";
import { rgb, shade } from "./palette.js";

const WHITE = [1, 1, 1];
const DARK = rgb("#20242a");
const TYRE = rgb("#141618");
const GLASS = rgb("#1d2a36");
const CHROME = rgb("#a8b0b8");

export const TRAFFIC_TYPES = [
  { id: "compact", L: 3.75, W: 1.76, H: 0.98, wr: 0.31, cabin: [-0.35, 0.85], speed: 1.0 },
  { id: "sedan", L: 4.5, W: 1.84, H: 1.04, wr: 0.33, cabin: [-0.55, 0.95], speed: 1.05 },
  { id: "taxi", L: 4.45, W: 1.84, H: 1.08, wr: 0.33, cabin: [-0.55, 0.95], speed: 1.0, taxi: true },
  { id: "van", L: 5.1, W: 2.0, H: 1.62, wr: 0.36, cabin: [0.4, 1.75], speed: 0.9 },
  { id: "truck", L: 7.3, W: 2.32, H: 2.5, wr: 0.45, cabin: [2.0, 3.3], speed: 0.78, truck: true },
];

/** Build every type once. Returns geometries + the per-type collision size. */
export function buildTrafficGeometries() {
  return TRAFFIC_TYPES.map((t) => {
    const A = {
      paint: new MeshAcc(1024),
      dark: new MeshAcc(512),
      glass: new MeshAcc(256),
      lights: new MeshAcc(128),
    };
    if (t.truck) drawTruck(A, t);
    else drawCar(A, t);
    return {
      id: t.id,
      paint: A.paint.build(),
      dark: A.dark.build(),
      glass: A.glass.build(),
      lights: A.lights.build(),
      L: t.L,
      W: t.W,
      hw: t.W / 2 + 0.15,
      hd: t.L / 2 + 0.15,
      speed: t.speed,
    };
  });
}

function wheels(A, t) {
  const axleF = t.L * 0.32;
  const axleR = -t.L * 0.32;
  for (const sx of [-1, 1]) {
    for (const az of [axleF, axleR]) {
      wheel(A, t, sx, az);
    }
  }
}

/** Tyre, silver rim face and a dark arch cut-out behind it. */
function wheel(A, t, sx, az) {
  const x = sx * (t.W / 2 - 0.08);
  const lat = [0, 0, Math.PI / 2];
  A.dark.add("cyl12", [x, t.wr, az], [t.wr * 2, t.W * 0.15, t.wr * 2], TYRE, lat);
  A.glass.add("cyl12", [x + sx * t.W * 0.07, t.wr, az], [t.wr * 1.18, 0.02, t.wr * 1.18], [0.5, 0.52, 0.55], lat);
  A.dark.add("cyl12", [sx * (t.W / 2 - 0.03), t.wr, az], [t.wr * 2.45, 0.1, t.wr * 2.45], [0.35, 0.35, 0.35], lat);
}

const smooth = (u) => u * u * (3 - 2 * u);
const clamp01 = (u) => Math.max(0, Math.min(1, u));

function drawCar(A, t) {
  const floor = t.wr * 0.62;
  const top = floor + t.H;
  const [cs, ce] = t.cabin;
  const cabinH = t.H * (t.H > 1.3 ? 0.62 : 0.72);
  const cabinW = t.W * (t.H > 1.3 ? 0.98 : 0.92);
  const van = t.H > 1.3;
  const nose = t.L / 2;
  const tail = -t.L / 2;

  // rounded hull; vans keep a tall full-height body
  const hullZ = [0, 0.02, 0.06, 0.16, 0.35, 0.5, 0.7, 0.86, 0.94, 0.98, 1];
  const hull = hullZ.map((u) => {
    const z = tail + t.L * u;
    const edge = Math.max(0, 1 - u / 0.1, 1 - (1 - u) / 0.1);
    const fT = clamp01((z - ce) / Math.max(0.01, nose - ce));
    const rT = clamp01((cs - z) / Math.max(0.01, cs - tail));
    const drop = van ? 0.18 * fT ** 1.4 : 0.14 * fT ** 1.3 + 0.1 * rT ** 1.3;
    return {
      z,
      y0: floor + 0.1 * edge,
      y1: top - drop - 0.07 * edge ** 2,
      hw: (t.W / 2) * (1 - 0.17 * edge ** 1.5),
    };
  });
  A.paint.loft(hull, (v) => [0.8 + 0.2 * (v + 1) * 0.5, 0.8 + 0.2 * (v + 1) * 0.5, 0.8 + 0.2 * (v + 1) * 0.5], { n: van ? 5 : 4, seg: 14 });

  // glasshouse: smooth ramp front and back, glass flanks
  const rakeF = Math.atan2(Math.min(0.5, (ce - cs) * 0.3), cabinH);
  const rakeR = Math.atan2(Math.min(0.34, (ce - cs) * 0.34), cabinH);
  const zr1 = cs + Math.tan(rakeR) * cabinH;
  const zf1 = ce - Math.tan(rakeF) * cabinH;
  const secs = [];
  for (let i = 0; i <= 8; i++) {
    const z = cs + ((ce - cs) * i) / 8;
    const p = smooth(clamp01(Math.min((z - cs) / Math.max(0.05, zr1 - cs), (ce - z) / Math.max(0.05, ce - zf1))));
    secs.push({ z, y0: top - 0.05, y1: top - 0.05 + (cabinH + 0.05) * p, hw: (cabinW / 2) * (0.84 + 0.1 * p) });
  }
  A.glass.loft(secs, GLASS, { n: van ? 5 : 3.4, seg: 12 });
  A.paint.loft(
    [
      { z: zr1 + 0.04, y0: top + cabinH - 0.05, y1: top + cabinH + 0.012, hw: (cabinW / 2) * 0.82 },
      { z: (zr1 + zf1) / 2, y0: top + cabinH - 0.05, y1: top + cabinH + 0.02, hw: (cabinW / 2) * 0.9 },
      { z: zf1 - 0.04, y0: top + cabinH - 0.05, y1: top + cabinH + 0.012, hw: (cabinW / 2) * 0.82 },
    ],
    [1.06, 1.06, 1.06],
    { n: 4, seg: 10 },
  );
  for (const sx of [-1, 1]) {
    A.dark.add("box", [sx * (cabinW / 2 + 0.07), top + 0.06, ce - 0.15], [0.12, 0.035, 0.035], DARK); // mirror stalk
    A.paint.add("sphere", [sx * (cabinW / 2 + 0.16), top + 0.09, ce - 0.17], [0.09, 0.1, 0.17], [0.9, 0.9, 0.9]);
  }

  // bumpers, grille, sill
  A.dark.add("box", [0, floor + 0.06, 0], [t.W * 0.98, 0.14, t.L * 0.8], [0.8, 0.8, 0.8]);
  A.dark.loft([{ z: nose - 0.26, y0: floor + 0.1, y1: floor + 0.4, hw: t.W * 0.49 }, { z: nose, y0: floor + 0.12, y1: floor + 0.38, hw: t.W * 0.42 }], DARK, { n: 3, seg: 10 });
  A.dark.loft([{ z: tail, y0: floor + 0.12, y1: floor + 0.38, hw: t.W * 0.42 }, { z: tail + 0.26, y0: floor + 0.1, y1: floor + 0.4, hw: t.W * 0.49 }], DARK, { n: 3, seg: 10 });
  A.dark.add("box", [0, floor + 0.6, nose - 0.06], [t.W * 0.44, 0.2, 0.08], shade(DARK, 1.3));

  for (const sx of [-1, 1]) {
    A.lights.add("sphere", [sx * t.W * 0.33, floor + 0.64, nose - 0.08], [t.W * 0.22, 0.14, 0.14], rgb("#fff2d6"));
    A.lights.add("sphere", [sx * t.W * 0.35, floor + 0.68, tail + 0.07], [t.W * 0.22, 0.15, 0.14], rgb("#d63a2a"));
  }

  if (t.taxi) {
    A.lights.add("box", [0, top + cabinH + 0.12, (cs + ce) / 2], [0.62, 0.18, 0.24], rgb("#ffd24a"));
    for (const sx of [-1, 1]) {
      A.dark.add("box", [sx * (t.W / 2 + 0.005), top - 0.3, 0], [0.02, 0.24, t.L * 0.42], [1.4, 1.4, 1.4]);
    }
  }
  wheels(A, t);
}

function drawTruck(A, t) {
  const floor = t.wr * 0.7;
  const [cs, ce] = t.cabin;
  const cabH = 1.85;
  const boxH = t.H;

  // chassis
  A.dark.add("box", [0, floor + 0.22, 0], [t.W * 0.86, 0.3, t.L * 0.95], DARK);
  // cab
  A.paint.loft([{ z: cs, y0: floor + 0.3, y1: floor + 0.3 + cabH, hw: t.W * 0.5 }, { z: (cs + ce) / 2 + 0.3, y0: floor + 0.3, y1: floor + 0.3 + cabH, hw: t.W * 0.5 }, { z: ce - 0.1, y0: floor + 0.3, y1: floor + 0.3 + cabH * 0.93, hw: t.W * 0.48 }, { z: ce, y0: floor + 0.34, y1: floor + 0.3 + cabH * 0.8, hw: t.W * 0.44 }], WHITE, { n: 5, seg: 12 });
  A.glass.add("box", [0, floor + 1.55, ce - 0.04], [t.W * 0.88, 0.85, 0.06], GLASS, [-0.12, 0, 0]);
  for (const sx of [-1, 1]) {
    A.glass.add("box", [sx * (t.W / 2 - 0.02), floor + 1.5, (cs + ce) / 2], [0.05, 0.7, (ce - cs) * 0.55], GLASS);
    A.dark.add("box", [sx * (t.W / 2 + 0.14), floor + 1.75, ce - 0.2], [0.12, 0.4, 0.1], DARK);
  }
  // box body
  const boxZ = (-t.L / 2 + cs) / 2;
  A.paint.loft([{ z: boxZ - (cs + t.L / 2 - 0.2) / 2, y0: floor + 0.5, y1: floor + 0.5 + boxH, hw: t.W * 0.5 }, { z: boxZ + (cs + t.L / 2 - 0.2) / 2, y0: floor + 0.5, y1: floor + 0.5 + boxH, hw: t.W * 0.5 }], [1.05, 1.05, 1.05], { n: 8, seg: 12 });
  A.dark.add("box", [0, floor + 0.5 + boxH - 0.06, boxZ], [t.W * 1.05, 0.12, cs + t.L / 2 - 0.15], [0.85, 0.85, 0.85]);
  A.dark.add("box", [0, floor + 0.5 + boxH / 2, -t.L / 2 + 0.06], [t.W * 0.92, boxH * 0.86, 0.1], [0.75, 0.75, 0.75]);
  A.dark.add("box", [0, floor + 0.42, t.L / 2 - 0.06], [t.W * 0.94, 0.4, 0.2], DARK);

  for (const sx of [-1, 1]) {
    A.lights.add("box", [sx * t.W * 0.34, floor + 0.72, t.L / 2 - 0.02], [t.W * 0.2, 0.18, 0.08], rgb("#fff2d6"));
    A.lights.add("box", [sx * t.W * 0.34, floor + 0.8, -t.L / 2 + 0.02], [t.W * 0.16, 0.2, 0.08], rgb("#d63a2a"));
    A.lights.add("box", [sx * t.W * 0.3, floor + 0.5 + boxH + 0.06, boxZ + 1.4], [0.12, 0.08, 0.12], rgb("#ffb03a"));
  }
  wheels(A, t);
  // second rear axle
  for (const sx of [-1, 1]) wheel(A, t, sx, -t.L * 0.32 + 1.1);
}

/** Materials shared by every traffic InstancedMesh. */
export function trafficMaterials(theme) {
  return {
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.22, envMapIntensity: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1, envMapIntensity: 0.1 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.8, envMapIntensity: 1.3 }),
    lights: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
}

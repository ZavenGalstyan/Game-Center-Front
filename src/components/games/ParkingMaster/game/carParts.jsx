/**
 * Parking Master — shared car models.
 *
 * Three body styles (compact hatch, sedan, SUV) built procedurally from side
 * silhouettes: the lower body is an extruded, bevelled profile with real wheel
 * arch cut-outs, a sloped hood and boot; the greenhouse is a second extruded
 * profile in glass, capped by a painted roof with pillars. Bumpers, grille,
 * skirts, mirrors, wheel wells, plates and lights are separate small parts.
 *
 * Performance:
 *  - every geometry is built ONCE per body style and cached at module level;
 *    parts that share a material are merged, so a whole car is ~8 draw calls
 *    plus its wheels (2 each), whatever the number of cars on screen.
 *  - materials are shared too (paint cached per colour). Only the player car
 *    owns its light materials, because it animates them; those are disposed
 *    when the car unmounts.
 *  - shared geometries/materials are passed as props, so R3F never disposes
 *    them on unmount.
 *
 * Units are metres. Local +Z is the front of the car; the car stands on y=0
 * and the wheels touch the ground exactly (centre at y = wheel radius).
 */

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * Side-profile numbers per style. u runs along the car (+ = front), v is
 * height. `wb` is the wheelbase, close to the physics WHEELBASE (2.4) so the
 * steering arc on screen matches the wheels.
 */
export const BODY_SPECS = {
  compact: {
    len: 4.0, wid: 1.78, wheelR: 0.31, tireW: 0.205, wb: 2.46, axleShift: 0.04, yb: 0.2,
    noseY: 0.66, hoodY: 0.8, beltY: 0.93, cowlU: 0.72, roofFU: -0.05, roofRU: -1.4, roofY: 1.47,
    rearBaseU: -1.86, tailY: 1.0, deckU: -1.9, hatch: true,
  },
  sedan: {
    len: 4.5, wid: 1.84, wheelR: 0.33, tireW: 0.215, wb: 2.7, axleShift: 0.02, yb: 0.21,
    noseY: 0.64, hoodY: 0.79, beltY: 0.92, cowlU: 0.86, roofFU: 0.04, roofRU: -1.0, roofY: 1.42,
    rearBaseU: -1.6, tailY: 0.96, deckU: -2.12, hatch: false,
  },
  suv: {
    len: 4.55, wid: 1.92, wheelR: 0.37, tireW: 0.235, wb: 2.74, axleShift: 0.02, yb: 0.31,
    noseY: 0.88, hoodY: 1.02, beltY: 1.12, cowlU: 1.12, roofFU: 0.32, roofRU: -1.98, roofY: 1.76,
    rearBaseU: -2.16, tailY: 1.18, deckU: -2.2, hatch: true,
  },
};

const specOf = (t) => BODY_SPECS[t] || BODY_SPECS.compact;
const BEVEL = 0.045;

/* ------------------------------------------------------------- materials */

const paintCache = new Map();
function paintMaterial(color) {
  let m = paintCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.22 });
    paintCache.set(color, m);
  }
  return m;
}

let shared = null;
function sharedMaterials() {
  if (shared) return shared;
  shared = {
    glass: new THREE.MeshStandardMaterial({ color: "#1c2834", emissive: "#0d1822", roughness: 0.08, metalness: 0.1 }),
    trim: new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.7, side: THREE.DoubleSide }),
    chrome: new THREE.MeshStandardMaterial({ color: "#d9dee4", roughness: 0.28, metalness: 0.35 }),
    tire: new THREE.MeshStandardMaterial({ color: "#141518", roughness: 0.9 }),
    plate: new THREE.MeshStandardMaterial({ color: "#eef0ea", roughness: 0.6 }),
    head: new THREE.MeshStandardMaterial({ color: "#f4f1e6", emissive: "#fff1c8", emissiveIntensity: 0.12, roughness: 0.2 }),
    brake: new THREE.MeshStandardMaterial({ color: "#6a1410", emissive: "#ff2a1e", emissiveIntensity: 0.22, roughness: 0.3 }),
    reverse: new THREE.MeshStandardMaterial({ color: "#d8d8d8", emissive: "#ffffff", emissiveIntensity: 0.03, roughness: 0.3 }),
    shadow: new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.85 }),
  };
  return shared;
}

/** soft radial contact shadow, 64px, shared by every car */
function blobTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.62)");
  g.addColorStop(0.55, "rgba(0,0,0,0.38)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------- geometry */

/** Extrude a (u,v) side profile across the car width, centred on x = 0. */
function extrudeProfile(shape, width, bevel = BEVEL, size = BEVEL * 0.85) {
  const depth = Math.max(0.01, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: size,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // shape x (u) -> world z, extrusion z -> world x
  g.rotateY(-Math.PI / 2);
  g.translate(depth / 2, 0, 0);
  return prep(g);
}

/** non-indexed position/normal/uv only, so any parts can be merged */
function prep(g) {
  const out = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(out.attributes)) {
    if (k !== "position" && k !== "normal" && k !== "uv") out.deleteAttribute(k);
  }
  out.clearGroups();
  if (out !== g) g.dispose();
  return out;
}

function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.rotateX(rx).rotateY(ry).rotateZ(rz);
  g.translate(x, y, z);
  return prep(g);
}

function merge(list) {
  const g = mergeGeometries(list, false);
  list.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
}

/** wheel centre (u) of the front / rear axle */
const axles = (s) => ({ zf: s.wb / 2 + s.axleShift, zr: -s.wb / 2 + s.axleShift });

/** arc over a wheel, from the body's bottom line on one side to the other */
function arch(shape, zc, s, ra) {
  const wy = s.wheelR;
  const d = Math.asin(Math.min(0.99, (wy - s.yb) / ra));
  shape.absarc(zc, wy, ra, Math.PI + d, -d, true);
}

function lowerBodyShape(s) {
  const F = s.len / 2 - BEVEL;
  const R = -s.len / 2 + BEVEL;
  const { zf, zr } = axles(s);
  const ra = s.wheelR + 0.1;
  const yb = s.yb;
  const sh = new THREE.Shape();
  sh.moveTo(R + 0.14, yb);
  sh.lineTo(zr - ra, yb);
  arch(sh, zr, s, ra);
  sh.lineTo(zf - ra, yb);
  arch(sh, zf, s, ra);
  sh.lineTo(F - 0.22, yb);
  sh.quadraticCurveTo(F, yb, F, yb + 0.16);
  // bumper face leans back slightly toward the hood line
  sh.quadraticCurveTo(F, s.noseY - 0.12, F - 0.05, s.noseY - 0.04);
  sh.quadraticCurveTo(F - 0.09, s.noseY + 0.03, F - 0.22, s.noseY + 0.05);
  // hood rises to the cowl with a slight crown
  sh.quadraticCurveTo((F + s.cowlU) / 2, s.hoodY + 0.02, s.cowlU, s.beltY);
  sh.lineTo(s.rearBaseU, s.beltY);
  if (s.hatch) {
    sh.lineTo(s.deckU, s.tailY);
    sh.quadraticCurveTo(R, s.tailY, R, s.tailY - 0.14);
  } else {
    // sedan boot: short rise to the deck, then a rounded tail
    sh.quadraticCurveTo(s.rearBaseU - 0.25, s.tailY, s.deckU + 0.2, s.tailY);
    sh.quadraticCurveTo(R, s.tailY, R, s.tailY - 0.14);
  }
  sh.lineTo(R, yb + 0.18);
  sh.quadraticCurveTo(R, yb, R + 0.14, yb);
  return sh;
}

function greenhouseShape(s) {
  const sh = new THREE.Shape();
  const base = s.beltY - 0.03;
  sh.moveTo(s.cowlU - 0.02, base);
  // curved windshield up to the roof's front edge
  sh.quadraticCurveTo(s.roofFU + 0.18, s.roofY - 0.04, s.roofFU, s.roofY);
  sh.quadraticCurveTo((s.roofFU + s.roofRU) / 2, s.roofY + 0.035, s.roofRU, s.roofY);
  if (s.hatch) sh.quadraticCurveTo(s.rearBaseU + 0.06, s.roofY - 0.08, s.rearBaseU, base);
  else sh.quadraticCurveTo(s.roofRU - 0.32, s.roofY - 0.06, s.rearBaseU, base);
  sh.lineTo(s.cowlU - 0.02, base);
  return sh;
}

function roofShape(s) {
  const sh = new THREE.Shape();
  const a = s.roofFU - 0.03;
  const b = s.roofRU + (s.hatch ? 0.02 : 0.06);
  const y0 = s.roofY - 0.05;
  sh.moveTo(a, y0);
  sh.quadraticCurveTo(a + 0.02, s.roofY + 0.02, a - 0.06, s.roofY + 0.005);
  sh.lineTo(a - 0.05, s.roofY + 0.012);
  sh.quadraticCurveTo((a + b) / 2, s.roofY + 0.06, b + 0.03, s.roofY + 0.012);
  sh.lineTo(b, y0);
  sh.lineTo(a, y0);
  return sh;
}

const geoCache = new Map();

/** Every shared geometry of one body style. Built once, reused forever. */
export function carGeometries(bodyType) {
  const key = BODY_SPECS[bodyType] ? bodyType : "compact";
  let G = geoCache.get(key);
  if (G) return G;
  const s = specOf(key);
  const F = s.len / 2;
  const R = -s.len / 2;
  const { zf, zr } = axles(s);
  const ra = s.wheelR + 0.1;
  const hw = s.wid / 2;
  const glassW = s.wid - 0.3;
  const gx = glassW / 2;

  /* paint: lower body + roof + A/C pillars + mirror housings */
  const paint = [
    extrudeProfile(lowerBodyShape(s), s.wid),
    extrudeProfile(roofShape(s), glassW + 0.06, 0.03, 0.025),
  ];
  // A pillars follow the windshield line from cowl to roof
  const aLen = Math.hypot(s.cowlU - s.roofFU, s.roofY - s.beltY);
  const aAng = Math.atan2(s.roofY - s.beltY, s.cowlU - s.roofFU);
  const cLen = Math.hypot(s.roofRU - s.rearBaseU, s.roofY - s.beltY);
  const cAng = Math.atan2(s.roofY - s.beltY, s.roofRU - s.rearBaseU);
  for (const sx of [-1, 1]) {
    paint.push(box(0.05, 0.07, aLen, sx * (gx + 0.012), (s.beltY + s.roofY) / 2, (s.cowlU + s.roofFU) / 2 - 0.02, aAng, 0, 0));
    paint.push(box(0.05, 0.1, cLen, sx * (gx + 0.012), (s.beltY + s.roofY) / 2 - 0.01, (s.roofRU + s.rearBaseU) / 2 + 0.03, -cAng, 0, 0));
    paint.push(box(0.11, 0.12, 0.2, sx * (hw + 0.07), s.beltY + 0.07, s.cowlU - 0.16));
  }

  /* trim: bumpers' lower lips, grille, skirts, B pillars, mirror arms, wheel wells */
  const trim = [
    // slim grille between the headlights + lower intake
    box(s.wid * 0.36, 0.07, 0.05, 0, s.noseY - 0.11, F - 0.045),
    box(s.wid * 0.5, 0.07, 0.05, 0, s.yb + 0.12, F - 0.005),
    box(s.wid - 0.2, 0.06, 0.07, 0, s.yb + 0.03, F - 0.06),
    box(s.wid - 0.2, 0.08, 0.08, 0, s.yb + 0.05, R + 0.04),
  ];
  const skirtLen = zf - zr - ra * 2 - 0.02;
  const bU = s.roofFU - (s.roofFU - s.roofRU) * (s.hatch ? 0.42 : 0.5);
  for (const sx of [-1, 1]) {
    trim.push(box(0.03, 0.11, skirtLen, sx * (hw + 0.002), s.yb + 0.05, (zf + zr) / 2));
    trim.push(box(0.03, s.roofY - s.beltY - 0.04, 0.09, sx * (gx + 0.006), (s.roofY + s.beltY) / 2, bU));
    trim.push(box(0.12, 0.035, 0.05, sx * (hw + 0.01), s.beltY + 0.05, s.cowlU - 0.12));
    // door handles
    trim.push(box(0.02, 0.025, 0.14, sx * (hw + 0.004), s.beltY - 0.08, bU + 0.45));
    trim.push(box(0.02, 0.025, 0.14, sx * (hw + 0.004), s.beltY - 0.08, bU - 0.38));
  }
  // dark wheel wells, visible only through the arch openings
  for (const zc of [zf, zr]) {
    for (const sx of [-1, 1]) {
      const g = new THREE.CylinderGeometry(ra - 0.05, ra - 0.05, 0.46, 14, 1, true, -0.35, Math.PI + 0.7);
      g.rotateZ(Math.PI / 2);
      g.translate(sx * (hw - 0.27), s.wheelR, zc);
      trim.push(prep(g));
    }
  }

  /* glass */
  const glass = extrudeProfile(greenhouseShape(s), glassW, 0.035, 0.03);

  /* lights + plates */
  const head = [];
  const brake = [];
  const rev = [];
  const plate = [box(0.46, 0.11, 0.02, 0, s.yb + 0.25, F + 0.003), box(0.46, 0.11, 0.02, 0, s.tailY - 0.33, R - 0.005)];
  for (const sx of [-1, 1]) {
    head.push(box(0.36, 0.085, 0.08, sx * (hw - 0.3), s.noseY - 0.09, F - 0.05, 0, sx * 0.2, 0));
    brake.push(box(0.34, 0.1, 0.06, sx * (hw - 0.27), s.tailY - 0.13, R + 0.01, 0, -sx * 0.16, 0));
    rev.push(box(0.1, 0.06, 0.05, sx * (hw - 0.56), s.tailY - 0.15, R + 0.0));
  }
  if (!s.hatch) brake.push(box(s.wid - 1.3, 0.035, 0.04, 0, s.tailY - 0.1, R + 0.005));

  G = {
    spec: s,
    paint: merge(paint),
    trim: merge(trim),
    glass,
    head: merge(head),
    brake: merge(brake),
    reverse: merge(rev),
    plate: merge(plate),
    wheel: wheelGeometries(s.wheelR, s.tireW),
  };
  geoCache.set(key, G);
  return G;
}

/** tyre (rounded lathe + dark rim barrel) and bright alloy parts, axle along X */
function wheelGeometries(r, w) {
  const h = w / 2;
  const prof = [
    [r * 0.6, -h + 0.03], [r * 0.6, -h], [r - 0.035, -h], [r - 0.008, -h + 0.025],
    [r, -h + 0.05], [r, h - 0.05], [r - 0.008, h - 0.025], [r - 0.035, h], [r * 0.6, h], [r * 0.6, h - 0.03],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const tire = new THREE.LatheGeometry(prof, 22);
  tire.rotateZ(-Math.PI / 2);
  const tireParts = [prep(tire)];
  // dark backing discs, recessed, behind the spokes
  for (const sx of [-1, 1]) {
    const d = new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.02, 18);
    d.rotateZ(Math.PI / 2);
    d.translate(sx * (h - 0.06), 0, 0);
    tireParts.push(prep(d));
  }

  const alloy = [];
  for (const sx of [-1, 1]) {
    const lip = new THREE.TorusGeometry(r * 0.585, 0.018, 5, 22);
    lip.rotateY(Math.PI / 2);
    lip.translate(sx * (h - 0.012), 0, 0);
    alloy.push(prep(lip));
    const hub = new THREE.CylinderGeometry(r * 0.13, r * 0.15, 0.04, 10);
    hub.rotateZ(Math.PI / 2);
    hub.translate(sx * (h - 0.03), 0, 0);
    alloy.push(prep(hub));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const sp = new THREE.BoxGeometry(0.03, r * 0.5, 0.055);
      sp.translate(0, r * 0.32, 0);
      sp.rotateX(a);
      sp.translate(sx * (h - 0.035), 0, 0);
      alloy.push(prep(sp));
    }
  }
  return { tire: merge(tireParts), alloy: merge(alloy) };
}

/* ------------------------------------------------------------- components */

/** Static wheel (tyre + alloy). Wrap in a group and spin/steer that group. */
export function Wheel({ bodyType = "compact" }) {
  const G = carGeometries(bodyType);
  const M = sharedMaterials();
  return (
    <group>
      <mesh geometry={G.wheel.tire} material={M.tire} castShadow />
      <mesh geometry={G.wheel.alloy} material={M.chrome} />
    </group>
  );
}

let shadowGeo = null;
/** Soft contact shadow under a car (one shared unit plane, scaled per style). */
export function CarShadow({ bodyType = "compact" }) {
  const s = specOf(bodyType);
  if (!shadowGeo) shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  return (
    <mesh geometry={shadowGeo} material={sharedMaterials().shadow} position={[0, 0.015, 0]} scale={[s.wid + 0.7, 1, s.len + 0.9]} renderOrder={-1} />
  );
}

/** The four wheel centre positions in body-local space for a body type. */
export function wheelPositions(bodyType) {
  const s = specOf(bodyType);
  const { zf, zr } = axles(s);
  const x = s.wid / 2 - s.tireW / 2 - 0.07;
  const y = s.wheelR;
  return {
    r: s.wheelR,
    track: x * 2,
    wheelbase: zf - zr,
    fl: [-x, y, zf],
    fr: [x, y, zf],
    rl: [-x, y, zr],
    rr: [x, y, zr],
  };
}

/**
 * The car body (everything except wheels). `lightsRef` / `onLights`, when
 * passed, give the car its OWN light materials — { head:[m], brake:[m],
 * reverse:[m] } — so the player car can drive them without re-rendering;
 * other cars share static ones.
 */
export function CarShell({ color = "#e9edf2", bodyType = "compact", lightsRef, onLights, headlightCones = false, shadow = true }) {
  const G = carGeometries(bodyType);
  const M = sharedMaterials();
  const s = G.spec;
  const paint = paintMaterial(color);
  const own = Boolean(lightsRef || onLights);

  const lights = useMemo(() => {
    if (!own) return null;
    return { head: [M.head.clone()], brake: [M.brake.clone()], reverse: [M.reverse.clone()] };
  }, [own, M]);
  useEffect(() => () => {
    if (lights) for (const k of Object.keys(lights)) lights[k].forEach((m) => m.dispose());
  }, [lights]);
  if (lights) {
    if (lightsRef) lightsRef.current = lights;
    if (onLights) onLights(lights);
  }

  return (
    <group>
      <mesh geometry={G.paint} material={paint} castShadow receiveShadow />
      <mesh geometry={G.glass} material={M.glass} castShadow />
      <mesh geometry={G.trim} material={M.trim} />
      <mesh geometry={G.plate} material={M.plate} />
      <mesh geometry={G.head} material={lights ? lights.head[0] : M.head} />
      <mesh geometry={G.brake} material={lights ? lights.brake[0] : M.brake} />
      <mesh geometry={G.reverse} material={lights ? lights.reverse[0] : M.reverse} />

      {shadow && <CarShadow bodyType={bodyType} />}

      {headlightCones &&
        [-1, 1].map((sx) => (
          <spotLight
            key={sx}
            position={[sx * (s.wid / 2 - 0.3), s.noseY - 0.09, s.len / 2 - 0.1]}
            target-position={[sx * 2, -1, s.len / 2 + 8]}
            angle={0.5}
            penumbra={0.6}
            distance={16}
            intensity={6}
            color="#fff2cf"
          />
        ))}
    </group>
  );
}

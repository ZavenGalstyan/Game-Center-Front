/**
 * Parking Master — reusable 3D props.
 *
 * All procedural, all on shared materials. Sized against a 4 m car: cones reach
 * the bumper, curbs are ankle height, columns and barriers read as real
 * obstacles. Parked cars reuse the player car's shell with a lighter wheel set.
 */

import { useEffect, useMemo, forwardRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CarShell, Wheel, wheelPositions } from "./carParts.jsx";

/* ------------------------------------------------------------- parked car */

export function ParkedCar({ position = [0, 0, 0], heading = 0, color = "#556", bodyType = "sedan" }) {
  const wp = useMemo(() => wheelPositions(bodyType), [bodyType]);
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, heading, 0]}>
      <CarShell color={color} bodyType={bodyType} />
      {[wp.fl, wp.fr, wp.rl, wp.rr].map((p, i) => (
        <group key={i} position={p}>
          <Wheel bodyType={bodyType} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ cone */

export const Cone = forwardRef(function Cone({ position = [0, 0, 0] }, ref) {
  return (
    <group ref={ref} position={[position[0], 0, position[1]]}>
      <mesh position={[0, 0.02, 0]} castShadow>
        <boxGeometry args={[0.42, 0.04, 0.42]} />
        <meshStandardMaterial color="#1a1a1e" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.34, 0]} castShadow>
        <coneGeometry args={[0.19, 0.64, 16]} />
        <meshStandardMaterial color="#f4611e" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <coneGeometry args={[0.155, 0.16, 16]} />
        <meshStandardMaterial color="#f2f2f2" emissive="#cccccc" emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
});

/* --------------------------------------------------------------- barrier */

export function Barrier({ position = [0, 0, 0], heading = 0, size = [2.2, 0.55] }) {
  const [w, d] = size;
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, heading, 0]}>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.84, d]} />
        <meshStandardMaterial color="#c8c6bf" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[w, 0.3, d + 0.35]} />
        <meshStandardMaterial color="#b7b5ad" roughness={0.95} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2 - s * 0.18, 0.62, 0]} rotation={[0, 0, s * 0.25]}>
          <boxGeometry args={[0.12, 0.5, d]} />
          <meshStandardMaterial color="#e0a52e" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- column */

export function Column({ position = [0, 0, 0], size = [1.15, 1.15], height = 3.2 }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[size[0], height, size[1]]} />
        <meshStandardMaterial color="#8b8f94" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[size[0] + 0.02, 0.5, size[1] + 0.02]} />
        <meshStandardMaterial color="#e0b431" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[size[0] + 0.02, 0.16, size[1] + 0.02]} />
        <meshStandardMaterial color="#1c1c1f" roughness={0.8} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ wall */

export function WallProp({ position = [0, 0, 0], heading = 0, size = [1, 10], height = 1.4 }) {
  return (
    <mesh
      position={[position[0], height / 2, position[1]]}
      rotation={[0, heading, 0]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[size[0], height, size[1]]} />
      <meshStandardMaterial color="#7d7f84" roughness={0.95} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ curb */

export function CurbRing({ w, l, color = "#c7ccd0" }) {
  const t = 0.35;
  const h = 0.18;
  const seg = (args, pos) => (
    <mesh position={pos} receiveShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
  return (
    <group>
      {seg([w + t * 2, h, t], [0, h / 2, l / 2])}
      {seg([w + t * 2, h, t], [0, h / 2, -l / 2])}
      {seg([t, h, l], [w / 2, h / 2, 0])}
      {seg([t, h, l], [-w / 2, h / 2, 0])}
    </group>
  );
}

/* ------------------------------------------------------------------ tree */

/*
 * Trees and bushes share three cached geometry variants and a handful of
 * materials, so a row of twenty trees costs the same GPU memory as one.
 * Canopies are clusters of softly jittered blobs merged into one mesh.
 */
const propMats = new Map();
function propMat(key, params) {
  let m = propMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial(params);
    propMats.set(key, m);
  }
  return m;
}

function blob(r, x, y, z, seed) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const n = Math.sin(vx * 5.1 + seed) * Math.cos(vz * 4.3 + seed * 1.7) * Math.sin(vy * 3.7 + seed * 0.6);
    const k = 1 + n * 0.12;
    p.setXYZ(i, vx * k, vy * k * 0.9, vz * k);
  }
  g.computeVertexNormals();
  g.translate(x, y, z);
  const out = g.toNonIndexed();
  g.dispose();
  out.deleteAttribute("uv");
  return out;
}

const treeGeoCache = [];
function treeGeometry(variant) {
  if (treeGeoCache[variant]) return treeGeoCache[variant];
  const v = variant;
  const trunk = new THREE.CylinderGeometry(0.1, 0.17, 1.9, 7);
  trunk.translate(0, 0.95, 0);
  const branch = new THREE.CylinderGeometry(0.04, 0.07, 0.9, 5);
  branch.rotateZ(0.7 - v * 0.3);
  branch.translate(0.25, 1.75, 0.05);
  const trunkGeo = mergeGeometries([trunk.toNonIndexed(), branch.toNonIndexed()].map((g) => { g.deleteAttribute("uv"); return g; }));
  trunk.dispose();
  branch.dispose();
  const parts = [
    blob(1.0 + v * 0.08, 0, 2.35, 0, v + 1),
    blob(0.78, 0.55, 2.0, 0.25, v + 2),
    blob(0.72, -0.5, 2.15, -0.2, v + 3),
    blob(0.66, 0.1, 2.95, -0.1, v + 4),
    blob(0.6, -0.15, 2.0, 0.55, v + 5),
  ];
  const canopy = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  treeGeoCache[v] = { trunk: trunkGeo, canopy };
  return treeGeoCache[v];
}

const LEAF = ["#3f7d43", "#4a8a45", "#367240"];

export function Tree({ position = [0, 0, 0], scale = 1 }) {
  const v = Math.abs(Math.round(position[0] * 7 + position[1] * 3)) % 3;
  const G = treeGeometry(v);
  return (
    <group position={[position[0], 0, position[1]]} scale={scale} rotation={[0, (position[1] * 1.7) % 6.28, 0]}>
      <mesh geometry={G.trunk} material={propMat("bark", { color: "#6b4d33", roughness: 0.95 })} castShadow />
      <mesh geometry={G.canopy} material={propMat(`leaf${v}`, { color: LEAF[v], roughness: 0.85 })} castShadow receiveShadow />
    </group>
  );
}

export function Bush({ position = [0, 0, 0], scale = 1 }) {
  const G = treeGeometry(0);
  return (
    <mesh
      geometry={G.canopy}
      material={propMat("bush", { color: "#3d7a41", roughness: 0.9 })}
      position={[position[0], -1.45 * scale * 0.42, position[1]]}
      scale={scale * 0.42}
      castShadow
    />
  );
}

/* -------------------------------------------------------------- streetlamp */

export function StreetLamp({ position = [0, 0, 0], on = false, height = 5.2 }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.11, height, 8]} />
        <meshStandardMaterial color="#3a3f45" roughness={0.7} metalness={0.4} />
      </mesh>
      <mesh position={[0.55, height - 0.1, 0]}>
        <boxGeometry args={[1.2, 0.1, 0.1]} />
        <meshStandardMaterial color="#3a3f45" />
      </mesh>
      <mesh position={[1.05, height - 0.2, 0]}>
        <boxGeometry args={[0.34, 0.16, 0.24]} />
        <meshStandardMaterial
          color="#2c2f34"
          emissive={on ? "#ffdca0" : "#000000"}
          emissiveIntensity={on ? 1.4 : 0}
        />
      </mesh>
      {on && (
        <pointLight position={[1.05, height - 0.4, 0]} distance={16} intensity={30} color="#ffe6b8" />
      )}
    </group>
  );
}

/* -------------------------------------------------------------- building */

/*
 * Facade detail (windows on every side, floor bands, cornice, ground-floor
 * band) is merged into three geometries per building — lit glass, dark
 * glass, trim — so a tall tower is 4 draw calls instead of one per window.
 * Built once per building and disposed when it unmounts.
 */
export function Building({ position = [0, 0, 0], size = [10, 14, 10], color = "#8a8f97", lit = false, seed = 1 }) {
  const [w, h, d] = size;
  const geo = useMemo(() => {
    let n = seed * 9973 + 17;
    const rnd = () => {
      n = (n * 1664525 + 1013904223) % 4294967296;
      return n / 4294967296;
    };
    const on = [];
    const off = [];
    const trim = [];
    const quad = (list, cx, cy, cz, ww, hh, ry) => {
      const g = new THREE.PlaneGeometry(ww, hh);
      g.rotateY(ry);
      g.translate(cx, cy, cz);
      list.push(g);
    };
    const rows = Math.max(2, Math.floor((h - 2.2) / 2.8));
    const faces = [
      { len: w, depth: d, ry: 0, at: (u, y) => [u, y, d / 2 + 0.03] },
      { len: w, depth: d, ry: Math.PI, at: (u, y) => [-u, y, -d / 2 - 0.03] },
      { len: d, depth: w, ry: Math.PI / 2, at: (u, y) => [w / 2 + 0.03, y, -u] },
      { len: d, depth: w, ry: -Math.PI / 2, at: (u, y) => [-w / 2 - 0.03, y, u] },
    ];
    for (const f of faces) {
      const cols = Math.max(2, Math.floor((f.len - 1.2) / 2.1));
      const step = (f.len - 1.6) / Math.max(1, cols - 1);
      for (let r = 0; r < rows; r++) {
        const y = 3.2 + r * 2.8;
        if (y > h - 0.9) break;
        for (let c = 0; c < cols; c++) {
          const u = -f.len / 2 + 0.8 + c * step;
          const [x, yy, z] = f.at(u, y);
          quad(lit && rnd() > 0.45 ? on : off, x, yy, z, 1.05, 1.35, f.ry);
        }
        // floor band
        const [bx, by, bz] = f.at(0, y - 1.05);
        quad(trim, bx, by, bz, f.len, 0.16, f.ry);
      }
      // ground-floor band (shop-front strip)
      const [gx, gy, gz] = f.at(0, 1.25);
      quad(trim, gx, gy, gz, f.len - 0.4, 1.9, f.ry);
    }
    const cornice = new THREE.BoxGeometry(w + 0.36, 0.34, d + 0.36);
    cornice.translate(0, h + 0.12, 0);
    trim.push(cornice.toNonIndexed());
    cornice.dispose();
    const roofBox = new THREE.BoxGeometry(Math.min(3, w * 0.3), 1.2, Math.min(3, d * 0.3));
    roofBox.translate(w * 0.18, h + 0.9, -d * 0.15);
    trim.push(roofBox.toNonIndexed());
    roofBox.dispose();
    const mergeList = (list) => {
      if (!list.length) return null;
      const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
      const m = mergeGeometries(flat);
      list.forEach((g) => g.dispose());
      flat.forEach((g) => g.dispose());
      return m;
    };
    return { on: mergeList(on), off: mergeList(off), trim: mergeList(trim) };
  }, [w, h, d, seed, lit]);

  useEffect(() => () => { geo.on?.dispose(); geo.off?.dispose(); geo.trim?.dispose(); }, [geo]);

  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow material={propMat(`bld${color}`, { color, roughness: 0.92 })}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {geo.trim && <mesh geometry={geo.trim} material={propMat("bldTrim", { color: "#4f545c", roughness: 0.85 })} />}
      {geo.off && (
        <mesh
          geometry={geo.off}
          material={propMat("winOff", { color: "#2c3d50", emissive: "#0a1420", emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.2 })}
        />
      )}
      {geo.on && (
        <mesh geometry={geo.on} material={propMat("winOn", { color: "#ffe9b0", emissive: "#ffdf9c", emissiveIntensity: 0.9 })} />
      )}
    </group>
  );
}

/* -------------------------------------------------------------- parking sign */

export function ParkingSign({ position = [0, 0, 0], heading = 0 }) {
  return (
    <group position={[position[0], 0, position[1]]} rotation={[0, heading, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 2.2, 6]} />
        <meshStandardMaterial color="#4a4f55" metalness={0.4} roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <boxGeometry args={[0.62, 0.62, 0.05]} />
        <meshStandardMaterial color="#1f6fc4" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.3, 0.03]}>
        <planeGeometry args={[0.4, 0.5]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------- rooftop vent */

export function RoofVent({ position = [0, 0, 0], size = [1.6, 1.2, 1.6] }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, size[1] / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color="#5c6167" metalness={0.5} roughness={0.6} />
      </mesh>
      <mesh position={[0, size[1] + 0.15, 0]}>
        <cylinderGeometry args={[0.4, 0.4, 0.3, 12]} />
        <meshStandardMaterial color="#42474d" metalness={0.6} roughness={0.5} />
      </mesh>
    </group>
  );
}

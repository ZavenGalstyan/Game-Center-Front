/**
 * Supermarket Rush — shelf fixtures, styled as real store gondolas: dark
 * metal uprights, a pegboard back, light metal shelf boards with white
 * price strips and yellow tags, a kick plate, and a coloured category
 * header carrying the product name. The dairy run gets a fridge body, a
 * glass door and a cool light strip.
 *
 * `Shelf` is one task/deco unit (its products are drawn by
 * <ProductInstances>); `GondolaFiller` is a decorative always-stocked run
 * that closes the gaps between units — its products are a single tiled
 * canvas texture, so a whole aisle side costs a handful of meshes.
 *
 * All materials are shared module-level instances (no per-shelf shader
 * variants), and only the big panels cast shadows.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getProduct } from "../data/products.js";
import { getTextTexture } from "../engine/textTexture.js";
import { stockTexture, AISLE_COLORS } from "./storeTextures.js";

const DEPTH = 0.5;
const WIDTH = 1.04;
const HEIGHT = 1.55;
const BOARD_DROP = 0.11; // board top sits this far below a slot's row height

const MAT = {
  metal: new THREE.MeshStandardMaterial({ color: "#8d959f", roughness: 0.45, metalness: 0.45 }),
  board: new THREE.MeshStandardMaterial({ color: "#d7dbe0", roughness: 0.5, metalness: 0.25 }),
  peg: new THREE.MeshStandardMaterial({ color: "#f1efea", roughness: 0.8 }),
  pegFridge: new THREE.MeshStandardMaterial({ color: "#e4edf2", roughness: 0.5 }),
  strip: new THREE.MeshStandardMaterial({ color: "#f4f5f6", roughness: 0.6 }),
  tag: new THREE.MeshBasicMaterial({ color: "#f2c230" }),
  kick: new THREE.MeshStandardMaterial({ color: "#2f343b", roughness: 0.7 }),
  glass: new THREE.MeshPhysicalMaterial({ color: "#d4eef6", transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, depthWrite: false }),
  coolLight: new THREE.MeshBasicMaterial({ color: "#e8f7ff" }),
  fridgeBody: new THREE.MeshStandardMaterial({ color: "#eef3f6", roughness: 0.4, metalness: 0.2 }),
  highlight: new THREE.MeshBasicMaterial({ color: "#ff3b30", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
};
const headerMats = new Map();
function headerMat(aisleId) {
  if (!headerMats.has(aisleId)) {
    headerMats.set(aisleId, new THREE.MeshStandardMaterial({ color: AISLE_COLORS[aisleId] || "#5b6470", roughness: 0.55 }));
  }
  return headerMats.get(aisleId);
}
const stockMats = new Map();
function stockMat(aisleId, repeat) {
  const key = `${aisleId}|${repeat.toFixed(2)}`;
  if (!stockMats.has(key)) {
    const tex = stockTexture(aisleId).clone();
    tex.needsUpdate = true;
    tex.repeat.set(repeat, 1);
    stockMats.set(key, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  }
  return stockMats.get(key);
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const PLANE = new THREE.PlaneGeometry(1, 1);

/**
 * Frame parts are emitted as plain {material, position, scale} records and
 * drawn by <GondolaParts> as ONE InstancedMesh per material for the whole
 * store — dozens of gondolas cost ~a dozen draw calls.
 */
function frameParts(out, ox, oz, length, front, isFridge, aisleId) {
  const add = (m, p, sc, cast = false) => out.push({ m, p: [ox + p[0], p[1], oz + p[2]], s: sc, cast });
  const back = -front * (DEPTH / 2 - 0.02);
  add(isFridge ? MAT.fridgeBody : MAT.peg, [back, HEIGHT / 2, 0], [0.04, HEIGHT, length], true);
  for (const e of [-1, 1]) add(isFridge ? MAT.fridgeBody : MAT.metal, [0, (HEIGHT + 0.3) / 2, (e * length) / 2], [DEPTH, HEIGHT + 0.3, 0.04], true);
  add(MAT.kick, [front * (DEPTH / 2 - 0.02), 0.06, 0], [0.03, 0.12, length]);
  add(MAT.board, [0, 0.12, 0], [DEPTH - 0.06, 0.03, length - 0.04]);
  add(headerMat(aisleId), [back * 0.6, HEIGHT + 0.14, 0], [0.05, 0.22, length]);
  add(isFridge ? MAT.fridgeBody : MAT.board, [0, HEIGHT - 0.01, 0], [DEPTH, 0.03, length]);
  if (isFridge) add(MAT.coolLight, [front * (DEPTH / 2 - 0.06), HEIGHT - 0.02, 0], [0.04, 0.025, length - 0.06]);
}

function shelfParts(out, shelf) {
  const front = shelf.facing === "+x" ? 1 : -1;
  const ox = shelf.x - front * (DEPTH / 2);
  const isFridge = shelf.aisleId === "dairy";
  frameParts(out, ox, shelf.z, WIDTH, front, isFridge, shelf.aisleId);
  const rows = Array.from(new Set(shelf.slots.map((sl) => sl.y))).sort((a, b) => a - b);
  const edge = front * (DEPTH / 2 - 0.025);
  for (const row of rows) {
    const y = row - BOARD_DROP + 0.02;
    out.push({ m: MAT.board, p: [ox, y - 0.02, shelf.z], s: [DEPTH - 0.06, 0.03, WIDTH - 0.04] });
    out.push({ m: MAT.strip, p: [ox + edge, y - 0.035, shelf.z], s: [0.01, 0.032, WIDTH - 0.06] });
    out.push({ m: MAT.tag, p: [ox + edge + front * 0.004, y - 0.035, shelf.z - WIDTH * 0.18], s: [0.012, 0.034, 0.1] });
  }
}

function fillerParts(out, f) {
  const front = f.facing === "+x" ? 1 : -1;
  const ox = f.x - front * (DEPTH / 2);
  const oz = (f.z0 + f.z1) / 2;
  const length = f.z1 - f.z0;
  frameParts(out, ox, oz, length, front, f.fridge, f.aisleId);
  for (const y of [0.2, 0.54, 0.88, 1.22]) {
    out.push({ m: MAT.board, p: [ox + front * 0.02, y + 0.01, oz], s: [DEPTH - 0.1, 0.02, length - 0.04] });
    out.push({ m: MAT.strip, p: [ox + front * (DEPTH / 2 - 0.03), y - 0.005, oz], s: [0.01, 0.032, length - 0.06] });
  }
}

/** Every gondola frame/board/strip in the store, instanced per material. */
export function GondolaParts({ shelves, fillers }) {
  const meshes = useMemo(() => {
    const parts = [];
    for (const sh of shelves) shelfParts(parts, sh);
    for (const f of fillers) fillerParts(parts, f);
    const groups = new Map();
    for (const part of parts) {
      const key = part.m.uuid + (part.cast ? "|c" : "");
      if (!groups.has(key)) groups.set(key, { m: part.m, cast: part.cast, list: [] });
      groups.get(key).list.push(part);
    }
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const out = [];
    for (const g of groups.values()) {
      const mesh = new THREE.InstancedMesh(BOX, g.m, g.list.length);
      g.list.forEach((part, i) => {
        m4.compose(new THREE.Vector3(...part.p), q, new THREE.Vector3(...part.s));
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = g.cast;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      out.push(mesh);
    }
    return out;
  }, [shelves, fillers]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return <>{meshes.map((m) => <primitive key={m.uuid} object={m} />)}</>;
}

export default function Shelf({ shelf, isFridge, highlighted }) {
  const product = getProduct(shelf.productId);
  const front = shelf.facing === "+x" ? 1 : -1;
  const bodyCenterX = shelf.x - front * (DEPTH / 2);
  const labelTexture = useMemo(
    () => getTextTexture(product.name.toUpperCase(), { bg: "#ffffff", color: "#1f2430", font: "bold 58px Arial" }),
    [product.name]
  );
  const face = front > 0 ? Math.PI / 2 : -Math.PI / 2;
  const backStock = stockMat(shelf.aisleId, 1);

  return (
    <group position={[bodyCenterX, 0, shelf.z]}>
      {/* the other side of the back panel shows a stocked run, so aisle backs never look empty */}
      {!isFridge && (
        <mesh geometry={PLANE} material={backStock} position={[front * (DEPTH / 2 - 0.02) * -1 - front * 0.025, HEIGHT / 2 + 0.02, 0]}
          rotation={[0, -face, 0]} scale={[WIDTH, HEIGHT - 0.1, 1]} />
      )}
      {isFridge && (
        <mesh geometry={BOX} material={MAT.glass} position={[front * (DEPTH / 2 - 0.012), HEIGHT / 2 + 0.06, 0]} scale={[0.015, HEIGHT - 0.2, WIDTH - 0.06]} />
      )}
      {/* product name on the header */}
      <mesh position={[-front * 0.105, HEIGHT + 0.14, 0]} rotation={[0, face, 0]}>
        <planeGeometry args={[0.66, 0.16]} />
        <meshBasicMaterial map={labelTexture} toneMapped={false} />
      </mesh>
      {highlighted && (
        <mesh geometry={BOX} material={MAT.highlight} position={[front * (DEPTH / 2 + 0.02), HEIGHT / 2, 0]} scale={[0.01, HEIGHT + 0.1, WIDTH + 0.1]} />
      )}
    </group>
  );
}

/** Decorative, always-stocked gondola run filling the gaps along an aisle side. */
export function GondolaFiller({ filler }) {
  const length = filler.z1 - filler.z0;
  const front = filler.facing === "+x" ? 1 : -1;
  const bodyCenterX = filler.x - front * (DEPTH / 2);
  const face = front > 0 ? Math.PI / 2 : -Math.PI / 2;
  const stock = stockMat(filler.aisleId, Math.max(0.5, length / WIDTH));
  const back = -front * (DEPTH / 2 - 0.02);
  return (
    <group position={[bodyCenterX, 0, (filler.z0 + filler.z1) / 2]}>
      {/* stocked facings, set a little back from the price strips */}
      <mesh geometry={PLANE} material={stock} position={[front * 0.04, HEIGHT / 2 + 0.06, 0]} rotation={[0, face, 0]} scale={[length - 0.04, HEIGHT - 0.2, 1]} />
      {!filler.fridge && (
        <mesh geometry={PLANE} material={stock} position={[back - front * 0.025, HEIGHT / 2 + 0.02, 0]} rotation={[0, -face, 0]} scale={[length, HEIGHT - 0.1, 1]} />
      )}
      {filler.fridge && (
        <mesh geometry={BOX} material={MAT.glass} position={[front * (DEPTH / 2 - 0.012), HEIGHT / 2 + 0.06, 0]} scale={[0.015, HEIGHT - 0.2, length - 0.06]} />
      )}
    </group>
  );
}

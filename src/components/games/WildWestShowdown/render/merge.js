/**
 * Static-geometry batching for the saloon.
 *
 * The room is ~340 separate meshes (boxes, planks, Poly Haven prop parts).
 * Every one is a draw call in the main pass AND in each shadow pass. This bakes
 * the static ones into one mesh per (material, shadow flags, 6 m floor cell), so
 * culling still works per area but the call count drops several-fold. Anything
 * animated, skinned, transparent or shader-driven is left alone.
 */
import * as THREE from "three";

const CELL = 6;
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _c = new THREE.Vector3();

function floatCopy(src) {
  if (src.array instanceof Float32Array && !src.isInterleavedBufferAttribute) return src.clone();
  const out = new Float32Array(src.count * src.itemSize);
  for (let i = 0; i < src.count; i++) for (let k = 0; k < src.itemSize; k++) out[i * src.itemSize + k] = src.getComponent(i, k);
  return new THREE.BufferAttribute(out, src.itemSize);
}

/** A baked, world-space (relative to `root`) float copy of a mesh's geometry. */
function bake(mesh, rootInv) {
  const g = mesh.geometry;
  const out = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv", "uv1"]) if (g.attributes[name]) out.setAttribute(name, floatCopy(g.attributes[name]));
  if (!out.attributes.normal) out.computeVertexNormals();
  _m.multiplyMatrices(rootInv, mesh.matrixWorld);
  out.applyMatrix4(_m);
  let idx = g.index ? Array.from(g.index.array) : null;
  if (!idx) {
    idx = new Array(g.attributes.position.count);
    for (let i = 0; i < idx.length; i++) idx[i] = i;
  }
  if (_m.determinant() < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  out.setIndex(idx);
  return out;
}

function concat(geos) {
  let nv = 0, ni = 0;
  for (const g of geos) {
    nv += g.attributes.position.count;
    ni += g.index.count;
  }
  const out = new THREE.BufferGeometry();
  const names = Object.keys(geos[0].attributes);
  for (const n of names) {
    const size = geos[0].attributes[n].itemSize;
    const arr = new Float32Array(nv * size);
    let o = 0;
    for (const g of geos) {
      arr.set(g.attributes[n].array, o);
      o += g.attributes[n].array.length;
    }
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const g of geos) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i++) index[io + i] = a[i] + vo;
    io += a.length;
    vo += g.attributes.position.count;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/**
 * @param root  group whose static descendants are merged (must sit at identity or have its matrixWorld current)
 * @param skip  Set of objects whose whole subtree stays untouched (door leaves …)
 * @returns { geometries, before, after }
 */
export function mergeStatic(root, { skip = new Set(), own = (x) => x } = {}) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const groups = new Map();
  const doomed = [];
  const walk = (o) => {
    if (skip.has(o) || o.userData.noMerge) return;
    if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.visible && !Array.isArray(o.material)) {
      const m = o.material;
      const g = o.geometry;
      if (m.isMeshStandardMaterial && !m.transparent && g.attributes.position && !g.morphAttributes?.position) {
        o.getWorldPosition(_c);
        const sig = ["position", "normal", "uv", "uv1"].map((n) => (g.attributes[n] ? 1 : 0)).join("");
        const key = `${m.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${sig}|${Math.floor(_c.x / CELL)},${Math.floor(_c.z / CELL)}`;
        let e = groups.get(key);
        if (!e) groups.set(key, (e = { mat: m, cast: o.castShadow, recv: o.receiveShadow, list: [] }));
        e.list.push(o);
        doomed.push(o);
        return;
      }
    }
    for (const c of o.children) walk(c);
  };
  for (const c of root.children) walk(c);
  let after = 0;
  for (const e of groups.values()) {
    if (e.list.length < 2) continue;
    const baked = e.list.map((mesh) => bake(mesh, _inv));
    const geo = own(concat(baked));
    for (const b of baked) b.dispose();
    const mesh = new THREE.Mesh(geo, e.mat);
    mesh.castShadow = e.cast;
    mesh.receiveShadow = e.recv;
    mesh.name = "merged";
    root.add(mesh);
    for (const o of e.list) o.removeFromParent();
    after++;
  }
  return { before: doomed.length, after };
}

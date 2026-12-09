/**
 * Web Hero — ambient street pedestrians (visual only; their walking loops
 * come from engine/city.js props.pedestrians).
 *
 * Every pedestrian is the shared sculpted humanoid (humanoid.js: faces,
 * hair, hands, shoes) baked ONCE per body variant into a single GPU-skinned
 * geometry: every rig mesh is rigidly weighted to its joint, and carries a
 * material SLOT id (skin, top, sleeves, bottom, legs, shoes, hair …). Each
 * pedestrian's material only carries a palette uniform (one colour per slot)
 * and they all share ONE compiled program, so 26 differently dressed people
 * cost 26 draw calls and only a handful of geometries.
 *
 * LOD: a full-detail mesh near the camera, the lowPoly rig (≈ ⅓ the
 * triangles, mitten hands) beyond NEAR_LOD, a coarser one (no face) beyond
 * FAR_LOD; animation is skipped and shadows are dropped far away.
 *
 * Motion: the original loop-around-the-block path is untouched; on top of it
 * a walk cycle phase-locked to ground speed, smooth turns at corners and the
 * occasional pause (look around, shift weight) before walking on.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildHumanoid, shell, loft, zeroPose, blendPose, applyPose, poseIdle, poseRun } from "./humanoid.js";

// material slots (index into the palette)
const SLOT = { skin: 0, top: 1, sleeve: 2, bottom: 3, legs: 4, shoes: 5, sole: 6, hair: 7, eye: 8, iris: 9, lips: 10, outer: 11 };
const NSLOT = 12;
const ROUGH = [0.6, 0.85, 0.85, 0.8, 0.7, 0.5, 0.9, 0.8, 0.25, 0.15, 0.55, 0.65];

const SKIN = ["#f1c9a5", "#e6b590", "#d29a72", "#b97e57", "#9a6442", "#7a4a2e", "#5e3a24"];
const HAIR = ["#16100b", "#2b1d12", "#4a2e18", "#6b4424", "#a07040", "#c9a26a", "#1b1b1d", "#6a6a6e"];
const TOPS = ["#c23b3b", "#2f5fa8", "#e8e4da", "#2d6a4f", "#f0b429", "#6b4c9a", "#e07a5f", "#3a3f4a", "#8fb8de", "#d4a5a5", "#1d1d22", "#7a8b5a"];
const BOTTOMS = ["#2f3d5c", "#22262e", "#3c4a66", "#5a4a3a", "#7a7a80", "#c8b48a", "#1d1d22", "#4a3a5a"];
const OUTER = ["#3b2f28", "#1f2a3a", "#5a5f4a", "#7a3b2e", "#2a2a2e", "#a08260"];
const SHOES = ["#1c1c1c", "#e8e8e8", "#3a2a20", "#7a1f1f", "#2a3a5a"];
const IRIS = ["#3a2a1c", "#2a3a4a", "#3a4a2a"];

// body variants: one baked geometry (× 2 LODs) each
const VARIANTS = [
  { key: "mShort", female: false, hair: "short" },
  { key: "mBeard", female: false, hair: "buzz", beard: true },
  { key: "mJacket", female: false, hair: "short", jacket: true },
  { key: "fLong", female: true, hair: "long" },
  { key: "fSkirt", female: true, hair: "long", skirt: true },
  { key: "fBun", female: true, hair: "short", bun: true },
];

const NEAR_LOD = 22; // m: full detail inside, lowPoly outside
const FAR_LOD = 65; // m: coarse body beyond
const ANIM_DIST = 110; // m: beyond this the pose is frozen
const SHADOW_DIST = 45;
const VIS_DIST = 170; // m: not drawn beyond (≈ a few pixels tall, in fog)

/* ------------------------------------------------------------------ baking */
const protoCache = new Map();

function slotMats() {
  const m = {};
  for (const [k, i] of Object.entries(SLOT)) {
    m[k] = new THREE.MeshBasicMaterial();
    m[k].userData.slot = i;
  }
  return m;
}

/** build one variant's rig and bake it into a skinned, slot-tagged geometry */
function bakeVariant(v, lod) {
  const lowPoly = lod === 0 ? false : lod === 1 ? true : 0.28;
  const S = slotMats();
  const rig = buildHumanoid({
    height: v.female ? 1.66 : 1.77,
    bulk: v.female ? 0.88 : 0.98,
    shoulder: v.female ? 0.183 : 0.2,
    hip: v.female ? 0.102 : 0.095,
    face: lod < 2,
    hair: v.hair,
    beard: !!v.beard,
    fit: { top: v.jacket ? 1.06 : 1.08, legs: v.skirt ? 1.0 : 1.05 },
    staticHands: true,
    staticGrip: 0.1,
    lowPoly,
    mats: { top: S.top, arms: v.jacket ? S.outer : S.top, fore: v.jacket ? S.outer : S.sleeve, bottom: S.bottom, shoes: S.shoes, sole: S.sole, hands: S.skin, head: S.skin, hair: S.hair, eyeWhite: S.eye, iris: S.iris, lips: S.lips },
  });
  const J = rig.joints;
  const segs = lod === 0 ? 22 : lod === 1 ? 10 : 7;
  if (v.jacket) {
    shell(rig, "chest", S.outer, { k: 1.1, p: 2.6, from: 0, to: 5 });
    shell(rig, "abdomen", S.outer, { k: 1.1, p: 2.5, from: 0, to: 4 });
  }
  if (v.skirt) {
    // bare (or tights) legs under a flared knee-length skirt
    for (const side of ["L", "R"]) {
      rig.parts[`thigh${side}`].material = S.legs;
      rig.parts[`shin${side}`].material = S.legs;
      J[`knee${side}`].traverse((o) => o.isMesh && o.material === S.bottom && (o.material = S.legs));
    }
    const s = rig.size.s;
    const skirt = new THREE.Mesh(
      loft(
        [
          { y: -0.42 * s, rx: 0.215 * s, rz: 0.19 * s, oz: -0.01 * s },
          { y: -0.25 * s, rx: 0.19 * s, rz: 0.155 * s, oz: -0.008 * s },
          { y: -0.08 * s, rx: 0.165 * s, rz: 0.118 * s, oz: -0.01 * s, p: 2.2 },
          { y: 0.06 * s, rx: 0.152 * s, rz: 0.104 * s, oz: -0.004 * s, p: 2.3 },
          { y: 0.13 * s, rx: 0.146 * s, rz: 0.098 * s, oz: 0.002 * s, p: 2.3 },
        ],
        segs,
        { capBottom: false },
      ),
      S.bottom,
    );
    J.body.add(skirt);
  }
  if (v.bun) {
    const hr = rig.size.hr;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.42, lowPoly ? 8 : 14, lowPoly ? 6 : 10), S.hair);
    bun.position.set(0, hr * 1.55, -hr * 0.72);
    J.head.add(bun);
  }

  // bones: the rig root + every joint, parent links by nearest joint ancestor
  rig.root.updateMatrixWorld(true);
  const joints = [rig.root];
  const names = ["root"];
  for (const [name, j] of Object.entries(J)) {
    joints.push(j);
    names.push(name);
  }
  const index = new Map(joints.map((j, i) => [j, i]));
  const parents = joints.map((j) => {
    if (j === rig.root) return -1;
    let p = j.parent;
    while (p && !index.has(p)) p = p.parent;
    return p ? index.get(p) : 0;
  });
  const inverses = joints.map((j) => new THREE.Matrix4().copy(j.matrixWorld).invert());
  // rest transforms of each bone relative to its parent bone
  const rest = joints.map((j, i) => {
    const m = new THREE.Matrix4();
    if (parents[i] < 0) m.copy(j.matrixWorld);
    else m.copy(inverses[parents[i]]).multiply(j.matrixWorld);
    const pos = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    m.decompose(pos, q, sc);
    return { pos, q, sc };
  });

  const geos = [];
  rig.root.traverse((o) => {
    if (!o.isMesh) return;
    let b = o.parent;
    while (b && !index.has(b)) b = b.parent;
    const bi = index.get(b) || 0;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(o.matrixWorld);
    const n = g.attributes.position.count;
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    const sl = new Float32Array(n);
    const slot = o.material.userData.slot ?? SLOT.top;
    for (let i = 0; i < n; i++) {
      si[i * 4] = bi;
      sw[i * 4] = 1;
      sl[i] = slot;
    }
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    g.setAttribute("pslot", new THREE.Float32BufferAttribute(sl, 1));
    geos.push(g);
  });
  const geo = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  for (const m of Object.values(S)) m.dispose();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return { geo, names, parents, inverses, rest, size: rig.size };
}

function proto(key, lod) {
  const k = `${key}:${lod}`;
  if (!protoCache.has(k)) protoCache.set(k, bakeVariant(VARIANTS.find((v) => v.key === key), lod));
  return protoCache.get(k);
}

/* ------------------------------------------------------------------ palette material */
function crowdMaterial(colors) {
  const pal = { value: colors };
  const rough = { value: ROUGH };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPal = pal;
    sh.uniforms.uRough = rough;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float pslot;\nuniform vec3 uPal[${NSLOT}];\nuniform float uRough[${NSLOT}];\nvarying vec3 vPal;\nvarying float vRough;`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nint ps = int(pslot + 0.5);\nvPal = uPal[ps];\nvRough = uRough[ps];");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPal;\nvarying float vRough;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vPal;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= vRough;");
  };
  mat.customProgramCacheKey = () => "wh-crowd";
  return mat;
}

/* ------------------------------------------------------------------ crowd */
const _v = new THREE.Vector3();

/**
 * peds: city props.pedestrians ({ block, u, speed, tint }) — their u / path
 * math is unchanged from the original instanced capsules.
 */
export function createPedestrians(peds, { shadows, night }) {
  const group = new THREE.Group();
  const list = [];
  peds.forEach((p, i) => {
    const R = rng(Math.floor(p.tint * 1e6) + i * 7919);
    const v = VARIANTS[Math.floor(R() * VARIANTS.length)];
    const colors = new Array(NSLOT);
    const skin = pickC(SKIN, R);
    const top = pickC(TOPS, R);
    colors[SLOT.skin] = skin;
    colors[SLOT.top] = top;
    colors[SLOT.sleeve] = R() < 0.45 ? skin : top; // t-shirt or long sleeves
    colors[SLOT.bottom] = v.skirt ? pickC(TOPS, R) : pickC(BOTTOMS, R);
    colors[SLOT.legs] = R() < 0.5 ? skin : new THREE.Color("#2a2228");
    colors[SLOT.shoes] = pickC(SHOES, R);
    colors[SLOT.sole] = new THREE.Color("#e8e6e0");
    colors[SLOT.hair] = pickC(HAIR, R);
    colors[SLOT.eye] = new THREE.Color("#efe9df");
    colors[SLOT.iris] = pickC(IRIS, R);
    colors[SLOT.lips] = new THREE.Color(v.female ? "#a04a4a" : "#8a4a40");
    colors[SLOT.outer] = pickC(OUTER, R);
    // night streets are dim: lift the clothes a touch so people stay readable
    if (night) for (const c of colors) c.multiplyScalar(1.15);

    const geos = [0, 1, 2].map((l) => proto(v.key, l).geo);
    const hi = proto(v.key, 0);
    // bones (same skeleton for both LODs: lowPoly only changes segment counts)
    const bones = hi.names.map(() => new THREE.Bone());
    hi.parents.forEach((pi, bi) => {
      const r = hi.rest[bi];
      bones[bi].position.copy(r.pos);
      bones[bi].quaternion.copy(r.q);
      bones[bi].scale.copy(r.sc);
      if (pi >= 0) bones[pi].add(bones[bi]);
    });
    const mesh = new THREE.SkinnedMesh(hi.geo, crowdMaterial(colors));
    mesh.add(bones[0]);
    mesh.bind(new THREE.Skeleton(bones, hi.inverses.map((m) => m.clone())), new THREE.Matrix4());
    // skinned bounds never need recomputing: a fixed sphere around the body
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.25);
    mesh.castShadow = shadows;
    mesh.receiveShadow = false;
    const sc = (v.female ? 0.97 : 0.98) + R() * 0.07;
    mesh.scale.setScalar(sc);
    group.add(mesh);

    const J = {};
    hi.names.forEach((n, bi) => (J[n] = bones[bi]));
    const rig = { joints: J, size: hi.size, cur: zeroPose(), fingers: null };
    list.push({
      p,
      mesh,
      rig,
      geos,
      lod: 0,
      target: zeroPose(),
      female: v.female,
      ph: R() * 6.28,
      yaw: null,
      t0: R() * 100,
      // pause schedule: walk a while, then stop to look around
      walkLeft: 6 + R() * 22,
      pause: 0,
      go: 1,
      R,
    });
  });

  function update(t, dt, cam) {
    for (let i = 0; i < list.length; i++) {
      const P = list[i];
      const p = P.p;
      // pauses: speed eases to 0, idles, then eases back up
      if (P.pause > 0) {
        P.pause -= dt;
        if (P.pause <= 0) P.walkLeft = 10 + P.R() * 30;
      } else if ((P.walkLeft -= dt) <= 0) P.pause = 2 + P.R() * 4;
      const want = P.pause > 0 ? 0 : 1;
      P.go += (want - P.go) * Math.min(1, dt * (want ? 1.8 : 3));
      // same loop-around-the-block path as the original pedestrians
      const b = p.block;
      const w = b.x1 - b.x0 + 3;
      const d = b.z1 - b.z0 + 3;
      const per = 2 * (w + d);
      const sp = p.speed * P.go;
      p.u = (p.u + (sp * dt) / per) % 1;
      let s = p.u * per;
      let x;
      let z;
      let ry;
      if (s < w) (x = b.x0 - 1.5 + s), (z = b.z0 - 1.5), (ry = Math.PI / 2);
      else if ((s -= w) < d) (x = b.x1 + 1.5), (z = b.z0 - 1.5 + s), (ry = 0);
      else if ((s -= d) < w) (x = b.x1 + 1.5 - s), (z = b.z1 + 1.5), (ry = -Math.PI / 2);
      else (s -= w), (x = b.x0 - 1.5), (z = b.z1 + 1.5 - s), (ry = Math.PI);
      // smooth the 90° corner turns
      if (P.yaw === null) P.yaw = ry;
      let dy = ry - P.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      P.yaw += dy * Math.min(1, dt * 7);
      const M = P.mesh;
      M.position.set(x, 0, z);
      M.rotation.y = P.yaw;

      const dist = cam ? _v.set(x, 0, z).distanceTo(cam) : 30;
      const lod = dist < NEAR_LOD ? 0 : dist < FAR_LOD ? 1 : 2;
      if (lod !== P.lod) {
        P.lod = lod;
        M.geometry = P.geos[lod];
      }
      M.castShadow = shadows && dist < SHADOW_DIST;
      M.visible = dist < VIS_DIST;
      if (dist > ANIM_DIST && P.posed) continue;
      P.posed = true;

      // gait phase locked to ground speed (≈ 1.4 m per full stride cycle)
      P.ph += (dt * sp * Math.PI * 2) / (P.female ? 1.3 : 1.42);
      const T = P.target;
      for (const k in T) T[k] = 0;
      const tt = t + P.t0;
      if (P.go > 0.02) poseWalk(T, P.ph, P.female);
      if (P.go < 0.98) {
        const I = poseIdle(IDLE, tt, 0, 1);
        I.headRY = Math.sin(tt * 0.45) * 0.55 * Math.max(0, Math.sin(tt * 0.21));
        I.headRX = 0.04 + Math.sin(tt * 0.3) * 0.05;
        I.bodyX = Math.sin(tt * 0.5) * 0.02;
        I.bodyRZ = Math.sin(tt * 0.5) * 0.025;
        I.lShZ = 0.08;
        I.rShZ = -0.08;
        const k = 1 - P.go;
        for (const key in I) T[key] = T[key] * P.go + I[key] * k;
      }
      blendPose(P.rig, T, 12, dt);
      applyPose(P.rig);
    }
  }

  function dispose() {
    for (const P of list) {
      P.mesh.material.dispose();
      P.mesh.skeleton.dispose();
    }
    // baked prototypes stay cached for the session (shared by every district)
  }
  return { group, update, dispose };
}

const IDLE = zeroPose();

/** relaxed city walk: straighter arms, upright torso, a little hip sway */
function poseWalk(p, ph, female) {
  poseRun(p, ph, 0);
  const sw = Math.sin(ph);
  const amp = female ? 0.32 : 0.36;
  p.lHipX = sw * amp;
  p.rHipX = -sw * amp;
  p.spineRX = 0.02;
  p.chestRX = -0.03;
  p.headRX = -0.02;
  p.lShX = -sw * 0.32;
  p.rShX = sw * 0.32;
  p.lShZ = 0.08;
  p.rShZ = -0.08;
  p.lEl = -0.18 - Math.max(0, -sw) * 0.25;
  p.rEl = -0.18 - Math.max(0, sw) * 0.25;
  p.bodyRY = -sw * (female ? 0.09 : 0.05);
  p.chestRY = sw * 0.08;
  p.bodyRZ = Math.cos(ph) * (female ? 0.03 : 0.015);
  p.bodyY *= 0.8;
  return p;
}

function pickC(arr, R) {
  return new THREE.Color(arr[Math.floor(R() * arr.length)]);
}
function rng(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

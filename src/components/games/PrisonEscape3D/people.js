/**
 * Prison Escape 3D — inmates and guards.
 *
 * Real rigged, skinned human meshes: the CC0 Quaternius "Ultimate Modular
 * Men" pack that already ships with the Game Center (/models/school-life,
 * see LICENSE-Quaternius-CC0.txt there; the MMA referee uses the same files,
 * so the browser fetches them once). Guards wear the suit model recoloured
 * as a navy police uniform (light-blue shirt, dark tie, peaked cap, badge);
 * inmates wear the casual model recoloured as an orange jumpsuit; the cook
 * gets whites. Walk / Run / Idle come from the pack's animation clips; the
 * pack has no sitting clip, so sitting is the Idle clip with the legs and
 * arms re-aimed (thighs forward, shins down, forearms on the knees), and the
 * guards' flashlight arm is aimed the same way.
 *
 * Clones share geometry (SkeletonUtils.clone), and materials are shared per
 * outfit/skin tone, so twelve people cost a handful of materials and no
 * textures. Each person is ~4 skinned draw calls.
 *
 * API used by world.js (unchanged): createPerson(kit, o) → Group with
 * userData.rig.torch, and animatePerson(root, {speed, pose, t, torch, ...}).
 * The models stream in; a person is an empty group until they arrive.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skClone } from "three/examples/jsm/utils/SkeletonUtils.js";

const DIR = `${import.meta.env?.BASE_URL || "/"}models/school-life/`;
let assets = null;
let loading = null;
const waiting = new Set();

/** Starts (once) loading the models; resolves when they're ready. */
export function loadPeople() {
  if (!loading) {
    const L = new GLTFLoader();
    loading = Promise.all(["M_Suit.glb", "M_Casual_2.glb", "M_anims.glb"].map((f) => L.loadAsync(DIR + f)))
      .then(([suit, casual, anims]) => {
        const clips = {};
        for (const n of ["Idle", "Walk", "Run"]) clips[n] = anims.animations.find((a) => a.name === n);
        assets = { suit, casual, clips };
        for (const root of waiting) dress(root);
        waiting.clear();
        return assets;
      })
      .catch((e) => {
        loading = null;
        console.warn("[Prison Escape 3D] character models failed to load", e);
        throw e;
      });
  }
  return loading;
}

/* ------------------------------------------------------------ materials */
const mats = new Map();
function mat(key, color, rough = 0.8, extra = {}) {
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
    mats.set(key, m);
  }
  return m;
}
const hex = (c) => "#" + new THREE.Color(c).getHexString();

/** material name in the pack → colour, per outfit */
function outfitColour(outfit, name, o) {
  const skin = o.skin ?? 0xc8987a;
  const hair = o.hair ?? 0x2a2018;
  if (name === "Skin") return skin;
  if (name === "Skin_Darker") return new THREE.Color(skin).multiplyScalar(0.82).getHex();
  if (name === "Hair") return hair;
  if (name === "Eyebrows") return new THREE.Color(hair).multiplyScalar(0.75).getHex();
  if (name === "Eye") return 0x1a120c;
  if (outfit === "police") {
    if (name === "Suit") return o.shirt ?? 0x1d2a44; // navy tunic + trousers
    if (name === "White") return 0x9fb6d2; // light-blue shirt
    if (name === "Tie") return 0x0b0f18;
    if (name === "Black") return 0x0c0c0e; // polished boots
  }
  if (outfit === "inmate") {
    const orange = o.shirt ?? 0xe0782a;
    if (name === "LightBrown") return orange; // jumpsuit top
    if (name === "LightBlue") return new THREE.Color(orange).multiplyScalar(0.9).getHex(); // jumpsuit legs
    if (name === "Red_Dark") return 0xd9d9d4; // canvas slip-ons
    if (name === "White") return 0x8a8a86;
  }
  if (outfit === "cook") {
    if (name === "LightBrown") return 0xe9ebec; // whites
    if (name === "LightBlue") return o.pants ?? 0x2b2f36;
    if (name === "Red_Dark") return 0x222226;
    if (name === "White") return 0x111113;
  }
  return null;
}

/* ------------------------------------------------- police cap + badge */
const G = {
  band: new THREE.CylinderGeometry(0.112, 0.112, 0.07, 16),
  crown: new THREE.CylinderGeometry(0.135, 0.114, 0.05, 16),
  visor: new THREE.CylinderGeometry(0.11, 0.11, 0.012, 16, 1, false, -Math.PI / 2, Math.PI),
  badge: new THREE.BoxGeometry(0.035, 0.042, 0.008),
  torchBody: new THREE.CylinderGeometry(0.02, 0.024, 0.2, 10),
  torchLens: new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12),
};
function policeCap(capColour) {
  const cap = new THREE.Group();
  const cm = mat("cap" + capColour, capColour, 0.6);
  const band = new THREE.Mesh(G.band, cm);
  band.position.y = 0.035;
  const crown = new THREE.Mesh(G.crown, cm);
  crown.position.y = 0.095;
  const visor = new THREE.Mesh(G.visor, mat("visor", 0x0a0a0a, 0.3));
  visor.position.set(0, 0.006, 0.03);
  visor.rotation.x = 0.22;
  const badge = new THREE.Mesh(G.badge, mat("gold", 0xd8b54a, 0.35, { metalness: 0.7 }));
  badge.position.set(0, 0.05, 0.113);
  cap.add(band, crown, visor, badge);
  for (const m of cap.children) m.castShadow = true;
  return cap;
}

/* --------------------------------------------------------------- build */
export function createPerson(kit, o) {
  const root = new THREE.Group();
  const outfit = o.guard ? (o.cap ? "police" : "cook") : "inmate";
  // the flashlight exists from the start (world.js hangs its beam on it)
  let torch = null;
  if (o.guard) {
    torch = new THREE.Group();
    const body = new THREE.Mesh(G.torchBody, mat("torch", 0x151515, 0.45));
    body.rotation.x = Math.PI / 2;
    const lens = new THREE.Mesh(G.torchLens, kit.mat(0xfff2c8, { basic: true }));
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.1;
    torch.add(body, lens);
    torch.position.set(-0.2, 1.0, 0.25);
    torch.userData.lens = lens;
    root.add(torch);
  }
  root.userData.rig = { torch, outfit, o, char: null, lastT: null };
  if (assets) dress(root);
  else {
    waiting.add(root);
    loadPeople().catch(() => {});
  }
  return root;
}

const WORLD_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0.1), 1.35);

function dress(root) {
  const R = root.userData.rig;
  if (R.char) return;
  const o = R.o;
  const src = R.outfit === "police" ? assets.suit : assets.casual;
  const model = skClone(src.scene);
  model.updateMatrixWorld(true);
  const skinKey = hex(o.skin ?? 0) + hex(o.hair ?? 0) + hex(o.shirt ?? 0);
  model.traverse((m) => {
    if (!m.isMesh) return;
    const c = outfitColour(R.outfit, m.material.name, o);
    if (c != null) m.material = mat(`${R.outfit}|${m.material.name}|${skinKey}`, c, m.material.name === "Eye" ? 0.3 : 0.82);
    m.castShadow = true;
    m.receiveShadow = false;
    // skinned bounds never change shape much: a fixed sphere keeps culling cheap and correct
    m.boundingSphere = WORLD_SPHERE.clone().applyMatrix4(new THREE.Matrix4().copy(m.matrixWorld).invert());
  });
  const bones = {};
  model.traverse((b) => b.isBone && (bones[b.name] = b));
  if (R.outfit === "police") {
    const cap = policeCap(o.cap ?? 0x141c2c);
    cap.position.set(0, 0.175, 0.005);
    cap.rotation.x = -0.05;
    bones.Head.add(cap);
    // chest badge
    const badge = new THREE.Mesh(G.badge, mat("gold", 0xd8b54a, 0.35, { metalness: 0.7 }));
    badge.position.set(-0.075, 0.08, 0.125);
    bones.Chest.add(badge);
  }
  root.add(model);
  // rest measurements (straight standing pose) for the sitting pose
  const wp = (n) => bones[n].getWorldPosition(new THREE.Vector3());
  const thigh = wp("UpperLegL").distanceTo(wp("LowerLegL"));
  // The pack's rig is an IK rig: FootL/FootR hang off Root (IK targets) and
  // the clips only rotate them. Remember where each foot sits in its shin's
  // space so the feet can be put back on the ankles every frame.
  const ankle = {};
  for (const s of ["L", "R"]) ankle[s] = wp("Foot" + s).applyMatrix4(new THREE.Matrix4().copy(bones["LowerLeg" + s].matrixWorld).invert());
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const [n, clip] of Object.entries(assets.clips)) {
    if (!clip) continue;
    act[n] = mixer.clipAction(clip);
    act[n].play();
    act[n].setEffectiveWeight(n === "Idle" ? 1 : 0);
  }
  // desync idle breathing between people
  mixer.setTime((root.id * 0.37) % 1.6);
  if (R.torch) bones.WristR.add(R.torch), R.torch.position.set(0, 0.08, 0.03);
  R.char = { model, mixer, act, bones, thigh, ankle };
}

/* ------------------------------------------------------------- animate */
const WALK_SPEED = 1.26; // m/s the planted foot travels in the Walk clip at timeScale 1 (measured)
const RUN_SPEED = 3.0; // same, Run clip (measured)
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _root = new THREE.Quaternion();
const _qp = new THREE.Quaternion();
const _d = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _a = new THREE.Vector3();
/** Re-aim a bone so its +Y (along the limb) points along `dir` (world), keeping its twist. */
function aim(bone, dir) {
  bone.getWorldQuaternion(_q);
  _v.copy(UP).applyQuaternion(_q);
  _d.setFromUnitVectors(_v, dir);
  _q.premultiply(_d);
  bone.parent.getWorldQuaternion(_qp);
  bone.quaternion.copy(_qp.invert().multiply(_q));
  bone.updateMatrixWorld(true);
}

/** Drives a person: speed (m/s), pose 'stand'|'sit', t (s), torch (flashlight raised). */
export function animatePerson(root, { speed = 0, pose = "stand", t = 0, torch = false, alert = 0, crouch = false }) {
  const R = root.userData.rig;
  const C = R.char;
  if (!C) return;
  const dt = R.lastT == null ? 0 : Math.min(0.1, Math.max(0, t - R.lastT));
  R.lastT = t;
  const sit = pose === "sit";
  const mv = sit ? 0 : speed;
  const walk = Math.min(1, mv / 0.9);
  const run = Math.max(0, Math.min(1, (mv - 2.2) / 1.2));
  const { Idle, Walk, Run } = C.act;
  Idle.setEffectiveWeight(1 - walk);
  Walk.setEffectiveWeight(walk * (1 - run));
  if (Run) Run.setEffectiveWeight(walk * run);
  Walk.setEffectiveTimeScale(Math.max(0.55, Math.min(1.6, mv / WALK_SPEED)));
  if (Run) Run.setEffectiveTimeScale(Math.max(0.7, Math.min(1.5, mv / RUN_SPEED)));
  C.mixer.update(dt);
  C.model.position.y = crouch ? -0.2 : 0;
  if (sit || torch) pose3(root, R, C, sit, torch, alert);
  // feet onto the ankles (see dress)
  C.model.updateMatrixWorld(true);
  for (const s of ["L", "R"]) {
    const foot = C.bones["Foot" + s];
    _v.copy(C.ankle[s]).applyMatrix4(C.bones["LowerLeg" + s].matrixWorld);
    foot.position.copy(foot.parent.worldToLocal(_v));
  }
}

function pose3(root, R, C, sit, torch, alert) {
  root.updateMatrixWorld(true);
  const B = C.bones;
  root.getWorldQuaternion(_root);
  _f.set(0, 0, 1).applyQuaternion(_root); // facing
  _r.set(-1, 0, 0).applyQuaternion(_root); // the person's right
  const down = _a.set(0, -1, 0);
  if (sit) {
    C.model.position.y = -C.thigh + 0.02;
    for (const [s, side] of [["L", -1], ["R", 1]]) {
      aim(B["UpperLeg" + s], _v.copy(_f).addScaledVector(_r, side * 0.12).normalize().clone());
      aim(B["LowerLeg" + s], new THREE.Vector3().copy(down).addScaledVector(_f, 0.08).normalize());
      // forearms rest on the thighs
      aim(B["UpperArm" + s], new THREE.Vector3().copy(down).addScaledVector(_f, 0.45).addScaledVector(_r, side * 0.12).normalize());
      aim(B["LowerArm" + s], new THREE.Vector3().copy(_f).addScaledVector(down, 0.35).normalize());
    }
  }
  if (torch && R.torch) {
    // flashlight held forward at chest height, beam level with the floor ahead
    const lift = 0.15 * alert;
    aim(B.UpperArmR, new THREE.Vector3().copy(_f).multiplyScalar(0.8).addScaledVector(down, 0.6 - lift).addScaledVector(_r, 0.08).normalize());
    aim(B.LowerArmR, new THREE.Vector3().copy(_f).addScaledVector(down, 0.12).addScaledVector(_r, -0.1).normalize());
    // torch points where the guard faces, slightly down
    _qp.copy(_root).multiply(_d.setFromAxisAngle(_v.set(1, 0, 0), 0.12));
    B.WristR.getWorldQuaternion(_q);
    R.torch.quaternion.copy(_q.invert().multiply(_qp));
  }
}

/**
 * Supermarket Rush — one customer: a low-poly but naturally proportioned
 * person (~7.5 heads tall: pelvis, tapered torso, neck, head with hair and
 * nose, jointed arms with hands, jointed legs with shoes) whose looks
 * — skin tone, hair colour/style, top, trousers, height, build — are picked
 * deterministically from the customer id, and whose clothing tint follows
 * the customer type. A shopping basket on one arm fills up as items are
 * taken.
 *
 * `data` is the mutable AI state from engine/customerAI.js; position and
 * animation are applied every frame without React re-renders. The walk is
 * stride-matched (phase advances with distance actually travelled, so feet
 * don't slide), the body turns smoothly, and the customer faces the shelf
 * while picking an item (reaching for it) and faces the till while queuing.
 *
 * Every geometry is shared module-wide and materials are cached per colour,
 * so a store full of customers costs ~18 small draw calls each and only
 * the torso/legs cast shadows.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getTextTexture } from "../engine/textTexture.js";
import { lerpAngle } from "../engine/cartPhysics.js";

const HELP_ICON_KEY = "?";

const G = {
  torso: new THREE.CylinderGeometry(0.17, 0.14, 0.5, 12),
  pelvis: new THREE.CylinderGeometry(0.145, 0.13, 0.16, 12),
  neck: new THREE.CylinderGeometry(0.045, 0.05, 0.09, 8),
  head: new THREE.SphereGeometry(0.105, 16, 12),
  hairCap: new THREE.SphereGeometry(0.112, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
  hairLong: new THREE.BoxGeometry(0.2, 0.24, 0.07),
  bun: new THREE.SphereGeometry(0.05, 10, 8),
  nose: new THREE.ConeGeometry(0.018, 0.04, 6),
  eye: new THREE.SphereGeometry(0.011, 6, 5),
  upperArm: new THREE.CapsuleGeometry(0.046, 0.2, 4, 8),
  foreArm: new THREE.CapsuleGeometry(0.04, 0.19, 4, 8),
  hand: new THREE.SphereGeometry(0.042, 8, 6),
  thigh: new THREE.CapsuleGeometry(0.068, 0.3, 4, 8),
  shin: new THREE.CapsuleGeometry(0.054, 0.31, 4, 8),
  shoe: new THREE.BoxGeometry(0.095, 0.07, 0.22),
  basket: new THREE.BoxGeometry(0.3, 0.16, 0.2),
  basketFill: new THREE.BoxGeometry(0.26, 0.08, 0.16),
  handle: new THREE.TorusGeometry(0.1, 0.008, 4, 12, Math.PI),
};

const matCache = new Map();
function mat(color, rough = 0.75) {
  const key = `${color}|${rough}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough }));
  return matCache.get(key);
}
const EYE = new THREE.MeshBasicMaterial({ color: "#1d1712" });

const SKIN = ["#f3cfb0", "#e8b892", "#d49a6a", "#b77b4e", "#8d5a3b", "#5f3d27"];
const HAIR = ["#2a1d14", "#4a3020", "#6b4a2e", "#a0703c", "#d9b46a", "#1a1a1a", "#7a2e1c"];
const GREY_HAIR = ["#c9c6c0", "#a8a5a0", "#e2dfd8"];
const PANTS = ["#2f3b52", "#3d3d44", "#4b5a6e", "#6b5b45", "#2d4a3a", "#1f2430", "#7c6f5b"];
const SHOES = ["#1f1f22", "#f2f2f0", "#5b3a26", "#2f3b52", "#8a2b2b"];
const TOPS = {
  young: ["#3b82c4", "#e0523c", "#f2c230", "#27a59a", "#9b59b6"],
  parent: ["#c4703b", "#7fa35a", "#d8a7b1", "#4a78a8", "#e7d9c4"],
  elderly: ["#8a7bab", "#7d8b6a", "#b59a7c", "#9aa7b4", "#6e5b7d"],
  office: ["#3c3c46", "#e9edf2", "#5b6c84", "#2f3b52", "#c9ced6"],
  student: ["#4f9d5b", "#e67e22", "#34495e", "#c0392b", "#f1c40f"],
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function lookFor(data) {
  let h = hash(String(data.id));
  const pick = (arr) => { const v = arr[h % arr.length]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; return v; };
  const elderly = data.kind === "elderly";
  const tops = TOPS[data.kind] || TOPS.young;
  return {
    skin: pick(SKIN),
    hair: elderly ? pick(GREY_HAIR) : pick(HAIR),
    hairStyle: pick(elderly ? ["short", "short", "bald", "bun"] : ["short", "long", "short", "bun", "long", "bald"]),
    top: pick(tops),
    pants: pick(PANTS),
    shoes: pick(SHOES),
    height: elderly ? 0.93 + (h % 5) * 0.01 : 0.95 + (h % 11) * 0.01,
    build: 0.94 + ((h >>> 4) % 9) * 0.015,
    stoop: elderly ? 0.12 : 0,
    basketLeft: (h >>> 7) % 2 === 0,
  };
}

const WALKING = new Set(["toAisle", "entering", "toExit", "queue"]);
const STRIDE = 1.15; // metres per full gait cycle

export default function Customer({ data }) {
  const look = useMemo(() => lookFor(data), [data]);
  const helpTexture = useMemo(
    () => getTextTexture(HELP_ICON_KEY, { bg: "#ff3b30", color: "#ffffff", font: "bold 88px Arial", width: 128, height: 128 }),
    []
  );
  const root = useRef();
  const body = useRef();
  const upper = useRef();
  const head = useRef();
  const legL = useRef(), legR = useRef(), kneeL = useRef(), kneeR = useRef();
  const armL = useRef(), armR = useRef(), elbowL = useRef(), elbowR = useRef();
  const fill = useRef();
  const helpRef = useRef();
  const anim = useRef({ px: data.x, pz: data.z, yaw: data.yaw || 0, phase: Math.random() * 6, amp: 0, reach: 0, t: Math.random() * 10 });

  useFrame((state, rawDt) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.1);
    const a = anim.current;
    const dist = Math.hypot(data.x - a.px, data.z - a.pz);
    const speed = dist / Math.max(dt, 1e-4);
    a.px = data.x;
    a.pz = data.z;
    a.t += dt;

    const moving = WALKING.has(data.state) && speed > 0.05;
    const wantYaw = data.faceYaw != null && !moving ? data.faceYaw : data.yaw;
    a.yaw = lerpAngle(a.yaw, wantYaw, 1 - Math.exp(-dt * 9));
    g.position.set(data.x, 0, data.z);
    g.rotation.y = a.yaw;

    // gait: amplitude eases in/out, phase follows distance travelled
    a.amp += ((moving ? Math.min(1, speed / 1.1) : 0) - a.amp) * Math.min(1, dt * 8);
    a.phase += (dist / STRIDE) * Math.PI * 2;
    const s = Math.sin(a.phase);
    const amp = a.amp;
    const hip = 0.42 * amp;
    if (legL.current) legL.current.rotation.x = s * hip;
    if (legR.current) legR.current.rotation.x = -s * hip;
    // knees flex on the back-swing / passing phase
    if (kneeL.current) kneeL.current.rotation.x = -(Math.max(0, -Math.cos(a.phase)) * 0.75 * amp + 0.04);
    if (kneeR.current) kneeR.current.rotation.x = -(Math.max(0, Math.cos(a.phase)) * 0.75 * amp + 0.04);

    // reaching for a product while shopping
    const reachTarget = data.state === "shopping" ? 1 : 0;
    a.reach += (reachTarget - a.reach) * Math.min(1, dt * 4);
    const reach = a.reach * (0.75 + 0.25 * Math.sin(a.t * 2.2));
    const basketArm = look.basketLeft ? armL : armR;
    const freeArm = look.basketLeft ? armR : armL;
    const freeElbow = look.basketLeft ? elbowR : elbowL;
    const basketElbow = look.basketLeft ? elbowL : elbowR;
    const armSwing = 0.38 * amp;
    if (freeArm.current) {
      const swing = (look.basketLeft ? s : -s) * armSwing;
      freeArm.current.rotation.x = swing * (1 - a.reach) + reach * 1.45;
      freeArm.current.rotation.z = (look.basketLeft ? -1 : 1) * 0.06;
    }
    if (freeElbow.current) freeElbow.current.rotation.x = 0.18 + 0.25 * amp * (1 - a.reach) - reach * 0.1;
    // basket arm: elbow bent, forearm forward, little sway
    if (basketArm.current) {
      basketArm.current.rotation.x = 0.1 + (look.basketLeft ? -s : s) * 0.06 * amp;
      basketArm.current.rotation.z = (look.basketLeft ? 1 : -1) * 0.12;
    }
    if (basketElbow.current) basketElbow.current.rotation.x = 1.25;

    // body bob + breathing; elderly stoop
    if (body.current) body.current.position.y = Math.abs(Math.cos(a.phase)) * 0.025 * amp + Math.sin(a.t * 1.6) * 0.003;
    if (upper.current) upper.current.rotation.x = -look.stoop - 0.04 * amp - a.reach * 0.05;
    if (head.current) {
      head.current.rotation.x = look.stoop * 0.8 + (data.state === "shopping" ? -0.12 : 0);
      head.current.rotation.y = data.state === "queueWait" ? Math.sin(a.t * 0.5) * 0.35 : Math.sin(a.t * 0.7) * 0.06;
    }
    if (fill.current) {
      const n = data.shoppingList ? data.shoppingList.filter((x) => x.taken).length : 0;
      fill.current.visible = n > 0;
      fill.current.scale.y = Math.min(1.6, 0.6 + n * 0.35);
    }
    if (helpRef.current) {
      helpRef.current.visible = data.wantsHelp && !data.helpAnswered;
      helpRef.current.position.y = 1.95 + Math.sin(state.clock.elapsedTime * 3) * 0.05;
    }
  });

  const skin = mat(look.skin, 0.65);
  const hairM = mat(look.hair, 0.85);
  const top = mat(look.top, 0.8);
  const pants = mat(look.pants, 0.85);
  const shoes = mat(look.shoes, 0.6);
  const basketM = mat("#d23a2f", 0.5);
  const fillM = mat("#e2b23c", 0.6);
  const b = look.build;
  const side = look.basketLeft ? -1 : 1;

  return (
    <group ref={root}>
      <group scale={[look.height * b, look.height, look.height * b]}>
        <group ref={body}>
          {/* legs: hip pivot → knee pivot → shoe (forward is -z) */}
          {[-1, 1].map((sx) => (
            <group key={sx} ref={sx < 0 ? legL : legR} position={[sx * 0.088, 0.9, 0]}>
              <mesh geometry={G.thigh} material={pants} position={[0, -0.2, 0]} castShadow />
              <group ref={sx < 0 ? kneeL : kneeR} position={[0, -0.41, 0]}>
                <mesh geometry={G.shin} material={pants} position={[0, -0.21, 0]} castShadow />
                <mesh geometry={G.shoe} material={shoes} position={[0, -0.445, -0.04]} />
              </group>
            </group>
          ))}
          <mesh geometry={G.pelvis} material={pants} position={[0, 0.93, 0]} scale={[1, 1, 0.72]} castShadow />
          {/* upper body pivots at the waist */}
          <group ref={upper} position={[0, 0.98, 0]}>
            <mesh geometry={G.torso} material={top} position={[0, 0.25, 0]} scale={[1, 1, 0.62]} castShadow />
            <mesh geometry={G.neck} material={skin} position={[0, 0.53, 0]} />
            <group ref={head} position={[0, 0.6, 0]}>
              <mesh geometry={G.head} material={skin} position={[0, 0.06, 0]} scale={[0.92, 1.08, 0.98]} castShadow />
              <mesh geometry={G.nose} material={skin} position={[0, 0.05, -0.105]} rotation={[-Math.PI / 2, 0, 0]} />
              <mesh geometry={G.eye} material={EYE} position={[-0.036, 0.085, -0.093]} />
              <mesh geometry={G.eye} material={EYE} position={[0.036, 0.085, -0.093]} />
              {look.hairStyle !== "bald" && (
                <mesh geometry={G.hairCap} material={hairM} position={[0, 0.075, 0.008]} scale={[0.96, 1.05, 1.02]} rotation={[0.25, 0, 0]} />
              )}
              {look.hairStyle === "long" && <mesh geometry={G.hairLong} material={hairM} position={[0, -0.01, 0.07]} />}
              {look.hairStyle === "bun" && <mesh geometry={G.bun} material={hairM} position={[0, 0.15, 0.08]} />}
            </group>
            {/* arms: shoulder pivot → elbow pivot → hand */}
            {[-1, 1].map((sx) => (
              <group key={sx} ref={sx < 0 ? armL : armR} position={[sx * 0.205, 0.47, 0]}>
                <mesh geometry={G.upperArm} material={top} position={[0, -0.14, 0]} />
                <group ref={sx < 0 ? elbowL : elbowR} position={[0, -0.28, 0]}>
                  <mesh geometry={G.foreArm} material={skin} position={[0, -0.13, 0]} />
                  <mesh geometry={G.hand} material={skin} position={[0, -0.27, 0]} scale={[0.8, 1.15, 0.6]} />
                  {sx === side && (
                    <group position={[0, -0.3, 0]} rotation={[-1.35, 0, 0]}>
                      <mesh geometry={G.handle} material={basketM} position={[0, -0.0, 0]} rotation={[0, Math.PI / 2, Math.PI]} />
                      <mesh geometry={G.basket} material={basketM} position={[0, -0.13, 0]} rotation={[0, Math.PI / 2, 0]} />
                      <mesh ref={fill} geometry={G.basketFill} material={fillM} position={[0, -0.06, 0]} rotation={[0, Math.PI / 2, 0]} visible={false} />
                    </group>
                  )}
                </group>
              </group>
            ))}
          </group>
        </group>
      </group>
      <sprite ref={helpRef} scale={[0.3, 0.3, 0.3]} visible={false}>
        <spriteMaterial map={helpTexture} toneMapped={false} />
      </sprite>
    </group>
  );
}

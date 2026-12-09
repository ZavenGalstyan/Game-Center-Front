/**
 * Supermarket Rush — the shopping cart and the stocking trolley.
 *
 * Convention (same as the player/customers): the model's FORWARD is local
 * -z and its handle is at local +z, so `rotation.y = yaw` points the cart
 * where its pusher faces. The wire basket is a tapered frame with a cached
 * transparent wire-grid texture (alphaTest — no sorting cost); wheels roll
 * with the distance actually travelled and the front casters swivel toward
 * the direction of motion.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { wireTexture } from "./storeTextures.js";
import Box from "./Box.jsx";

const WHEEL_R = 0.055;

const M = {
  chrome: new THREE.MeshStandardMaterial({ color: "#c3cad1", metalness: 0.75, roughness: 0.3 }),
  frame: new THREE.MeshStandardMaterial({ color: "#9aa4ad", metalness: 0.6, roughness: 0.38 }),
  grip: new THREE.MeshStandardMaterial({ color: "#d23a2f", roughness: 0.5 }),
  wheel: new THREE.MeshStandardMaterial({ color: "#23262b", roughness: 0.75 }),
  hub: new THREE.MeshStandardMaterial({ color: "#7d8690", metalness: 0.5, roughness: 0.4 }),
  deck: new THREE.MeshStandardMaterial({ color: "#5d6670", metalness: 0.4, roughness: 0.5 }),
};
let wireMat = null;
function getWireMat() {
  if (!wireMat) {
    wireMat = new THREE.MeshStandardMaterial({
      map: wireTexture(), color: "#ffffff", metalness: 0.5, roughness: 0.4,
      transparent: false, alphaTest: 0.5, side: THREE.DoubleSide,
    });
  }
  return wireMat;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROD = new THREE.CylinderGeometry(1, 1, 1, 8);
const WHEEL = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.035, 14);
const PLANE = new THREE.PlaneGeometry(1, 1);

function Bar({ from, to, r = 0.012, m = M.frame }) {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return { pos: a.add(b).multiplyScalar(0.5), quat: q, len: d.length() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.join(), to.join()]);
  return <mesh geometry={ROD} material={m} position={pos} quaternion={quat} scale={[r, len, r]} />;
}

/** A caster: fork + wheel. `wheelRef` rotates (roll); `forkRef` (front only) swivels. */
function Caster({ x, z, wheelRefs, forkRefs }) {
  return (
    <group position={[x, 0, z]} ref={(g) => forkRefs && g && forkRefs.push(g)}>
      <mesh geometry={BOX} material={M.hub} position={[0, WHEEL_R + 0.035, 0]} scale={[0.05, 0.05, 0.05]} />
      <group position={[0, WHEEL_R, 0.012]} ref={(g) => g && wheelRefs.push(g)}>
        <mesh geometry={WHEEL} material={M.wheel} rotation={[0, 0, Math.PI / 2]} castShadow />
      </group>
    </group>
  );
}

/** Self-positioning wrapper — `data` is the mutable cart state the scene updates each frame. */
export function CartEntity({ data, variant = "cart", load }) {
  const ref = useRef();
  const wheels = useRef([]);
  const forks = useRef([]);
  const last = useRef({ x: data.x, z: data.z, swivel: 0 });
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    g.position.set(data.x, 0, data.z);
    g.rotation.y = data.yaw || 0;
    const l = last.current;
    const dx = data.x - l.x, dz = data.z - l.z;
    const moved = Math.hypot(dx, dz);
    if (moved > 1e-4 && moved < 1) {
      // signed roll: forward (-z local) is positive
      const fx = -Math.sin(g.rotation.y), fz = -Math.cos(g.rotation.y);
      const along = dx * fx + dz * fz;
      for (const w of wheels.current) w.rotation.x -= along / WHEEL_R;
      // front casters trail toward the sideways component of motion
      const side = dx * Math.cos(g.rotation.y) - dz * Math.sin(g.rotation.y);
      const target = Math.max(-0.9, Math.min(0.9, Math.atan2(side, Math.abs(along) + 1e-3)));
      l.swivel += (target - l.swivel) * Math.min(1, dt * 10);
      for (const f of forks.current) f.rotation.y = -l.swivel;
    }
    l.x = data.x;
    l.z = data.z;
  });
  wheels.current = [];
  forks.current = [];
  if (data.returned && !data.parked) return null;
  return (
    <group ref={ref}>
      {variant === "trolley"
        ? <TrolleyModel wheelRefs={wheels.current} forkRefs={forks.current} load={load} />
        : <CartModel wheelRefs={wheels.current} forkRefs={forks.current} />}
    </group>
  );
}

function CartModel({ wheelRefs = [], forkRefs }) {
  const wire = getWireMat();
  // basket corners: rear (handle side, +z) is taller/wider than the nose
  const rearZ = 0.36, frontZ = -0.44;
  const topY = 0.98, botY = 0.58, noseBotY = 0.64;
  const wR = 0.27, wF = 0.22;
  return (
    <group>
      {/* wire basket panels */}
      <mesh geometry={PLANE} material={wire} position={[0, (botY + noseBotY) / 2, (rearZ + frontZ) / 2]} rotation={[-Math.PI / 2 + 0.075, 0, 0]} scale={[wR * 2 - 0.04, rearZ - frontZ, 1]} />
      {[-1, 1].map((sx) => (
        <mesh key={sx} geometry={PLANE} material={wire}
          position={[sx * (wR + wF) / 2, (topY + botY) / 2, (rearZ + frontZ) / 2]}
          rotation={[0, (sx * Math.PI) / 2 - sx * 0.06, 0]} scale={[rearZ - frontZ, topY - botY, 1]} />
      ))}
      <mesh geometry={PLANE} material={wire} position={[0, (topY + noseBotY) / 2, frontZ]} scale={[wF * 2, topY - noseBotY, 1]} />
      <mesh geometry={PLANE} material={wire} position={[0, (topY + botY) / 2 + 0.02, rearZ]} rotation={[0.12, 0, 0]} scale={[wR * 2, topY - botY, 1]} />
      {/* top rim */}
      <Bar from={[-wR, topY, rearZ]} to={[-wF, topY, frontZ]} r={0.011} m={M.chrome} />
      <Bar from={[wR, topY, rearZ]} to={[wF, topY, frontZ]} r={0.011} m={M.chrome} />
      <Bar from={[-wF, topY, frontZ]} to={[wF, topY, frontZ]} r={0.011} m={M.chrome} />
      <Bar from={[-wR, topY, rearZ]} to={[wR, topY, rearZ]} r={0.011} m={M.chrome} />
      {/* handle with red grip */}
      <Bar from={[-wR, topY, rearZ]} to={[-wR + 0.01, 1.02, rearZ + 0.13]} r={0.012} m={M.chrome} />
      <Bar from={[wR, topY, rearZ]} to={[wR - 0.01, 1.02, rearZ + 0.13]} r={0.012} m={M.chrome} />
      <mesh geometry={ROD} material={M.grip} position={[0, 1.02, rearZ + 0.13]} rotation={[0, 0, Math.PI / 2]} scale={[0.02, wR * 2 - 0.02, 0.02]} castShadow />
      {/* chassis: two side rails, rear legs and a lower tray */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Bar from={[sx * 0.2, 0.13, 0.34]} to={[sx * 0.17, 0.13, -0.42]} r={0.013} />
          <Bar from={[sx * 0.2, 0.13, 0.34]} to={[sx * (wR - 0.02), botY, rearZ - 0.02]} r={0.013} />
          <Bar from={[sx * 0.17, 0.13, -0.42]} to={[sx * wF * 0.9, noseBotY, frontZ + 0.04]} r={0.011} />
        </group>
      ))}
      <mesh geometry={PLANE} material={wire} position={[0, 0.16, -0.04]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.36, 0.66, 1]} />
      <Caster x={-0.19} z={0.33} wheelRefs={wheelRefs} />
      <Caster x={0.19} z={0.33} wheelRefs={wheelRefs} />
      <Caster x={-0.16} z={-0.4} wheelRefs={wheelRefs} forkRefs={forkRefs} />
      <Caster x={0.16} z={-0.4} wheelRefs={wheelRefs} forkRefs={forkRefs} />
    </group>
  );
}

function TrolleyModel({ wheelRefs = [], forkRefs, load = [] }) {
  return (
    <group>
      {/* loaded warehouse boxes, two per layer */}
      {load.map((slot, i) => (
        <group key={i} position={[0, 0.385 + Math.floor(i / 2) * 0.32, i % 2 ? 0.14 : -0.25]}>
          <Box productId={slot.productId} size={0.38} />
        </group>
      ))}
      <mesh geometry={BOX} material={M.deck} position={[0, 0.2, -0.05]} scale={[0.6, 0.05, 0.9]} castShadow receiveShadow />
      <mesh geometry={BOX} material={M.frame} position={[0, 0.17, -0.05]} scale={[0.62, 0.03, 0.92]} />
      {/* push frame at the handle end */}
      {[-0.27, 0.27].map((x) => (
        <Bar key={x} from={[x, 0.22, 0.38]} to={[x, 1.0, 0.42]} r={0.016} m={M.chrome} />
      ))}
      <mesh geometry={ROD} material={M.grip} position={[0, 1.0, 0.42]} rotation={[0, 0, Math.PI / 2]} scale={[0.022, 0.56, 0.022]} castShadow />
      <Bar from={[-0.27, 0.62, 0.4]} to={[0.27, 0.62, 0.4]} r={0.012} m={M.chrome} />
      <Caster x={-0.24} z={0.3} wheelRefs={wheelRefs} />
      <Caster x={0.24} z={0.3} wheelRefs={wheelRefs} />
      <Caster x={-0.24} z={-0.42} wheelRefs={wheelRefs} forkRefs={forkRefs} />
      <Caster x={0.24} z={-0.42} wheelRefs={wheelRefs} forkRefs={forkRefs} />
    </group>
  );
}

/** Static cart (menu scene etc.). */
export default function Cart({ variant = "cart" }) {
  return variant === "trolley" ? <TrolleyModel /> : <CartModel />;
}

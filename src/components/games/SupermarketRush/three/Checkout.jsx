/**
 * Supermarket Rush — one checkout lane: a laminate counter with a steel
 * top, a moving rubber conveyor, a flatbed scanner, the cashier's POS
 * screen, a card terminal on the customer side, a bagging shelf, and a
 * lane pole whose lamp shows from across the store whether a customer is
 * waiting (emissive only — no extra real-time light). The itemized scan
 * list/total is a DOM overlay (hud/CheckoutPanel.jsx).
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getTextTexture } from "../engine/textTexture.js";

let beltTex = null;
function beltTexture() {
  if (beltTex) return beltTex;
  const c = document.createElement("canvas");
  c.width = 32; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#24272d";
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = "#33373f";
  for (let y = 0; y < 64; y += 8) ctx.fillRect(0, y, 32, 3);
  beltTex = new THREE.CanvasTexture(c);
  beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
  beltTex.repeat.set(1, 4);
  beltTex.colorSpace = THREE.SRGBColorSpace;
  return beltTex;
}

export default function Checkout({ checkout, customerWaiting }) {
  const beltMat = useMemo(() => {
    const tex = beltTexture().clone();
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  }, []);
  const laneSign = useMemo(
    () => getTextTexture(String((checkout.index ?? 0) + 1), { bg: "#1f2430", color: "#ffffff", font: "bold 96px Arial", width: 128, height: 128 }),
    [checkout.index]
  );
  const t = useRef(0);
  useFrame((_, dt) => {
    // belt only rolls while a customer is waiting at the lane
    if (customerWaiting && beltMat.map) beltMat.map.offset.y -= dt * 0.35;
    t.current += dt;
  });
  const lamp = customerWaiting ? "#ff4d3d" : "#3fbf6a";

  return (
    <group position={[checkout.x, 0, checkout.z]}>
      {/* counter body (collider spans x 0..0.6) */}
      <mesh position={[0.3, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.92, 1.15]} />
        <meshStandardMaterial color="#2f6d8f" roughness={0.6} />
      </mesh>
      <mesh position={[0.3, 0.93, 0]} castShadow>
        <boxGeometry args={[0.66, 0.04, 1.2]} />
        <meshStandardMaterial color="#c8ccd1" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0.3, 0.06, 0]}>
        <boxGeometry args={[0.62, 0.12, 1.17]} />
        <meshStandardMaterial color="#1f2430" roughness={0.8} />
      </mesh>
      {/* conveyor set into the counter top (front half of the lane) */}
      <mesh position={[0.3, 0.957, -0.27]} material={beltMat} receiveShadow>
        <boxGeometry args={[0.42, 0.015, 0.56]} />
      </mesh>
      {[-0.23, 0.23].map((dx) => (
        <mesh key={dx} position={[0.3 + dx, 0.975, -0.27]}>
          <boxGeometry args={[0.03, 0.05, 0.6]} />
          <meshStandardMaterial color="#b8bdc4" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {/* flatbed scanner glass */}
      <mesh position={[0.3, 0.957, 0.13]}>
        <boxGeometry args={[0.3, 0.012, 0.24]} />
        <meshStandardMaterial color="#1a1d22" emissive="#ff2a1a" emissiveIntensity={0.35} roughness={0.15} />
      </mesh>
      {/* POS screen facing the cashier (-x) */}
      <group position={[0.06, 1.0, 0.36]}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.02, 0.03, 0.24, 8]} />
          <meshStandardMaterial color="#3a3f47" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[-0.01, 0.3, 0]} rotation={[0, 0, 0.15]}>
          <boxGeometry args={[0.04, 0.18, 0.28]} />
          <meshStandardMaterial color="#20242a" roughness={0.5} />
        </mesh>
        <mesh position={[-0.033, 0.3, 0]} rotation={[0, -Math.PI / 2, 0.15]}>
          <planeGeometry args={[0.24, 0.14]} />
          <meshBasicMaterial color="#9fd7ff" toneMapped={false} />
        </mesh>
      </group>
      {/* card terminal on the customer side */}
      <mesh position={[0.57, 1.03, 0.3]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.04, 0.15, 0.09]} />
        <meshStandardMaterial color="#2a2e35" roughness={0.5} />
      </mesh>
      {/* bagging end + a paper bag */}
      <mesh position={[0.32, 1.09, 0.47]} castShadow>
        <boxGeometry args={[0.2, 0.26, 0.14]} />
        <meshStandardMaterial color="#c9a86a" roughness={0.9} />
      </mesh>
      {/* lane pole + number + status lamp */}
      <mesh position={[0.05, 1.3, -0.56]}>
        <cylinderGeometry args={[0.025, 0.025, 0.74, 8]} />
        <meshStandardMaterial color="#9aa4ad" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0.05, 1.72, -0.56]}>
        <boxGeometry args={[0.2, 0.2, 0.2]} />
        <meshBasicMaterial map={laneSign} toneMapped={false} />
      </mesh>
      <mesh position={[0.05, 1.89, -0.56]}>
        <sphereGeometry args={[0.07, 12, 10]} />
        <meshBasicMaterial color={lamp} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * Parking Master — the player's car in the scene.
 *
 * Pure view. It renders the shared car model plus four wheels and writes every
 * ref it creates into the `api` object handed down by <ParkingWorld>, which
 * owns the frame loop and drives position, wheel spin, steering and the light
 * materials from the physics state. Nothing here re-renders per frame.
 *
 *   api.group  root: position + heading (wheels and contact shadow live here,
 *              so they always stay planted on the ground)
 *   api.body   sprung body: pitch / roll / bump only
 *   api.steer  front wheel steering groups (Y), api.spin  wheel spin groups (X)
 */

import { useMemo } from "react";
import { CarShell, CarShadow, Wheel, wheelPositions } from "./carParts.jsx";

export default function PlayerCar({ api, color = "#e9edf2", bodyType = "compact", headlights = false }) {
  const wp = useMemo(() => wheelPositions(bodyType), [bodyType]);
  api.geometry = wp;

  return (
    <group ref={(g) => (api.group = g)}>
      <group ref={(g) => (api.body = g)}>
        <CarShell
          color={color}
          bodyType={bodyType}
          onLights={(l) => (api.lights = l)}
          headlightCones={headlights}
          shadow={false}
        />
      </group>

      {/* front wheels: outer group steers (Y), inner group spins (X) */}
      <group position={wp.fl} ref={(g) => (api.steer[0] = g)}>
        <group ref={(g) => (api.spin[0] = g)}>
          <Wheel bodyType={bodyType} />
        </group>
      </group>
      <group position={wp.fr} ref={(g) => (api.steer[1] = g)}>
        <group ref={(g) => (api.spin[1] = g)}>
          <Wheel bodyType={bodyType} />
        </group>
      </group>

      {/* rear wheels: spin only */}
      <group position={wp.rl}>
        <group ref={(g) => (api.spin[2] = g)}>
          <Wheel bodyType={bodyType} />
        </group>
      </group>
      <group position={wp.rr}>
        <group ref={(g) => (api.spin[3] = g)}>
          <Wheel bodyType={bodyType} />
        </group>
      </group>

      <CarShadow bodyType={bodyType} />
    </group>
  );
}

/**
 * Bomb Squad — the device: a reusable case + timer + module-slot grid.
 * Layout adapts purely from `modules.length` (1-6) via CSS classes — no
 * per-mission manual positioning. This is the one visual hero of the whole
 * game; see BombSquad.css `.bs-device*` for the case chrome.
 *
 * The case is laid out at a fixed design width and then scaled with a CSS
 * transform to fill the stage (useFitScale), so it uses the whole game
 * container at any size without re-flowing the modules. Measurement runs
 * only on stage resize or when the module layout changes — never per frame.
 */
import { useLayoutEffect, useRef } from "react";
import DeviceTimer from "./DeviceTimer.jsx";
import StrikeIndicator from "./StrikeIndicator.jsx";
import ModuleSlot from "./ModuleSlot.jsx";

const DESIGN_W = { 1: 540, 2: 640, 3: 780, 4: 660, 5: 800, 6: 800 };
const MAX_SCALE = 1.9;
const MIN_SCALE = 0.8;

function useFitScale(stageRef, deviceRef, designW, deps) {
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const dev = deviceRef.current;
    if (!stage || !dev) return undefined;
    const fit = () => {
      const sw = stage.clientWidth;
      const sh = stage.clientHeight;
      if (!sw || !sh) return;
      const w = Math.min(designW, sw);
      dev.style.width = `${w}px`;
      dev.style.maxHeight = "none";
      const h = dev.offsetHeight; // layout size — transforms don't affect it
      let s = Math.min(sw / w, sh / h, MAX_SCALE);
      if (s < MIN_SCALE) s = Math.min(MIN_SCALE, sw / w);
      if (h * s > sh) dev.style.maxHeight = `${Math.floor(sh / s)}px`;
      dev.style.transform = `scale(${s.toFixed(4)})`;
      dev.style.setProperty("--bs-fit", s.toFixed(3));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default function DeviceFrame({
  mission,
  accent,
  engineState,
  remaining,
  flashSet,
  settings,
  phase = "live",
  paused = false,
  onSolve,
  onWrong,
  solvedCount,
  requiredCount,
}) {
  const pressure = remaining <= 5 ? "critical" : remaining <= 15 ? "high" : remaining <= 30 ? "warn" : "calm";
  const count = engineState.modules.length;
  const stageRef = useRef(null);
  const deviceRef = useRef(null);
  const lockedCount = engineState.modules.filter((m) => m.status === "locked").length;
  useFitScale(stageRef, deviceRef, DESIGN_W[count] || 700, [count, lockedCount]);

  const state = phase === "boom" ? "blown" : phase === "win" ? "disarmed" : paused ? "held" : pressure;
  const ratio = requiredCount ? solvedCount / requiredCount : 0;

  return (
    <div className="bs-device-stage" ref={stageRef}>
      <div
        ref={deviceRef}
        className={`bs-device bs-device--${count} bs-device--${pressure} bs-device--${state}${settings.reducedMotion ? " bs-device--still" : ""}`}
        style={{ "--bs-accent": accent }}
      >
        <span className="bs-device__handle bs-device__handle--l" aria-hidden="true" />
        <span className="bs-device__handle bs-device__handle--r" aria-hidden="true" />
        <span className="bs-device__bumper bs-device__bumper--tl" aria-hidden="true" />
        <span className="bs-device__bumper bs-device__bumper--tr" aria-hidden="true" />
        <span className="bs-device__bumper bs-device__bumper--bl" aria-hidden="true" />
        <span className="bs-device__bumper bs-device__bumper--br" aria-hidden="true" />
        <div className="bs-device__screws" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
        <div className="bs-device__sheen" aria-hidden="true" />

        <div className="bs-device__top">
          <div className="bs-device__id">
            <span className="bs-device__serial">
              <i className="bs-device__beacon" aria-hidden="true" />
              UNIT-{String(mission.id).padStart(2, "0")}
            </span>
            <span className="bs-device__op">{mission.label || `MISSION ${mission.id}`}</span>
            <span className="bs-device__meter" aria-hidden="true">
              <i style={{ transform: `scaleX(${ratio})` }} />
            </span>
          </div>
          <DeviceTimer remaining={remaining} total={mission.timer} reducedMotion={settings.reducedMotion} state={state} />
          <div className="bs-device__status">
            <StrikeIndicator strikes={engineState.strikes} maxStrikes={engineState.maxStrikes} />
            <span className="bs-device__progress">{solvedCount}/{requiredCount} MODULES</span>
          </div>
        </div>

        <div className="bs-device__body" role="list">
          {engineState.modules.map((m) => (
            <ModuleSlot
              key={m.index}
              module={m}
              dependsOnType={m.dependsOn != null ? engineState.modules[m.dependsOn]?.type : null}
              flashing={flashSet.has(m.index)}
              settings={settings}
              paused={paused}
              onSolve={() => onSolve(m.index)}
              onWrong={() => onWrong(m.index)}
            />
          ))}
        </div>

        <div className="bs-device__bottom">
          <span className="bs-device__hazard" aria-hidden="true" />
          <span className={`bs-device__tag${state === "disarmed" ? " is-on" : ""}`}>SAFE</span>
          <span className={`bs-device__tag bs-device__tag--armed${state !== "disarmed" ? " is-on" : ""}`}>ARMED</span>
          <span className="bs-device__chase" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </span>
          <span className="bs-device__code">SEQ-{(mission.id * 137) % 900 + 100}</span>
          <span className="bs-device__vents" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

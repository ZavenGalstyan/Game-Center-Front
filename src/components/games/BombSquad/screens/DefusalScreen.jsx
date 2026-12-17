/**
 * Bomb Squad — the gameplay screen. Wraps <DefusalRun>, which is remounted
 * (via `key`) on every mission change AND every GamePlayer Restart, so a
 * restart always starts from a fully clean slate — new reducer, new timer,
 * no leftover per-module interaction state, no stray timers. This is the
 * simplest way to satisfy "old timers running after restart" for free:
 * React's own unmount cleanup tears down every rAF/timeout/listener from
 * the previous attempt before the new one is created.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import DeviceFrame from "../components/DeviceFrame.jsx";
import { initMissionState, missionReducer, solvedCount, requiredCount } from "../systems/missionEngine.js";
import { useCountdown } from "../systems/timerSystem.js";
import { getOperation } from "../data/operations.js";
import { sfx } from "../utils/sound.js";

function buildRunSummary(mission, engineState, remaining, success) {
  const solvedTypes = engineState.modules.filter((m) => m.status === "solved").map((m) => m.type);
  let bonusMet = null;
  if (mission.bonus) {
    if (mission.bonus.type === "no-strikes") bonusMet = engineState.strikes === 0;
    else if (mission.bonus.type === "time-bonus") {
      bonusMet = mission.timer > 0 && remaining / mission.timer >= (mission.bonus.threshold ?? 0.35);
    }
  }
  return {
    missionId: mission.id,
    success,
    strikes: engineState.strikes,
    maxStrikes: engineState.maxStrikes,
    timer: mission.timer,
    timeRemaining: remaining,
    failReason: engineState.failReason,
    bonus: mission.bonus || null,
    bonusMet,
    solvedTypes,
    moduleCount: engineState.modules.length,
  };
}

/** How long the end-of-run cinematics hold before the result screen. */
const BOOM_MS = 2300;
const WIN_MS = 1700;
const BOOM_MS_REDUCED = 900;
const WIN_MS_REDUCED = 700;

function DefusalRun({ mission, settings, onFailed, onComplete, onShowResult, onExit }) {
  const [engineState, dispatch] = useReducer(missionReducer, mission, initMissionState);
  const [flashSet, setFlashSet] = useState(() => new Set());
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState("live"); // live | boom | win
  const flashTimers = useRef(new Map());
  const endTimer = useRef(null);
  const finishedRef = useRef(false);
  const accent = getOperation(mission.operation).accent;

  const running = engineState.status === "active" && !paused;
  const { remaining, applyPenalty } = useCountdown({
    total: mission.timer,
    running,
    onExpire: () => dispatch({ type: "EXPIRE" }),
  });

  useEffect(() => () => {
    for (const t of flashTimers.current.values()) clearTimeout(t);
    clearTimeout(endTimer.current);
  }, []);

  const flash = useCallback((index) => {
    setFlashSet((s) => new Set(s).add(index));
    clearTimeout(flashTimers.current.get(index));
    const t = setTimeout(() => setFlashSet((s) => { const n = new Set(s); n.delete(index); return n; }), 420);
    flashTimers.current.set(index, t);
  }, []);

  const handleSolve = useCallback((index) => {
    sfx.moduleSolved(settings.sound);
    dispatch({ type: "SOLVE", index });
  }, [settings.sound]);

  const handleWrong = useCallback((index) => {
    sfx.strike(settings.sound);
    dispatch({ type: "STRIKE" });
    if (engineState.strikePenalty) applyPenalty(engineState.strikePenalty);
    flash(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.sound, engineState.strikePenalty, applyPenalty, flash]);

  const canPause = engineState.status === "active";
  const togglePause = useCallback(() => {
    if (!canPause) return;
    setPaused((p) => {
      (p ? sfx.resume : sfx.pause)(settings.sound);
      return !p;
    });
  }, [canPause, settings.sound]);

  // P / Escape toggle pause while the device is live.
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return;
      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        if (!canPause) return;
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canPause, togglePause]);

  // Tactile tick for any control pressed on the device.
  const onDevicePress = useCallback((e) => {
    if (!running) return;
    const el = e.target.closest?.("button, [role='button'], .bs-signal__node, .bs-gridlink__cell, .bs-wire__hit, .bs-dial");
    if (el && !el.disabled) sfx.press(settings.sound);
  }, [running, settings.sound]);

  // Periodic, throttled timer-warning cue — never from the start, never every frame.
  const remainingWhole = Math.ceil(remaining);
  useEffect(() => {
    if (!running || !settings.timerWarning || remainingWhole <= 0) return;
    if (remainingWhole <= 5) sfx.timerCritical(settings.sound);
    else if (remainingWhole <= 15) sfx.timerWarning(settings.sound);
  }, [remainingWhole, running, settings.timerWarning, settings.sound]);

  // End of run: record the result at once (progress is saved even if the
  // player leaves mid-cinematic), play the effect, then show the result.
  useEffect(() => {
    if (finishedRef.current) return;
    const reduced = settings.reducedMotion;
    if (engineState.status === "complete") {
      finishedRef.current = true;
      setPaused(false);
      setPhase("win");
      sfx.disarm(settings.sound);
      onComplete(buildRunSummary(mission, engineState, remaining, true));
      endTimer.current = setTimeout(() => onShowResult("complete"), reduced ? WIN_MS_REDUCED : WIN_MS);
    } else if (engineState.status === "failed") {
      finishedRef.current = true;
      setPaused(false);
      setPhase("boom");
      sfx.explosion(settings.sound);
      onFailed(buildRunSummary(mission, engineState, remaining, false));
      endTimer.current = setTimeout(() => onShowResult("failed"), reduced ? BOOM_MS_REDUCED : BOOM_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineState.status]);

  return (
    <div className={`bs-defusal bs-defusal--${phase}${paused ? " is-paused" : ""}`}>
      <button type="button" className="bs-icon-btn bs-defusal__exit" onClick={onExit} aria-label="Back to Mission Select">
        &#8592;
      </button>
      {canPause && (
        <button
          type="button"
          className="bs-icon-btn bs-defusal__pause"
          onClick={togglePause}
          aria-label={paused ? "Resume" : "Pause"}
          title="Pause (P)"
        >
          {paused ? "\u25B6" : "\u275A\u275A"}
        </button>
      )}
      <div className="bs-defusal__shake" onPointerDownCapture={onDevicePress}>
        <DeviceFrame
          mission={mission}
          accent={accent}
          engineState={engineState}
          remaining={remaining}
          flashSet={flashSet}
          settings={settings}
          phase={phase}
          paused={paused}
          onSolve={handleSolve}
          onWrong={handleWrong}
          solvedCount={solvedCount(engineState)}
          requiredCount={requiredCount(engineState)}
        />
      </div>

      {phase === "boom" && <ExplosionFX reduced={settings.reducedMotion} reason={engineState.failReason} />}
      {phase === "win" && <DisarmFX reduced={settings.reducedMotion} />}

      {paused && (
        <div className="bs-pause" role="dialog" aria-label="Paused">
          <div className="bs-pause__card">
            <p className="bs-pause__eyebrow">DEVICE CLOCK HELD</p>
            <h2 className="bs-pause__title">PAUSED</h2>
            <div className="bs-pause__actions">
              <button type="button" className="bs-btn bs-btn--primary" onClick={togglePause}>RESUME</button>
              <button type="button" className="bs-btn bs-btn--ghost" onClick={onExit}>MISSION SELECT</button>
            </div>
            <p className="bs-pause__hint">Press P to resume</p>
          </div>
        </div>
      )}
    </div>
  );
}

const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * 360 + ((i * 47) % 13);
  return { a, d: 120 + ((i * 53) % 110), s: 0.55 + ((i * 31) % 40) / 100, delay: (i % 4) * 0.03 };
});
const PUFFS = Array.from({ length: 7 }, (_, i) => ({
  x: -120 + i * 40 + ((i * 29) % 23),
  y: -40 - ((i * 37) % 60),
  s: 1.1 + ((i * 17) % 50) / 60,
  delay: 0.2 + i * 0.06,
}));

/** Fictional overload: flash, fireball, shockwave, sparks, smoke. CSS-only, bounded element count. */
function ExplosionFX({ reduced, reason }) {
  return (
    <div className={`bs-boom${reduced ? " bs-boom--reduced" : ""}`} aria-hidden="true">
      <div className="bs-boom__flash" />
      {!reduced && (
        <>
          <div className="bs-boom__core">
            <div className="bs-boom__shock" />
            <div className="bs-boom__shock bs-boom__shock--2" />
            <div className="bs-boom__fire" />
            <div className="bs-boom__fire bs-boom__fire--2" />
            <div className="bs-boom__fire bs-boom__fire--3" />
            {PUFFS.map((p, i) => (
              <span key={`p${i}`} className="bs-boom__puff" style={{ "--x": p.x, "--y": p.y, "--s": p.s, animationDelay: `${p.delay}s` }} />
            ))}
            {SPARKS.map((sp, i) => (
              <span key={`s${i}`} className="bs-boom__spark" style={{ "--a": `${sp.a}deg`, "--d": sp.d, "--s": sp.s, animationDelay: `${sp.delay}s` }} />
            ))}
          </div>
        </>
      )}
      <div className="bs-boom__label">
        <strong>DEVICE OVERLOAD</strong>
        <span>{reason === "time" ? "TIME EXPIRED" : "STRIKE LIMIT REACHED"}</span>
      </div>
    </div>
  );
}

const GLINTS = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * 360, d: 90 + ((i * 41) % 90), delay: (i % 3) * 0.05 }));

function DisarmFX({ reduced }) {
  return (
    <div className={`bs-win${reduced ? " bs-win--reduced" : ""}`} aria-hidden="true">
      <div className="bs-win__glow" />
      {!reduced && (
        <div className="bs-win__core">
          <div className="bs-win__ring" />
          {GLINTS.map((g, i) => (
            <span key={i} className="bs-win__glint" style={{ "--a": `${g.a}deg`, "--d": g.d, animationDelay: `${0.25 + g.delay}s` }} />
          ))}
        </div>
      )}
      <div className="bs-win__stamp">
        <strong>DEVICE DISARMED</strong>
        <span>ALL MODULES SECURE</span>
      </div>
    </div>
  );
}

export default function DefusalScreen({ mission, settings, restartSignal, onFailed, onComplete, onShowResult, onExit }) {
  const [runToken, setRunToken] = useState(0);
  const lastRestart = useRef(restartSignal);

  useEffect(() => {
    if (restartSignal === lastRestart.current) return;
    lastRestart.current = restartSignal;
    setRunToken((n) => n + 1);
  }, [restartSignal]);

  const key = useMemo(() => `${mission.id}-${runToken}`, [mission.id, runToken]);

  return (
    <DefusalRun
      key={key}
      mission={mission}
      settings={settings}
      onFailed={onFailed}
      onComplete={onComplete}
      onShowResult={onShowResult}
      onExit={onExit}
    />
  );
}

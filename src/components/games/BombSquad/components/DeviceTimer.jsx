import { formatClock } from "../utils/timing.js";

/**
 * The device's integrated digital display. Pressure state is purely a
 * function of remaining/total — no independent timer of its own. A ghost
 * "88:88" sits behind the lit digits like an unlit segment display.
 */
export default function DeviceTimer({ remaining, total, reducedMotion, state }) {
  const pct = total > 0 ? remaining / total : 1;
  const pressure = remaining <= 5 ? "critical" : remaining <= 15 ? "high" : remaining <= 30 ? "warn" : "calm";
  const text = state === "blown" ? "--:--" : formatClock(remaining);
  return (
    <div
      className={`bs-timer bs-timer--${pressure}${reducedMotion ? " bs-timer--still" : ""}${state ? ` bs-timer--${state}` : ""}`}
      role="timer"
      aria-live="off"
    >
      <span className="bs-timer__label">TIME</span>
      <span className="bs-timer__screen">
        <span className="bs-timer__ghost" aria-hidden="true">{text.replace(/\d/g, "8")}</span>
        <span className="bs-timer__digits">{text}</span>
        <span className="bs-timer__glass" aria-hidden="true" />
      </span>
      <span className="bs-timer__bar"><span className="bs-timer__bar-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct))})` }} /></span>
    </div>
  );
}

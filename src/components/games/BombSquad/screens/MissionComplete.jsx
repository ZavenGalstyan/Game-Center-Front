import { useEffect } from "react";
import { formatClock } from "../utils/timing.js";
import { sfx } from "../utils/sound.js";
import { getOperation } from "../data/operations.js";
import { isPerfectDisarm } from "../systems/scoringSystem.js";

const STAR_DELAY = 0.32; // seconds between star pops (CSS uses the same stagger)

export default function MissionComplete({ mission, result, hasNext, settings, onNext, onReplay, onMissionSelect }) {
  const op = getOperation(mission.operation);
  const sound = settings?.sound;

  // One chime per earned star, in step with the CSS pop-in.
  useEffect(() => {
    const ids = [];
    for (let i = 0; i < result.stars; i++) {
      ids.push(setTimeout(() => sfx.star(sound, i), 250 + i * STAR_DELAY * 1000));
    }
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const accuracy = Math.round((result.moduleCount / (result.moduleCount + result.strikes)) * 100);
  const perfect = isPerfectDisarm(result);

  return (
    <div className="bs-result bs-result--complete" style={{ "--bs-accent": op.accent }}>
      <div className="bs-result__rays" aria-hidden="true" />
      <div className="bs-result__card">
        <div className="bs-result__emblem bs-result__emblem--complete" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="44" height="44">
            <path d="M24 4 L41 10 V24 C41 34 33 41 24 44 C15 41 7 34 7 24 V10 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
            <path d="M16 24 L22 30 L33 18" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p className="bs-result__eyebrow">DEVICE DISARMED</p>
        <h2 className="bs-result__title">MISSION COMPLETE</h2>

        {perfect && <p className="bs-result__perfect">&#9670; PERFECT DISARM &#9670;</p>}

        <div className="bs-result__stars" aria-label={`${result.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < result.stars ? "is-lit" : ""} style={{ animationDelay: `${0.25 + i * STAR_DELAY}s` }}>&#9733;</span>
          ))}
        </div>

        <div className="bs-result__grid">
          <div className="bs-result__stat"><span>TIME REMAINING</span><strong>{formatClock(result.timeRemaining)}</strong></div>
          <div className="bs-result__stat"><span>STRIKES</span><strong>{result.strikes}/{result.maxStrikes}</strong></div>
          <div className="bs-result__stat"><span>ACCURACY</span><strong>{accuracy}%</strong></div>
          {result.bonus && (
            <div className="bs-result__stat"><span>BONUS</span><strong className={result.bonusMet ? "is-good" : "is-bad"}>{result.bonusMet ? "MET" : "MISSED"}</strong></div>
          )}
        </div>

        <div className="bs-result__actions">
          {hasNext && <button type="button" className="bs-btn bs-btn--primary" onClick={onNext} autoFocus>NEXT MISSION</button>}
          <button type="button" className="bs-btn" onClick={onReplay}>REPLAY</button>
          <button type="button" className="bs-btn bs-btn--ghost" onClick={onMissionSelect}>MISSION SELECT</button>
        </div>
      </div>
    </div>
  );
}

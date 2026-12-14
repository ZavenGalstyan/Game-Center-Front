/**
 * Element Merge — progression celebrations: the toast stack (missions,
 * achievements, world changes, sealed reactions), the full-screen era
 * unlock card and the final "world evolved" completion card.
 */
import { useEffect } from "react";
import WorldView from "./WorldView.jsx";
import { ElementIcon } from "./icons.jsx";
import { getElement } from "../data/elements.js";
import { ERAS, missionsOfEra } from "../data/eras.js";
import { IconCheck, IconLock, IconTrophy } from "./uiIcons.jsx";

export function Toasts({ toasts }) {
  return (
    <div className="em-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`em-toast em-toast--${t.kind}`}>
          <span className="em-toast__icon">{t.kind === "sealed" ? <IconLock /> : t.kind === "achievement" ? <IconTrophy /> : <IconCheck />}</span>
          <span className="em-toast__body">
            <span className="em-toast__title">{t.title}</span>
            <span className="em-toast__text">{t.text}</span>
          </span>
          {t.reward ? <span className="em-toast__reward">+{t.reward} ◆</span> : null}
        </div>
      ))}
    </div>
  );
}

function useContinueKeys(onContinue) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") onContinue(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onContinue]);
}

export function EraOverlay({ eraIndex, discovered, onContinue }) {
  useContinueKeys(onContinue);
  const era = ERAS[eraIndex];
  if (!era) return null;
  return (
    <div className="em-overlay" role="dialog" aria-label={`New era: ${era.name}`} style={{ "--era": era.color }}>
      <div className="em-overlay__card em-overlay__card--era">
        <span className="em-overlay__kicker">New era unlocked</span>
        <h2 className="em-overlay__title">{`Era ${era.n} · ${era.name}`}</h2>
        <p className="em-overlay__text">{era.blurb}</p>
        <div className="em-overlay__world"><WorldView discovered={discovered} eras={eraIndex + 1} compact /></div>
        <div className="em-overlay__missions">
          {missionsOfEra(eraIndex).map((m) => (
            <div key={m.id} className="em-overlay__mission">
              <span className="em-overlay__mission-name">{m.name}</span>
              <span className="em-overlay__mission-icons">
                {m.targets.map((t) => <span key={t} className="em-overlay__target"><ElementIcon id={t} family={getElement(t).family} /></span>)}
              </span>
            </div>
          ))}
        </div>
        <button type="button" className="em-btn em-btn--primary" onClick={onContinue} autoFocus>Continue</button>
      </div>
    </div>
  );
}

export function FinaleOverlay({ discovered, discoveredCount, totalCount, rareCount, rareTotal, onContinue }) {
  useContinueKeys(onContinue);
  return (
    <div className="em-overlay em-overlay--finale" role="dialog" aria-label="World complete">
      <div className="em-overlay__card em-overlay__card--finale">
        <span className="em-overlay__kicker">All five eras complete</span>
        <h2 className="em-overlay__title">Your world has evolved</h2>
        <p className="em-overlay__text">From four elements to a civilization among the stars.</p>
        <div className="em-overlay__world"><WorldView discovered={discovered} eras={5} compact /></div>
        <div className="em-overlay__stats">
          <span><b>{discoveredCount}</b> / {totalCount} elements</span>
          <span><b>{rareCount}</b> / {rareTotal} rare wonders</span>
        </div>
        <p className="em-overlay__note">Keep exploring — every remaining element and rare wonder is still waiting in the Discovery Book.</p>
        <button type="button" className="em-btn em-btn--primary" onClick={onContinue} autoFocus>Keep exploring</button>
      </div>
    </div>
  );
}

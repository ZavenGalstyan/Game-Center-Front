import WorldView from "../components/WorldView.jsx";
import { ERAS, MISSIONS } from "../data/eras.js";
import { IconBook, IconChart, IconSettings, IconTrophy, IconFlag, IconPlay } from "../components/uiIcons.jsx";

/** Title screen over a live view of the player's own world. */
export default function MainMenu({ discovered, eras, discoveredCount, totalCount, missionsDone, fresh, onPlay, onBook, onEras, onAchievements, onStats, onSettings }) {
  const era = ERAS[eras - 1];
  return (
    <div className="em-menu">
      <div className="em-menu__world"><WorldView discovered={discovered} eras={eras} /></div>
      <div className="em-menu__panel">
        <h1 className="em-menu__title">Element Merge</h1>
        <p className="em-menu__tagline">World Evolution</p>
        <div className="em-menu__era" style={{ "--era": era.color }}>
          <span className="em-menu__era-name">{`Era ${era.n} · ${era.name}`}</span>
          <span className="em-menu__era-meta">{`${discoveredCount} / ${totalCount} elements · ${missionsDone} / ${MISSIONS.length} missions`}</span>
          <span className="em-menu__bar"><span style={{ width: `${(missionsDone / MISSIONS.length) * 100}%` }} /></span>
        </div>
        <button type="button" className="em-btn em-btn--primary em-btn--lg em-menu__play" onClick={onPlay}>
          <IconPlay /> {fresh ? "Create a world" : "Continue"}
        </button>
        <div className="em-menu__buttons">
          <button type="button" className="em-btn em-btn--ghost" onClick={onEras}><IconFlag /> Eras & Missions</button>
          <button type="button" className="em-btn em-btn--ghost" onClick={onBook}><IconBook /> Discovery Book</button>
          <button type="button" className="em-btn em-btn--ghost" onClick={onAchievements}><IconTrophy /> Achievements</button>
          <button type="button" className="em-btn em-btn--ghost" onClick={onStats}><IconChart /> Statistics</button>
          <button type="button" className="em-btn em-btn--ghost em-menu__settings" onClick={onSettings}><IconSettings /> Settings</button>
        </div>
      </div>
    </div>
  );
}

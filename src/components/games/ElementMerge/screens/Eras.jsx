import { IconBack, IconCheck, IconLock } from "../components/uiIcons.jsx";
import { ElementIcon } from "../components/icons.jsx";
import { ELEMENTS, getElement } from "../data/elements.js";
import { ERAS, missionsOfEra, missionProgress } from "../data/eras.js";

/**
 * The five eras of the world: status, element progress, missions with
 * their rewards, and rare wonders found. Replaces the old Chapters screen
 * (chapters live on as categories inside each era).
 */
export default function Eras({ discovered, eras, insight, onPlay, onBack }) {
  return (
    <div className="em-screen em-eras">
      <div className="em-screen__head">
        <button type="button" className="em-icon-btn" onClick={onBack} title="Back"><IconBack /></button>
        <h2>Eras & Missions</h2>
        <span className="em-insight" title="Insight">{`◆ ${insight}`}</span>
      </div>
      <p className="em-eras__intro">Complete every mission of an era to unlock the next. Missions and achievements earn Insight, which reveals full recipes.</p>
      <div className="em-eras__list">
        {ERAS.map((era, i) => {
          const open = i < eras;
          const els = ELEMENTS.filter((e) => era.chapters.includes(e.chapter));
          const found = els.filter((e) => discovered.has(e.id)).length;
          const rares = els.filter((e) => e.rare);
          const missions = missionsOfEra(i);
          const done = missions.every((m) => missionProgress(m, discovered).done);
          return (
            <section key={era.id} className={`em-era${open ? "" : " em-era--locked"}${done ? " em-era--done" : ""}`} style={{ "--era": era.color }}>
              <div className="em-era__head">
                <span className="em-era__num">{era.n}</span>
                <div className="em-era__title">
                  <h3>{era.name}</h3>
                  <span>{open ? era.blurb : "Complete the previous era's missions to unlock."}</span>
                </div>
                <span className="em-era__status">{done ? <IconCheck /> : open ? null : <IconLock />}</span>
              </div>
              <div className="em-era__bar"><span style={{ width: `${(found / els.length) * 100}%` }} /></div>
              <span className="em-era__count">{rares.length ? `${found} / ${els.length} elements · ${rares.filter((e) => discovered.has(e.id)).length} / ${rares.length} rare wonders` : `${found} / ${els.length} elements`}</span>
              <div className="em-era__missions">
                {missions.map((m) => {
                  const p = missionProgress(m, discovered);
                  return (
                    <div key={m.id} className={`em-era__mission${p.done ? " em-era__mission--done" : ""}`}>
                      <div className="em-era__mission-text">
                        <b>{m.name}</b>
                        <span>{m.desc}</span>
                      </div>
                      <div className="em-era__targets">
                        {m.targets.map((t) => (
                          <span key={t} className={`em-era__target${discovered.has(t) ? " em-era__target--got" : ""}`} title={getElement(t).name}>
                            {open ? <ElementIcon id={t} family={getElement(t).family} /> : <IconLock />}
                          </span>
                        ))}
                      </div>
                      <span className="em-era__reward">{p.done ? <IconCheck /> : `+${m.reward} ◆`}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <button type="button" className="em-btn em-btn--primary em-eras__play" onClick={onPlay}>Back to my world</button>
    </div>
  );
}

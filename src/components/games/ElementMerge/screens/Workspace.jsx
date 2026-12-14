import { useCallback, useRef, useState } from "react";
import WorkspaceCanvas from "../components/WorkspaceCanvas.jsx";
import LibraryPanel from "../components/LibraryPanel.jsx";
import ElementToken from "../components/ElementToken.jsx";
import { ElementIcon } from "../components/icons.jsx";
import { getElement } from "../data/elements.js";
import { ERAS, missionsOfEra, missionProgress } from "../data/eras.js";
import { IconBook, IconSettings, IconMenu, IconHint, IconFlag, IconCheck } from "../components/uiIcons.jsx";

const TAP_SLOP = 6; // px — less than this between down and up is a tap, not a drag

/** Five-step era track in the top bar. */
function EraTrack({ eras, onOpen }) {
  return (
    <button type="button" className="em-eratrack" onClick={onOpen} title="Eras and missions">
      {ERAS.map((e, i) => (
        <span key={e.id} className={`em-eratrack__step${i < eras ? " em-eratrack__step--open" : ""}${i === eras - 1 ? " em-eratrack__step--current" : ""}`} style={{ "--era": e.color }}>
          <span className="em-eratrack__dot" />
          <span className="em-eratrack__name">{e.name}</span>
        </span>
      ))}
    </button>
  );
}

function MissionPanel({ discovered, eras, mission, onOpenEras }) {
  const eraIndex = mission ? mission.era : eras - 1;
  const era = ERAS[eraIndex];
  return (
    <div className="em-missions" style={{ "--era": era.color }}>
      <div className="em-panel-head"><IconFlag /><span>{`Era ${era.n} · ${era.name}`}</span></div>
      {missionsOfEra(eraIndex).map((m) => {
        const p = missionProgress(m, discovered);
        const current = mission?.id === m.id;
        return (
          <div key={m.id} className={`em-mission${p.done ? " em-mission--done" : ""}${current ? " em-mission--current" : ""}`}>
            <div className="em-mission__head">
              <span className="em-mission__name">{m.name}</span>
              <span className="em-mission__count">{p.done ? <IconCheck /> : `${p.found}/${p.total}`}</span>
            </div>
            {current && <p className="em-mission__desc">{m.desc}</p>}
            <div className="em-mission__targets">
              {m.targets.map((t) => {
                const el = getElement(t);
                const got = discovered.has(t);
                return (
                  <span key={t} className={`em-mission__target${got ? " em-mission__target--got" : ""}`} title={el.name}>
                    <span className="em-mission__target-art"><ElementIcon id={t} family={el.family} /></span>
                    <span className="em-mission__target-name">{el.name}</span>
                  </span>
                );
              })}
            </div>
            {!p.done && <span className="em-mission__reward">{`Reward: ${m.reward} Insight`}</span>}
          </div>
        );
      })}
      {!mission && <p className="em-mission__all">Every mission is complete. Hunt down the remaining elements and rare wonders!</p>}
      <button type="button" className="em-btn em-btn--ghost em-btn--sm em-missions__more" onClick={onOpenEras}>All eras</button>
    </div>
  );
}

function HintBox({ hint, insight, onRequestHint }) {
  const label = !hint ? "Get a hint" : hint.level >= 3 || hint.level === 0 ? "Another hint" : hint.level === 2 && insight > 0 ? "Reveal recipe (1 ◆)" : "Stronger hint";
  return (
    <div className="em-hint">
      <div className="em-panel-head"><IconHint /><span>Hint</span><span className="em-insight" title="Insight — earned from missions, achievements and rare finds">{`◆ ${insight}`}</span></div>
      {hint ? (
        <div className="em-hint__body">
          {hint.level >= 2 ? (
            <div className="em-hint__eq">
              <HintSlot id={hint.a} show />
              <span>+</span>
              <HintSlot id={hint.b} show={hint.level >= 3} />
              <span>=</span>
              <HintSlot id={hint.resultId} show={hint.level === 2} />
            </div>
          ) : (
            <p className="em-hint__text">{hint.text}</p>
          )}
          {hint.forMission && <span className="em-hint__tag">Toward your mission</span>}
          {hint.noInsight && <span className="em-hint__tag em-hint__tag--warn">Earn Insight to reveal full recipes.</span>}
        </div>
      ) : (
        <p className="em-hint__text em-hint__text--muted">Stuck? Hints point toward your current mission.</p>
      )}
      <button type="button" className="em-btn em-btn--ghost em-btn--sm" onClick={onRequestHint}>{label}</button>
    </div>
  );
}

function HintSlot({ id, show }) {
  const el = getElement(id);
  return (
    <span className={`em-hint__slot${show ? "" : " em-hint__slot--hidden"}`}>
      {show ? <><span className="em-hint__slot-art"><ElementIcon id={id} family={el.family} /></span><span>{el.name}</span></> : <span className="em-hint__q">?</span>}
    </span>
  );
}

const COACH = [
  "Drag one element onto another to merge them — or tap one, then the other.",
  "Every discovery can evolve your world. Complete the era missions to unlock the next age of history.",
];

/**
 * The Workspace: inventory (left), the living world + merge area (center),
 * missions and hints (right). All persisted state and mutations are owned
 * by ElementMerge.jsx; this screen owns only the transient library->canvas
 * spawn-drag (a fixed ghost node moved by direct style writes).
 */
export default function Workspace(props) {
  const {
    tokens, discovered, discoveredIds, favorites, recentIds, discoveredCount, totalCount, eras, mission, insight,
    picked, tutorial, onFinishTutorial, onSpawn, onSpawnCombine, onMove, onCombine, onRemove, onTapLibrary, onTapToken,
    onTapCanvas, onToggleFavorite, onClearWorkspace, bursts, onBurstDone, settings, limitReached, shakeUids, hint,
    onRequestHint, onOpenMenu, onOpenBook, onOpenEras, onOpenSettings,
  } = props;
  const canvasRef = useRef(null);
  const ghostRef = useRef(null);
  const spawnDragActive = useRef(false);
  const [ghostElementId, setGhostElementId] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sideTab, setSideTab] = useState("missions"); // narrow layouts only
  const [sideOpen, setSideOpen] = useState(false); // compact layouts: side panel is an overlay

  const startSpawnDrag = useCallback((elementId, e) => {
    // Some pointer stacks deliver a duplicate pointerdown for one gesture.
    if (spawnDragActive.current) return;
    const ghostEl = ghostRef.current;
    if (!ghostEl) return;
    if (e.button !== undefined && e.button !== 0) return;
    spawnDragActive.current = true;
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    setGhostElementId(elementId);
    ghostEl.style.display = "none";

    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) >= TAP_SLOP) {
        moved = true;
        ghostEl.style.display = "flex";
      }
      ghostEl.style.left = `${ev.clientX}px`;
      ghostEl.style.top = `${ev.clientY}px`;
    };
    const finish = (ev, cancelled) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      spawnDragActive.current = false;
      ghostEl.style.display = "none";
      setGhostElementId(null);
      if (cancelled) return;
      if (!moved) { onTapLibrary(elementId); return; }
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
        const nx = Math.min(0.94, Math.max(0.06, (ev.clientX - rect.left) / rect.width));
        const ny = Math.min(0.92, Math.max(0.08, (ev.clientY - rect.top) / rect.height));
        const targetUid = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".em-token--workspace")?.dataset?.uid;
        if (targetUid) onSpawnCombine(elementId, targetUid, nx, ny);
        else onSpawn(elementId, nx, ny);
      }
    };
    const up = (ev) => finish(ev, false);
    const cancel = (ev) => finish(ev, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }, [onSpawn, onSpawnCombine, onTapLibrary]);

  const handleClear = () => {
    if (tokens.length > 4 && !confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setConfirmClear(false);
    onClearWorkspace();
  };

  const ghostEl = ghostElementId ? getElement(ghostElementId) : null;
  const pickedLib = picked?.kind === "lib" ? picked.id : null;
  const hintIds = hint && hint.level >= 3 ? [hint.a, hint.b] : hint && hint.level === 2 ? [hint.a] : [];

  return (
    <div className="em-workspace" data-side={sideTab} data-sideopen={sideOpen ? "1" : "0"}>
      <div className="em-topbar">
        <button type="button" className="em-icon-btn" onClick={onOpenMenu} title="Menu"><IconMenu /></button>
        <EraTrack eras={eras} onOpen={onOpenEras} />
        <div className="em-topbar__count" title="Elements discovered">{`${discoveredCount} / ${totalCount}`}</div>
        <div className="em-topbar__actions">
          <button type="button" className={`em-icon-btn em-side-toggle${mission ? " em-side-toggle--dot" : ""}`} onClick={() => setSideOpen((v) => !v)} title="Missions and hints"><IconFlag /></button>
          <button type="button" className="em-icon-btn" onClick={onOpenBook} title="Discovery Book"><IconBook /></button>
          <button type="button" className="em-icon-btn" onClick={onOpenSettings} title="Settings"><IconSettings /></button>
        </div>
      </div>

      <div className="em-workspace__body">
        <aside className="em-workspace__library">
          <LibraryPanel
            discoveredIds={discoveredIds}
            favorites={favorites}
            recentIds={recentIds}
            pickedId={pickedLib}
            highlightIds={hintIds}
            onToggleFavorite={onToggleFavorite}
            onSpawnPointerDown={startSpawnDrag}
          />
        </aside>

        <main className="em-workspace__stage">
          <WorkspaceCanvas
            ref={canvasRef}
            tokens={tokens}
            discovered={discovered}
            eras={eras}
            pickedUid={picked?.kind === "ws" ? picked.uid : null}
            picking={Boolean(picked)}
            onMove={onMove}
            onCombine={onCombine}
            onRemove={onRemove}
            onTapToken={onTapToken}
            onTapCanvas={onTapCanvas}
            bursts={bursts}
            onBurstDone={onBurstDone}
            quality={settings.graphics}
            particles={settings.particles}
            shakeUids={shakeUids}
            limitReached={limitReached}
          />
          {picked && (
            <div className="em-picked-bar">
              <ElementToken elementId={picked.kind === "lib" ? picked.id : tokens.find((t) => t.uid === picked.uid)?.elementId} variant="chip" />
              <span>{picked.kind === "lib" ? "Tap another element to merge, or tap the world to place it." : "Tap another element to merge."}</span>
            </div>
          )}
          {tutorial < 2 && (
            <div className="em-coach" role="note">
              <p>{COACH[tutorial]}</p>
              {tutorial === 1 && <button type="button" className="em-btn em-btn--primary em-btn--sm" onClick={onFinishTutorial}>Got it</button>}
            </div>
          )}
          <div className="em-workspace__toolbar">
            <button type="button" className="em-btn em-btn--ghost em-btn--sm" onClick={handleClear}>{confirmClear ? "Tap again to confirm" : "Clear"}</button>
          </div>
        </main>

        <aside className="em-workspace__side">
          <div className="em-side-tabs">
            <button type="button" className={`em-chip${sideTab === "missions" ? " em-chip--active" : ""}`} onClick={() => setSideTab("missions")}>Missions</button>
            <button type="button" className={`em-chip${sideTab === "hint" ? " em-chip--active" : ""}`} onClick={() => setSideTab("hint")}>Hint</button>
          </div>
          <MissionPanel discovered={discovered} eras={eras} mission={mission} onOpenEras={onOpenEras} />
          <HintBox hint={hint} insight={insight} onRequestHint={onRequestHint} />
        </aside>
      </div>

      <div ref={ghostRef} className="em-spawn-ghost" style={{ display: "none" }}>
        {ghostEl && <ElementToken elementId={ghostEl.id} variant="ghost" />}
      </div>
    </div>
  );
}

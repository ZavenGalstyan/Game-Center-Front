/**
 * Cozy Cleanup — Main Menu. The finished, tidy version of the first room
 * (the same illustrated 2.5D stage the gameplay uses — see
 * components/BeforeAfter.jsx `Snapshot`) sits behind a small floating
 * panel. Pure DOM/SVG, no WebGL, so the menu is instant and costs nothing.
 */
import { useCallback, useState } from "react";
import { Snapshot } from "../components/BeforeAfter.jsx";
import { getRoom, TOTAL_LEVELS } from "../data/rooms.js";
import { sfx } from "../engine/sound.js";
import "./MainMenu3D.css";

export default function MainMenu({ state, soundEnabled, onPlay, onRooms, onCollection, onStatistics, onSettings }) {
  const room = getRoom(1);
  // All levels are unlocked (by request), so `unlockedLevel` alone no longer
  // means "next room to play" — Play should still resume at the first room
  // that isn't finished yet, not jump straight to the last one.
  let bestNext = 1;
  for (let id = 1; id <= TOTAL_LEVELS; id++) {
    if (!state.rooms[id]?.completed) { bestNext = id; break; }
    bestNext = id;
  }
  const [leaving, setLeaving] = useState(false);

  const go = (fn) => () => { if (leaving) return; sfx.ui(soundEnabled); fn(); };

  const startPlay = useCallback(() => {
    if (leaving) return;
    sfx.ui(soundEnabled);
    setLeaving(true);
    setTimeout(() => onPlay(bestNext), 480);
  }, [leaving, soundEnabled, onPlay, bestNext]);

  return (
    <div className={`cc3d-menu${leaving ? " cc3d-menu--leaving" : ""}`}>
      <div className="cc3d-menu__canvas cc-menu-room" aria-hidden="true">
        <div className="cc-menu-room__frame">
          <Snapshot room={room} before={false} />
        </div>
      </div>

      <div className="cc3d-menu__vignette" aria-hidden="true" />

      <div className="cc3d-menu__panel">
        <h1 className="cc3d-menu__title">Cozy Cleanup</h1>
        <p className="cc3d-menu__subtitle">CLEAN &bull; ORGANIZE &bull; RELAX</p>

        <button type="button" className="cc3d-menu__play" onClick={startPlay}>
          Play
        </button>

        <div className="cc3d-menu__grid">
          <button type="button" className="cc3d-menu__btn" onClick={go(onRooms)}>Rooms</button>
          <button type="button" className="cc3d-menu__btn" onClick={go(onCollection)}>Collection</button>
          <button type="button" className="cc3d-menu__btn" onClick={go(onStatistics)}>Statistics</button>
          <button type="button" className="cc3d-menu__btn" onClick={go(onSettings)}>Settings</button>
        </div>
      </div>
    </div>
  );
}

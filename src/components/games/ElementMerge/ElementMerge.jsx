/**
 * Element Merge — World Evolution. Combine elements to discover new ones;
 * every key discovery visibly evolves a miniature isometric world, and
 * era missions (data/eras.js) unlock the next stage of history:
 * Beginning -> Life -> Civilization -> Technology -> Space.
 *
 * Rendered inside the one shared <GamePlayer> window (registered by name in
 * src/components/games/registry.js). Screens are internal state:
 *
 *   menu | workspace | book | eras | achievements | stats | settings
 *
 * All progression lives in localStorage under `element-merge-progress`
 * (utils/storage.js). Eras, missions and Insight are DERIVED from the
 * discovered set (+ `insightSpent`), so older saves upgrade in place.
 *
 * `restartSignal` (the GamePlayer Restart counter) clears the CURRENT
 * workspace arrangement only — discoveries are never touched. `muted`
 * overrides the in-game sound/music settings without overwriting them.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./ElementMerge.css";

import MainMenu from "./screens/MainMenu.jsx";
import Workspace from "./screens/Workspace.jsx";
import DiscoveryBook from "./screens/DiscoveryBook.jsx";
import Eras from "./screens/Eras.jsx";
import Achievements from "./screens/Achievements.jsx";
import Statistics from "./screens/Statistics.jsx";
import Settings from "./screens/Settings.jsx";
import DiscoveryReveal from "./components/DiscoveryReveal.jsx";
import { EraOverlay, FinaleOverlay, Toasts } from "./components/Celebrations.jsx";

import { ELEMENTS, getElement, STARTER_IDS } from "./data/elements.js";
import { recipeKey } from "./data/recipes.js";
import { ACHIEVEMENTS } from "./data/achievements.js";
import { ERAS, MISSIONS, eraIndexOf, missionProgress, unlockedEraCount, activeMission, allMissionsDone } from "./data/eras.js";
import { combine } from "./engine/discoveryEngine.js";
import { getHint } from "./engine/hints.js";
import { FEATURES, activeFeatures } from "./components/WorldView.jsx";
import { loadState, saveState, resetAllProgress } from "./utils/storage.js";
import { sfx, Music } from "./utils/sound.js";

const WORKSPACE_CAP = 30;
const BASE_INSIGHT = 3;
const RARE_IDS = ELEMENTS.filter((e) => e.rare).map((e) => e.id);
let uidCounter = 0;
const nextUid = () => `t${Date.now().toString(36)}${(uidCounter++).toString(36)}`;

function updateRecent(recent, elementId) {
  return [elementId, ...recent.filter((id) => id !== elementId)].slice(0, 16);
}

/** Everything progression-related that derives from the discovered set. */
export function deriveProgress(discoveredIds) {
  const discovered = new Set(discoveredIds);
  const chapterCounts = {};
  for (const id of discoveredIds) {
    const el = getElement(id);
    if (el) chapterCounts[el.chapter] = (chapterCounts[el.chapter] || 0) + 1;
  }
  const eras = unlockedEraCount(discovered);
  const missionsDone = MISSIONS.filter((m) => missionProgress(m, discovered).done);
  const rareCount = RARE_IDS.filter((id) => discovered.has(id)).length;
  const allMissions = missionsDone.length === MISSIONS.length;
  const stats = {
    discovered, discoveredCount: discoveredIds.length, chapterCounts, totalCount: ELEMENTS.length,
    eras, rareCount, rareTotal: RARE_IDS.length, allMissions,
  };
  const achievements = ACHIEVEMENTS.filter((a) => a.check(stats)).map((a) => a.id);
  const insightEarned = BASE_INSIGHT
    + missionsDone.reduce((n, m) => n + m.reward, 0)
    + ACHIEVEMENTS.filter((a) => achievements.includes(a.id)).reduce((n, a) => n + (a.reward ?? 1), 0)
    + rareCount * 2;
  return { discovered, eras, missionsDone: missionsDone.map((m) => m.id), achievements, rareCount, allMissions, insightEarned, features: activeFeatures(discovered) };
}

function persist(state) {
  saveState(state.settings.autoSaveWorkspace ? state : { ...state, workspace: [] });
}

const STARTER_LAYOUT = [[0.3, 0.3], [0.7, 0.3], [0.3, 0.72], [0.7, 0.72]];

export default function ElementMerge({ restartSignal = 0, muted = false }) {
  const [state, setState] = useState(() => {
    const s = loadState();
    // First launch: the four elements wait on the empty world.
    if (s.tutorial === 0 && s.workspace.length === 0) {
      s.workspace = STARTER_IDS.map((id, i) => ({ uid: nextUid(), elementId: id, x: STARTER_LAYOUT[i][0], y: STARTER_LAYOUT[i][1] }));
    }
    return s;
  });
  const [screen, setScreen] = useState("menu");
  const [reveal, setReveal] = useState(null); // { elementId, discoveryNumber }
  const revealQueue = useRef([]);
  const revealRef = useRef(null);
  const [bursts, setBursts] = useState([]);
  const [shakeUids, setShakeUids] = useState(new Set());
  const [limitReached, setLimitReached] = useState(false);
  const [hint, setHint] = useState(null);
  const [picked, setPicked] = useState(null); // { kind: "lib", id } | { kind: "ws", uid }
  const [toasts, setToasts] = useState([]);
  const [eraOverlay, setEraOverlay] = useState(null); // era index
  const [finale, setFinale] = useState(false);
  const hintStreak = useRef(0);
  const hintSeed = useRef(0);
  const settingsBack = useRef("menu");

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => { persist(state); }, [state]);

  const progress = useMemo(() => deriveProgress(state.discovered), [state.discovered]);
  const insight = Math.max(0, progress.insightEarned - state.insightSpent);
  const mission = useMemo(() => activeMission(progress.discovered), [progress]);

  const soundOn = state.settings.sound && !muted;
  const musicOn = state.settings.music && !muted;

  const musicRef = useRef(null);
  useEffect(() => {
    const wantsMusic = musicOn && ["menu", "workspace"].includes(screen);
    if (wantsMusic && !musicRef.current) musicRef.current = new Music(true);
    else if (musicRef.current) musicRef.current.setEnabled(wantsMusic);
  }, [musicOn, screen]);
  useEffect(() => () => musicRef.current?.dispose(), []);

  /* --------------------------------------------------------- play time */
  useEffect(() => {
    const iv = setInterval(() => {
      if (document.hidden) return;
      setState((s) => ({ ...s, statistics: { ...s.statistics, playTimeMs: s.statistics.playTimeMs + 30000 } }));
    }, 30000);
    return () => clearInterval(iv);
  }, []);

  /* ----------------------------------------------------- GamePlayer Restart */
  const lastRestart = useRef(restartSignal);
  useEffect(() => {
    if (restartSignal === lastRestart.current) return;
    lastRestart.current = restartSignal;
    if (screen === "workspace") { setState((s) => ({ ...s, workspace: [] })); setPicked(null); }
  }, [restartSignal, screen]);

  const go = useCallback((next) => { setPicked(null); setScreen(next); }, []);

  /* --------------------------------------------------------- fx helpers */
  const pushBurst = useCallback((xPct, yPct, kind, family) => {
    const id = nextUid();
    setBursts((b) => [...b.slice(-5), { id, x: xPct, y: yPct, kind, family }]);
  }, []);
  const removeBurst = useCallback((id) => setBursts((b) => b.filter((x) => x.id !== id)), []);

  const pulseShake = useCallback((uids) => {
    setShakeUids(new Set(uids));
    setTimeout(() => setShakeUids(new Set()), 320);
  }, []);

  const flashLimit = useCallback(() => {
    setLimitReached(true);
    setTimeout(() => setLimitReached(false), 1800);
  }, []);

  const pushToast = useCallback((toast) => {
    const id = nextUid();
    setToasts((t) => [...t.slice(-2), { id, ...toast }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), toast.ms || 3200);
  }, []);

  /* --------------------------------------------------------- workspace ops */
  const spawnToken = useCallback((elementId, x, y) => {
    const s = stateRef.current;
    if (s.workspace.length >= WORKSPACE_CAP) { flashLimit(); return; }
    setState({ ...s, workspace: [...s.workspace, { uid: nextUid(), elementId, x, y }], recent: updateRecent(s.recent, elementId) });
    sfx.dropOnTarget(soundOn);
  }, [soundOn, flashLimit]);

  const moveToken = useCallback((uid, x, y) => {
    const s = stateRef.current;
    setState({ ...s, workspace: s.workspace.map((t) => (t.uid === uid ? { ...t, x, y } : t)) });
  }, []);

  const removeToken = useCallback((uid) => {
    const s = stateRef.current;
    setState({ ...s, workspace: s.workspace.filter((t) => t.uid !== uid) });
    sfx.trash(soundOn);
  }, [soundOn]);

  const clearWorkspace = useCallback(() => {
    setState((s) => ({ ...s, workspace: [] }));
    setPicked(null);
  }, []);

  /** Celebrate whatever the new discovery set unlocked. */
  const announce = useCallback((before, after, resultId) => {
    for (const m of MISSIONS) {
      if (after.missionsDone.includes(m.id) && !before.missionsDone.includes(m.id)) {
        pushToast({ kind: "mission", title: "Mission complete", text: m.name, reward: m.reward });
        sfx.mission(soundOn);
      }
    }
    for (const a of ACHIEVEMENTS) {
      if (after.achievements.includes(a.id) && !before.achievements.includes(a.id)) {
        pushToast({ kind: "achievement", title: "Achievement", text: a.name, reward: a.reward ?? 1 });
      }
    }
    for (const f of FEATURES) {
      if (after.features.has(f.key) && !before.features.has(f.key)) {
        pushToast({ kind: "world", title: "Your world evolved", text: f.label });
      }
    }
    if (getElement(resultId)?.rare) sfx.rare(soundOn);
  }, [pushToast, soundOn]);

  /**
   * Shared resolver for every way of combining (drag token onto token, drop
   * a library element onto a token, tap + tap). `removeUids` are workspace
   * tokens consumed on success. Commits exactly one state update.
   */
  const resolveCombine = useCallback((elementIdA, elementIdB, removeUids, midXNorm, midYNorm, onFail) => {
    const s = stateRef.current;
    const midX = midXNorm * 100;
    const midY = midYNorm * 100;

    const statistics = { ...s.statistics, totalCombinations: s.statistics.totalCombinations + 1 };
    statistics.elementUsage = { ...statistics.elementUsage };
    statistics.elementUsage[elementIdA] = (statistics.elementUsage[elementIdA] || 0) + 1;
    statistics.elementUsage[elementIdB] = (statistics.elementUsage[elementIdB] || 0) + 1;

    const result = combine(elementIdA, elementIdB);
    const before = deriveProgress(s.discovered);

    // A real recipe whose result belongs to an era the world hasn't reached.
    if (result.ok && !s.discovered.includes(result.resultId) && eraIndexOf(result.resultId) >= before.eras) {
      const era = ERAS[eraIndexOf(result.resultId)];
      setState({ ...s, statistics });
      pushBurst(midX, midY, "sealed", null);
      pulseShake(removeUids);
      sfx.sealed(soundOn);
      pushToast({ kind: "sealed", title: "Sealed reaction", text: `Something stirs… it needs the ${era.name} era.`, ms: 3600 });
      return;
    }

    if (!result.ok) {
      statistics.failedCombinations += 1;
      setState({ ...s, statistics });
      pushBurst(midX, midY, "fail", null);
      pulseShake(removeUids);
      sfx.noReaction(soundOn);
      onFail?.();
      return;
    }

    statistics.successfulCombinations += 1;
    const key = recipeKey(elementIdA, elementIdB);
    const alreadyFoundPair = s.discoveredRecipes.includes(key);
    const discoveredRecipes = alreadyFoundPair ? s.discoveredRecipes : [...s.discoveredRecipes, key];
    if (!alreadyFoundPair) statistics.uniqueRecipesFound += 1;

    const isNew = !s.discovered.includes(result.resultId);
    const discovered = isNew ? [...s.discovered, result.resultId] : s.discovered;
    if (isNew) statistics.totalDiscoveries += 1;

    const removeSet = new Set(removeUids);
    const workspace = s.workspace
      .filter((t) => !removeSet.has(t.uid))
      .concat([{ uid: nextUid(), elementId: result.resultId, x: midXNorm, y: midYNorm }])
      .slice(-WORKSPACE_CAP);

    const tutorial = s.tutorial === 0 ? 1 : s.tutorial;
    setState({ ...s, statistics, discoveredRecipes, discovered, workspace, recent: updateRecent(s.recent, result.resultId), tutorial });

    const resultEl = getElement(result.resultId);
    pushBurst(midX, midY, isNew ? (resultEl.rare ? "rare" : "discover") : "success", resultEl.family);
    sfx.reactionFamily(soundOn, resultEl.family);
    hintStreak.current = 0;
    setHint(null);

    if (isNew) {
      sfx.newDiscovery(soundOn);
      revealQueue.current.push({ elementId: result.resultId, discoveryNumber: discovered.length - STARTER_IDS.length });
      if (!revealRef.current) { revealRef.current = revealQueue.current.shift(); setReveal(revealRef.current); }
      announce(before, deriveProgress(discovered), result.resultId);
    } else {
      sfx.knownDiscovery(soundOn);
    }
  }, [soundOn, pushBurst, pulseShake, pushToast, announce]);

  const combineTokens = useCallback((uidA, uidB) => {
    const s = stateRef.current;
    const a = s.workspace.find((t) => t.uid === uidA);
    const b = s.workspace.find((t) => t.uid === uidB);
    if (!a || !b) return;
    resolveCombine(a.elementId, b.elementId, [uidA, uidB], (a.x + b.x) / 2, (a.y + b.y) / 2);
  }, [resolveCombine]);

  /** Library/Recent element dropped directly onto an existing workspace token. */
  const spawnCombine = useCallback((elementId, targetUid, x, y) => {
    const target = stateRef.current.workspace.find((t) => t.uid === targetUid);
    if (!target) { spawnToken(elementId, x, y); return; }
    resolveCombine(elementId, target.elementId, [targetUid], target.x, target.y, () => spawnToken(elementId, x, y));
  }, [resolveCombine, spawnToken]);

  /* ---------------------------------------------------- tap-to-combine */
  const pickedRef = useRef(null);
  pickedRef.current = picked;
  const pick = useCallback((p) => { pickedRef.current = p; setPicked(p); }, []);

  const tapLibrary = useCallback((id) => {
    const p = pickedRef.current;
    pick(p ? null : { kind: "lib", id });
    if (!p) { sfx.pickUp(soundOn); return; }
    if (p.kind === "lib") {
      resolveCombine(p.id, id, [], 0.42 + Math.random() * 0.16, 0.42 + Math.random() * 0.16);
    } else {
      const t = stateRef.current.workspace.find((w) => w.uid === p.uid);
      if (t) resolveCombine(id, t.elementId, [t.uid], t.x, t.y);
    }
  }, [resolveCombine, soundOn, pick]);

  const tapToken = useCallback((uid) => {
    const p = pickedRef.current;
    pick(p ? null : { kind: "ws", uid });
    if (!p) { sfx.pickUp(soundOn); return; }
    if (p.kind === "ws") {
      if (p.uid !== uid) combineTokens(p.uid, uid);
      return;
    }
    const t = stateRef.current.workspace.find((w) => w.uid === uid);
    if (t) resolveCombine(p.id, t.elementId, [uid], t.x, t.y);
  }, [combineTokens, resolveCombine, soundOn, pick]);

  const tapCanvas = useCallback((x, y) => {
    const p = pickedRef.current;
    pick(null);
    if (p?.kind === "lib") spawnToken(p.id, x, y);
  }, [spawnToken, pick]);

  const dismissReveal = useCallback(() => {
    revealRef.current = revealQueue.current.length ? revealQueue.current.shift() : null;
    setReveal(revealRef.current);
  }, []);

  const toggleFavorite = useCallback((elementId) => {
    const s = stateRef.current;
    const on = s.favorites.includes(elementId);
    setState({ ...s, favorites: on ? s.favorites.filter((id) => id !== elementId) : [...s.favorites, elementId] });
  }, []);

  /* --------------------------------------------------------- hints */
  const requestHint = useCallback(() => {
    const s = stateRef.current;
    const p = deriveProgress(s.discovered);
    const available = Math.max(0, p.insightEarned - s.insightSpent);
    if (hintStreak.current >= 3) { hintStreak.current = 0; hintSeed.current += 1; }
    const want = Math.min(3, hintStreak.current + 1);
    const level = want === 3 && available < 1 ? 2 : want;
    hintStreak.current = level;
    const m = activeMission(p.discovered);
    const targets = m ? m.targets.filter((t) => !p.discovered.has(t)) : [];
    const h = getHint(s.discovered, level, { eras: p.eras, targets, seed: hintSeed.current });
    setHint(h ? { ...h, noInsight: want === 3 && available < 1 } : { level: 0, text: "Nothing left to discover in the unlocked eras." });
    setState((prev) => ({
      ...prev,
      insightSpent: prev.insightSpent + (h && level === 3 ? 1 : 0),
      statistics: { ...prev.statistics, hintsUsed: prev.statistics.hintsUsed + 1 },
    }));
    sfx.ui(soundOn);
  }, [soundOn]);

  /* --------------------------------------------------------- celebrations */
  // Era unlocks and the finale are derived, so they also fire correctly
  // after a load; `seenEras` / `worldDone` make each play exactly once.
  useEffect(() => {
    if (progress.eras > state.seenEras && eraOverlay === null) {
      setEraOverlay(progress.eras - 1);
      sfx.era(soundOn);
    }
  }, [progress.eras, state.seenEras, eraOverlay, soundOn]);

  const closeEra = useCallback(() => {
    setState((s) => ({ ...s, seenEras: Math.max(s.seenEras, (eraOverlay ?? 0) + 1) }));
    setEraOverlay(null);
  }, [eraOverlay]);

  useEffect(() => {
    if (progress.allMissions && !state.worldDone && eraOverlay === null && !finale) {
      setFinale(true);
      sfx.milestone(soundOn);
    }
  }, [progress.allMissions, state.worldDone, eraOverlay, finale, soundOn]);

  const closeFinale = useCallback(() => {
    setState((s) => ({ ...s, worldDone: true }));
    setFinale(false);
  }, []);

  const finishTutorial = useCallback(() => setState((s) => ({ ...s, tutorial: 2 })), []);

  /* --------------------------------------------------------- settings */
  const changeSettings = useCallback((next) => setState((s) => ({ ...s, settings: next })), []);
  const resetProgress = useCallback(() => {
    const fresh = resetAllProgress();
    fresh.workspace = STARTER_IDS.map((id, i) => ({ uid: nextUid(), elementId: id, x: STARTER_LAYOUT[i][0], y: STARTER_LAYOUT[i][1] }));
    setState(fresh);
    setHint(null);
    setScreen("menu");
  }, []);

  const openSettings = useCallback(() => { settingsBack.current = screen; go("settings"); }, [screen, go]);

  // Auto-dismiss reveals instantly when the player has turned discovery animation off.
  useEffect(() => {
    if (reveal && !state.settings.discoveryAnimation) dismissReveal();
  }, [reveal, state.settings.discoveryAnimation, dismissReveal]);

  // Esc cancels a tap selection.
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setPicked(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Test hook (`?emtest=1`): lets the browser QA drive real game actions.
  useEffect(() => {
    if (typeof window === "undefined" || !/[?&]emtest=1/.test(window.location.search)) return undefined;
    window.__em = {
      state: () => stateRef.current,
      progress: () => deriveProgress(stateRef.current.discovered),
      combine: (a, b) => resolveCombine(a, b, [], 0.5, 0.5),
      go: (s) => setScreen(s),
      setDiscovered: (ids) => setState((s) => ({ ...s, discovered: [...new Set([...STARTER_IDS, ...ids])] })),
    };
    return () => { delete window.__em; };
  }, [resolveCombine]);

  const discoveredCount = state.discovered.length;
  const totalCount = ELEMENTS.length;

  return (
    <div className="em" data-quality={state.settings.graphics} data-motion={state.settings.reducedMotion ? "reduced" : "full"}>
      <div className="em__screen">
        {screen === "menu" && (
          <MainMenu
            discovered={progress.discovered}
            eras={progress.eras}
            discoveredCount={discoveredCount}
            totalCount={totalCount}
            missionsDone={progress.missionsDone.length}
            fresh={discoveredCount <= STARTER_IDS.length}
            onPlay={() => go("workspace")}
            onBook={() => go("book")}
            onEras={() => go("eras")}
            onAchievements={() => go("achievements")}
            onStats={() => go("stats")}
            onSettings={openSettings}
          />
        )}

        {screen === "workspace" && (
          <Workspace
            tokens={state.workspace}
            discovered={progress.discovered}
            discoveredIds={state.discovered}
            favorites={state.favorites}
            recentIds={state.recent}
            discoveredCount={discoveredCount}
            totalCount={totalCount}
            eras={progress.eras}
            mission={mission}
            insight={insight}
            picked={picked}
            tutorial={state.tutorial}
            onFinishTutorial={finishTutorial}
            onSpawn={spawnToken}
            onSpawnCombine={spawnCombine}
            onMove={moveToken}
            onCombine={combineTokens}
            onRemove={removeToken}
            onTapLibrary={tapLibrary}
            onTapToken={tapToken}
            onTapCanvas={tapCanvas}
            onToggleFavorite={toggleFavorite}
            onClearWorkspace={clearWorkspace}
            bursts={bursts}
            onBurstDone={removeBurst}
            settings={state.settings}
            limitReached={limitReached}
            shakeUids={shakeUids}
            hint={hint}
            onRequestHint={requestHint}
            onOpenMenu={() => go("menu")}
            onOpenBook={() => go("book")}
            onOpenEras={() => go("eras")}
            onOpenSettings={openSettings}
          />
        )}

        {screen === "book" && <DiscoveryBook discoveredIds={state.discovered} discoveredRecipeKeys={state.discoveredRecipes} eras={progress.eras} onBack={() => go("menu")} />}
        {screen === "eras" && <Eras discovered={progress.discovered} eras={progress.eras} insight={insight} onPlay={() => go("workspace")} onBack={() => go("menu")} />}
        {screen === "achievements" && <Achievements earnedIds={progress.achievements} onBack={() => go("menu")} />}
        {screen === "stats" && <Statistics statistics={state.statistics} discoveredIds={state.discovered} onBack={() => go("menu")} />}
        {screen === "settings" && (
          <Settings settings={state.settings} muted={muted} onChangeSettings={changeSettings} onResetProgress={resetProgress} onBack={() => go(settingsBack.current || "menu")} />
        )}
      </div>

      <Toasts toasts={toasts} />

      {reveal && state.settings.discoveryAnimation && eraOverlay === null && (
        <DiscoveryReveal elementId={reveal.elementId} discoveryNumber={reveal.discoveryNumber} onContinue={dismissReveal} />
      )}
      {eraOverlay !== null && <EraOverlay eraIndex={eraOverlay} discovered={progress.discovered} onContinue={closeEra} />}
      {finale && eraOverlay === null && !reveal && (
        <FinaleOverlay discovered={progress.discovered} discoveredCount={discoveredCount} totalCount={totalCount} rareCount={progress.rareCount} rareTotal={RARE_IDS.length} onContinue={closeFinale} />
      )}
    </div>
  );
}

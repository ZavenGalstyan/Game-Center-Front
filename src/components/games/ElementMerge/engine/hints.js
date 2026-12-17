/**
 * Element Merge — progressive, non-spoiling, contextual hint engine. Never
 * suggests a recipe requiring an element the player hasn't unlocked, nor one
 * whose result sits in a locked era. Prefers the next step toward the
 * active mission's targets, so a hint always moves the world forward.
 */
import { getElement } from "../data/elements.js";
import { eraIndexOf } from "../data/eras.js";
import { nextReachable, simulateReachable } from "./discoveryEngine.js";

const FAMILY_FLAVOR = {
  energy: "something warm or powerful",
  fluid: "something wet or related to the sky",
  mineral: "something solid, like earth or stone",
  air: "something airy or related to the sky",
  organic: "something green and growing",
  creature: "something alive",
  human: "something related to people",
  mechanical: "something built or mechanical",
  cosmic: "something related to space",
};

function flavorFor(id) {
  const el = getElement(id);
  return FAMILY_FLAVOR[el?.family] || "something nearby";
}

/** Undiscovered elements on the shortest known route to any of `targets`. */
function neededFor(unlockedIds, targets, allow) {
  const { discoveredVia } = simulateReachable(unlockedIds, allow);
  const have = new Set(unlockedIds);
  const need = new Set();
  const visit = (id) => {
    if (have.has(id) || need.has(id)) return;
    need.add(id);
    const via = discoveredVia.get(id);
    if (via) { visit(via[0]); visit(via[1]); }
  };
  targets.forEach(visit);
  return need;
}

/**
 * level: 1 (vague flavor text) | 2 (one input + the result) | 3 (both inputs, hidden result)
 * opts: { eras: unlocked era count, targets: active mission targets, seed }
 */
export function getHint(unlockedIds, level = 1, opts = {}) {
  const { eras = 5, targets = [], seed = 0 } = opts;
  const allow = (id) => eraIndexOf(id) < eras;
  const candidates = nextReachable(unlockedIds, allow);
  if (!candidates.length) return null;
  let pool = candidates;
  let forMission = false;
  if (targets.length) {
    const need = neededFor(unlockedIds, targets, allow);
    const towards = candidates.filter((c) => need.has(c.result));
    if (towards.length) { pool = towards; forMission = true; }
  }
  const { a, b, result } = pool[seed % pool.length];
  const resultEl = getElement(result);
  const base = { a, b, resultId: result, forMission };

  if (level >= 3) return { ...base, level: 3, text: `${getElement(a).name} + ${getElement(b).name} = ?` };
  if (level === 2) return { ...base, level: 2, revealA: true, text: `${getElement(a).name} + ??? = ${resultEl.name}` };
  return { ...base, level: 1, text: `Try combining ${getElement(a).name} with ${flavorFor(b)}.` };
}

/**
 * Element Merge — World Evolution eras and missions.
 *
 * The 8 content chapters (data/chapters.js) group into 5 eras. An era is
 * playable once every mission of the era before it is complete; a recipe
 * whose RESULT belongs to a locked era is "sealed" (the pair is recognised
 * but nothing is created yet). engine/validate.mjs proves every mission is
 * solvable using only elements of its own era and earlier ones.
 *
 * Everything here is derived from the discovered set — nothing about eras
 * or missions is stored, so old saves upgrade automatically: an era that
 * already holds a discovered element is treated as unlocked.
 */
import { getElement } from "./elements.js";

export const ERAS = [
  { id: "beginning", n: 1, name: "Beginning", blurb: "Raw forces shape an empty world.", chapters: ["primal", "world"], color: "#f59e0b" },
  { id: "life", n: 2, name: "Life", blurb: "Green land and the first creatures.", chapters: ["nature", "life"], color: "#22c55e" },
  { id: "civilization", n: 3, name: "Civilization", blurb: "Shelter, farms, trade and cities.", chapters: ["civilization"], color: "#e879f9" },
  { id: "technology", n: 4, name: "Technology", blurb: "Machines, power and the digital age.", chapters: ["industry", "technology"], color: "#38bdf8" },
  { id: "space", n: 5, name: "Space", blurb: "Reach the stars and beyond.", chapters: ["cosmos"], color: "#a78bfa" },
];

const CHAPTER_ERA = {};
ERAS.forEach((e, i) => e.chapters.forEach((c) => { CHAPTER_ERA[c] = i; }));

/** Era index (0..4) an element belongs to. */
export function eraIndexOf(id) {
  const el = getElement(id);
  return el ? CHAPTER_ERA[el.chapter] ?? 0 : 0;
}

/** Each mission: discover every target. `reward` = Insight points. */
export const MISSIONS = [
  { id: "b1", era: 0, name: "Spark of Creation", desc: "Make the first reactions.", targets: ["steam", "lava", "energy"], reward: 1 },
  { id: "b2", era: 0, name: "Shape the Land", desc: "Raise stone, mountains and fire.", targets: ["stone", "mountain", "volcano"], reward: 1 },
  { id: "b3", era: 0, name: "Fill the Oceans", desc: "Give the world its waters.", targets: ["ocean", "lake", "river"], reward: 2 },

  { id: "l1", era: 1, name: "First Green", desc: "Cover the land with plants.", targets: ["plant", "tree", "forest"], reward: 1 },
  { id: "l2", era: 1, name: "Spark of Life", desc: "Bring the first creatures to life.", targets: ["life", "fish", "bird"], reward: 1 },
  { id: "l3", era: 1, name: "Wild Kingdom", desc: "Animals roam — and someone new arrives.", targets: ["animal", "human"], reward: 2 },

  { id: "c1", era: 2, name: "Shelter", desc: "Tools, homes and the first village.", targets: ["tool", "house", "village"], reward: 1 },
  { id: "c2", era: 2, name: "Harvest and Sea", desc: "Feed the village and sail the coast.", targets: ["farm", "bread", "boat"], reward: 1 },
  { id: "c3", era: 2, name: "Rise of Cities", desc: "Write it down and build big.", targets: ["book", "city"], reward: 2 },

  { id: "t1", era: 3, name: "Industrial Revolution", desc: "Factories, rails and roads.", targets: ["factory", "train", "car"], reward: 1 },
  { id: "t2", era: 3, name: "Power Grid", desc: "Light up the city.", targets: ["electricity", "lightbulb"], reward: 1 },
  { id: "t3", era: 3, name: "Digital Age", desc: "Connect everything.", targets: ["computer", "internet", "robot"], reward: 2 },

  { id: "s1", era: 4, name: "Look Up", desc: "Find the lights of the sky.", targets: ["star", "sun", "moon"], reward: 1 },
  { id: "s2", era: 4, name: "Liftoff", desc: "Leave the world behind.", targets: ["rocket", "astronaut", "satellite"], reward: 1 },
  { id: "s3", era: 4, name: "Beyond the Stars", desc: "Planets, galaxies, everything.", targets: ["planet", "galaxy", "universe"], reward: 2 },
];

export const missionsOfEra = (i) => MISSIONS.filter((m) => m.era === i);

export function missionProgress(m, discoveredSet) {
  const found = m.targets.filter((t) => discoveredSet.has(t)).length;
  return { found, total: m.targets.length, done: found === m.targets.length };
}

/** Number of unlocked eras (1..5). */
export function unlockedEraCount(discoveredSet) {
  let highestHeld = 0;
  for (const id of discoveredSet) highestHeld = Math.max(highestHeld, eraIndexOf(id));
  let n = 1;
  while (n < ERAS.length && missionsOfEra(n - 1).every((m) => missionProgress(m, discoveredSet).done)) n++;
  return Math.max(n, highestHeld + 1);
}

/** The first unfinished mission in the unlocked eras, or null when all are done. */
export function activeMission(discoveredSet) {
  const eras = unlockedEraCount(discoveredSet);
  return MISSIONS.find((m) => m.era < eras && !missionProgress(m, discoveredSet).done) || null;
}

export function allMissionsDone(discoveredSet) {
  return MISSIONS.every((m) => missionProgress(m, discoveredSet).done);
}

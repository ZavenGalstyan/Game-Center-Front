/**
 * Element Merge — lightweight, game-local achievements. No platform hooks.
 * Each `check(stats)` runs against the discovered set + derived era/mission
 * counts (see ElementMerge.jsx computeEarnedAchievementIds) and returns true
 * once earned. `reward` is Insight (spent on full hints); default 1.
 */
export const ACHIEVEMENTS = [
  { id: "ten", name: "Curious Mind", desc: "Discover 10 elements.", check: (s) => s.discoveredCount >= 10 },
  {
    id: "first_reaction",
    name: "First Reaction",
    desc: "Discover your first new element.",
    check: (s) => s.discoveredCount >= 1,
  },
  {
    id: "elementalist",
    name: "Elementalist",
    desc: "Discover 25 elements.",
    check: (s) => s.discoveredCount >= 25,
  },
  { id: "fifty", name: "World Builder", desc: "Discover 50 elements.", check: (s) => s.discoveredCount >= 50 },
  {
    id: "naturalist",
    name: "Naturalist",
    desc: "Discover 15 Nature elements.",
    check: (s) => (s.chapterCounts.nature || 0) >= 15,
  },
  {
    id: "its_alive",
    name: "It's Alive",
    desc: "Discover Life.",
    check: (s) => s.discovered.has("life"),
  },
  {
    id: "builder",
    name: "Builder",
    desc: "Discover House.",
    check: (s) => s.discovered.has("house"),
  },
  {
    id: "power_on",
    name: "Power On",
    desc: "Discover Electricity.",
    check: (s) => s.discovered.has("electricity"),
  },
  {
    id: "digital_age",
    name: "Digital Age",
    desc: "Discover Computer.",
    check: (s) => s.discovered.has("computer"),
  },
  {
    id: "to_the_stars",
    name: "To the Stars",
    desc: "Discover Rocket.",
    check: (s) => s.discovered.has("rocket"),
  },
  {
    id: "cosmic_mind",
    name: "Cosmic Mind",
    desc: "Discover 100 elements.",
    check: (s) => s.discoveredCount >= 100,
  },
  { id: "one_fifty", name: "Living Encyclopedia", desc: "Discover 150 elements.", check: (s) => s.discoveredCount >= 150 },
  { id: "two_hundred", name: "Architect of Worlds", desc: "Discover 200 elements.", check: (s) => s.discoveredCount >= 200 },
  { id: "era_life", name: "Era of Life", desc: "Unlock the Life era.", check: (s) => s.eras >= 2 },
  { id: "era_civ", name: "Era of Civilization", desc: "Unlock the Civilization era.", check: (s) => s.eras >= 3 },
  { id: "era_tech", name: "Era of Technology", desc: "Unlock the Technology era.", check: (s) => s.eras >= 4 },
  { id: "era_space", name: "Era of Space", desc: "Unlock the Space era.", check: (s) => s.eras >= 5 },
  { id: "rare_one", name: "Lucky Find", desc: "Discover a rare element.", check: (s) => s.rareCount >= 1 },
  { id: "rare_all", name: "Keeper of Wonders", desc: "Discover every rare element.", reward: 3, check: (s) => s.rareCount >= s.rareTotal },
  { id: "world_complete", name: "World Evolved", desc: "Complete every mission in all five eras.", reward: 3, check: (s) => s.allMissions },
  {
    id: "master_of_elements",
    name: "Master of Elements",
    desc: "Complete the Discovery Book.",
    reward: 3,
    check: (s) => s.discoveredCount >= s.totalCount,
  },
];

export const ACHIEVEMENT_INDEX = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

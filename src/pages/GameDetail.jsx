import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { api } from "../lib/api.js";
import GamePlayer from "../components/game/GamePlayer.jsx";
import GameLikeButton from "../components/game/GameLikeButton.jsx";
import GameRatingPanel from "../components/rating/GameRatingPanel.jsx";
import RatingBadge from "../components/rating/RatingBadge.jsx";
import GameRenderer from "../components/games/GameRenderer.jsx";
import GameComments from "../components/comments/GameComments.jsx";
import { getGameComponent, gameSupportsMute } from "../components/games/registry.js";
import { getMainCategory, getSecondaryCategories } from "../lib/gameHelpers.jsx";
import { cacheEpoch, peekGame, rememberGame } from "../data/catalog.js";
import { useTranslation } from "../i18n/useTranslation.js";
import { gameDescription, gameTitle } from "../i18n/gameInfo.js";

/**
 * Single Game Page Shell
 *
 * Shared structure for all game detail pages:
 * - GamePageHeader: category badge + title + short tagline
 * - GameToolbar: Like, Restart, Mute, Fullscreen controls
 * - GameStage: the actual game experience
 * - GameAbout: about section with full description
 *
 * Each game provides its own internal visual identity within the stage.
 */

// Short taglines for games (avoids duplicating full description in header)
const GAME_TAGLINES = {
  "Classic Chess": "A timeless strategy game of planning, tactics, and checkmate.",
  "Stonewild": "Build, explore, and survive in a living voxel world.",
  "Ball Adventure 3D": "Roll, balance, and explore across colorful 3D worlds.",
  "Rooftop Sniper": "Take aim and master precision across challenging rooftop missions.",
  "Arena Gladiator": "Fight, survive, and become a legend in the arena.",
  "Liquid Sort": "Pour, match, and solve colorful liquid puzzles.",
  "Element Merge": "Mix elements, discover combinations, and create new worlds.",
  "Farm Life": "Plant, grow, build, and create your perfect countryside farm.",
  "Car Wash Studio": "Wash, detail, and transform every car to a perfect shine.",
  "Parking Master": "Drive, align, and master every parking challenge.",
  "Lumberjack Life": "Chop, haul, and build your timber empire in the forest.",
  "Bomb Squad": "Decode the device, solve the modules, and disarm it before time runs out.",
  "Laser Maze": "Rotate mirrors, redirect the beam, and illuminate every target.",
  "Parking Jam": "Move the right cars, clear the path, and escape the crowded lot.",
  "Mini Golf Journey": "Aim your shot, master each course, and sink the perfect putt.",
  "Boxing Club": "Train your fighter, master your technique, and fight your way to the championship.",
  "Street Basketball": "Hit the court, master your skills, and become the king of street basketball.",
  "Penalty Kick": "Take your shot, beat the goalkeeper, and dominate the penalty shootout.",
  "Fishing Journey": "Cast your line, catch rare fish, upgrade your gear, and explore new waters.",
  "Cake Designer": "Create beautiful cakes, complete customer orders, and unlock new decorations.",
  "Cozy Cleanup": "Clean, organize, and transform messy rooms into relaxing cozy spaces.",
  "Supermarket Rush": "Stock the shelves, serve customers, and grow your supermarket into a busy retail empire.",
  "Dentist Studio": "Treat patients, master dental tools, and create perfect smiles in your own growing clinic.",
  "Tower Defense Mini": "Build powerful towers, stop incoming waves, and defend your base through increasingly difficult battles.",
  "Castle Rush": "Build your army, conquer enemy fortresses, and lead your kingdom through strategic battles.",
  "Train Commander": "Upgrade and defend your armored train as you fight through dangerous routes and enemy attacks.",
  "Crowd Rush": "Grow your crowd, choose the best gates, dodge obstacles, and reach the finish with the biggest team possible.",
  "Blade Rush": "Throw with precision, master every target, and defeat challenging bosses across increasingly difficult stages.",
  "Bottle Flip": "Master the perfect flip, land on challenging surfaces, and conquer increasingly tricky levels.",
  "Stack Tower": "Time every placement, build higher, and keep your tower balanced as the challenge gets faster.",
  "Jump Ball": "Bounce from platform to platform, avoid hazards, collect stars, and climb as high as you can.",
  "Helix Drop": "Rotate the tower, find the perfect gaps, and guide the ball through increasingly dangerous platforms.",
  "Delivery Rush": "Delivery Rush is a fast-paced 3D delivery driving game where every second counts.",
  "Highway Racer": "DRIVE • DODGE • SURVIVE",
  // Task 1: 10 games
  "Dungeon Knight": "Fight monsters, collect legendary loot, and conquer dangerous dungeons.",
  "Night Corridor": "Escape the darkness, avoid the creature, and survive the night.",
  "Web Hero: City Defender": "Swing across the city, defeat villains, and protect innocent civilians.",
  "Pirate Cove": "Sail the seas, discover hidden treasures, and become a legendary pirate.",
  "Mountain Journey": "Explore breathtaking landscapes and climb toward the ultimate summit.",
  "Zombie Outbreak": "Fight relentless zombie hordes and survive the outbreak.",
  "Water Tanks": "Solve clever water puzzles by measuring and transferring the right amounts.",
  "Island Conquest": "Build your army, capture islands, and conquer enemy territory.",
  "Kart Legends": "Race against rivals, master drifting, and become a kart racing champion.",
  // Task 2: 8 games
  "Downhill Riders": "Race downhill, perform tricks, and conquer the mountain trails.",
  "Stunt Racer 3D": "Master sky tracks, perform stunts, and beat the clock.",
  "Police Escape 3D": "Evade the police, outrun patrols, and escape through the city.",
  "Rooftop Dash": "Run, vault, and parkour across rooftops to reach your goal.",
  "Lost Toy": "Guide a tiny toy through a giant house on an adventure home.",
  "Color Platforms": "Match colors, time your jumps, and conquer each platform.",
  "Mario Adventure 3D": "Jump, stomp, and power-up through vibrant 3D kingdoms.",
  "Dimension Dash": "Shift between dimensions and dash through high-speed challenges.",
  "Bowling Master 3D": "Aim your shot, control the spin of your bowling ball, and knock down all ten pins as you chase the perfect 300.",
  "Darts Championship 3D": "Test your precision, master challenging checkouts, and compete against skilled AI opponents in exciting 301 and 501 darts matches.",
  "Archery Master 3D": "Master your aim, hit challenging targets, and conquer 50 exciting archery levels across five unique worlds.",
  "Haunted Mansion Escape": "Explore a haunted mansion, uncover hidden secrets, and solve puzzles to escape.",
  "Alpine Rush": "Race down snowy mountains, master sharp turns, and conquer challenging slopes.",
  "Space Station Escape": "Repair a damaged space station, solve puzzles, and escape before time runs out.",
  "Outpost 47: Frozen Secrets": "Explore a frozen research station and uncover its darkest secrets.",
  "Motel 6: Last Guest": "Work the night shift at a mysterious motel where every guest hides a secret.",
  "Ultimate MMA Championship 3D": "Step into the octagon, master your fighting skills, and become the ultimate MMA champion.",
  "Air Hockey": "Challenge a smart AI opponent, defend your goal, and score seven goals to win an exciting neon air hockey match.",
  "Swimming Champions": "Dive into thrilling races, challenge skilled AI swimmers, and swim your way to victory across multiple championship distances.",
  "Ping Pong Clash": "Challenge a skilled AI opponent, master powerful spins and precise shots, and dominate every fast-paced table tennis match.",
  "Color Switch": "Jump through rotating obstacles, match vibrant colors, and test your reflexes in an exciting arcade challenge.",
  "Flappy Wings": "Tap to keep your bird flying, dodge tricky pipes, and beat your highest score in an endless sky adventure.",
  "Dot Connect": "Connect matching colored dots, fill the board, and solve increasingly challenging puzzles across 50 levels.",
  "Fruit Slice": "Slice flying fruit, unleash juicy combos, dodge dangerous bombs, and chase your highest score.",
  "Mahjong Classic": "Match identical tiles, clear intricate layouts, and unwind with a timeless puzzle challenge.",
  "Maze Muncher": "CHOMP • DODGE • SURVIVE",
  "Hill Rider": "Drive across challenging hills, collect coins, and upgrade your vehicles.",
  "School Life Simulator 3D": "Explore school life, attend classes, and make new friends.",
  "Zoo Simulator 3D": "Build your zoo, care for animals, and grow your wildlife park.",
  "Color Clash": "Match colors and numbers, use action cards, and be the first to empty your hand.",
  "Spider Royale": "Stack cards, build sequences, and master the art of solitaire.",
  "Trump Masters": "Attack. Defend. Outsmart.",
  "Block Escape": "Slide colorful blocks, clear a path to the exit, and challenge your logic across 100 increasingly difficult puzzles.",
  "Neon Circuit": "Light up the board, discover the right sequence, and solve glowing neon puzzles across 100 challenging levels.",
  "Gravity Sketch": "Draw shapes, use gravity, and solve creative physics puzzles across increasingly challenging levels.",
  "Escape 100: Mystery Doors": "Explore mysterious rooms, solve hidden puzzles, and unlock 100 doors.",
  "Escape 100": "Explore mysterious rooms, solve hidden puzzles, and unlock 100 doors.",
  "Escape Quest: Hidden Rooms": "Discover hidden clues, solve clever puzzles, and escape mysterious rooms.",
  "Escape Quest": "Discover hidden clues, solve clever puzzles, and escape mysterious rooms.",
  "60 Seconds: Last Shelter": "60 Seconds to Prepare. A Lifetime to Survive.",
  "Last Shelter": "60 Seconds to Prepare. A Lifetime to Survive.",
  "Shadow Runner: Urban Escape": "Leap across rooftops, dodge obstacles, and outrun relentless pursuers through 40 challenging parkour levels.",
  "Shadow Runner": "Leap across rooftops, dodge obstacles, and outrun relentless pursuers through 40 challenging parkour levels.",
  "Shadow Warriors: Rise of Legends": "Master deadly sword techniques, unleash powerful combos, and defeat legendary enemies across 50 challenging battles.",
  "Shadow Warriors": "Master deadly sword techniques, unleash powerful combos, and defeat legendary enemies across 50 challenging battles.",
  "Metro Rush: City Runner": "Dodge speeding trains, collect coins, and race through vibrant city tracks in an endless running adventure.",
  "Metro Rush": "Dodge speeding trains, collect coins, and race through vibrant city tracks in an endless running adventure.",
  "Strike Force: Elite Combat": "Engage in intense tactical firefights, master powerful weapons, and outsmart AI enemies across challenging 3D battlefields.",
  "Strike Force": "Engage in intense tactical firefights, master powerful weapons, and outsmart AI enemies across challenging 3D battlefields.",
  "Tank Warfare 3D": "Command your tank, defeat enemy forces, and conquer challenging 3D battlefields.",
  "Snake Classic": "Guide your growing snake, collect glowing food, and avoid crashing as you chase your highest score.",
  "Checkers Classic": "Plan your moves, capture your opponent's pieces, and become a master of classic checkers strategy.",
  "Backgammon Classic": "Roll the dice, plan your moves, and outsmart your opponent in a timeless game of strategy and skill.",
  "Memory Cards": "Flip beautifully designed cards, discover matching pairs, and challenge your memory to clear the board as quickly as possible.",
  "2048 Puzzle": "Slide and merge matching number tiles, plan your moves carefully, and challenge yourself to reach the legendary 2048 tile.",
  "Doll Repair Workshop": "Restore broken dolls, discover creative repair techniques, and build your dream workshop one beautiful makeover at a time.",
  "Maze Muncher": "Race through glowing mazes, collect energy orbs, dodge colorful enemies, and conquer every level in this fast-paced arcade adventure.",
  "Vice Streets 3D": "Explore the city, take on missions, and make the streets your own.",
  "Hulk: Open World 3D": "Smash through the city, face powerful enemies, and unleash your strength.",
  "My Little Buddy": "Feed, play, and care for your adorable sprout-mochi companion in a cozy virtual world.",
  "Teddy Quest: Magical Kingdom": "Guide Toffee the teddy bear through magical floating islands, collect golden coins, and conquer five enchanted worlds.",
  "Feather Fury: Island Siege": "Launch feathered fighters from your slingshot, demolish wooden fortresses, and conquer tropical islands.",
  "Feather Fury": "Launch feathered fighters from your slingshot, demolish wooden fortresses, and conquer tropical islands.",
  "Flame & Aqua: Twin Temple": "Two elemental heroes. One ancient temple. Escape together.",
  "Flame & Aqua": "Two elemental heroes. One ancient temple. Escape together.",
  "Flame and Aqua: Twin Temple": "Two elemental heroes. One ancient temple. Escape together.",
  "Jungle Dash: Island Adventure": "Run, jump, and spin through six jungle levels to defeat Mossjaw.",
  "Jungle Dash": "Run, jump, and spin through six jungle levels to defeat Mossjaw.",
  "Ninja Turtles: Shadow Strike": "Command the legendary turtle brothers through moonlit rooftops and underground lairs.",
  "Ninja Turtles": "Command the legendary turtle brothers through moonlit rooftops and underground lairs.",
  "Kung Fu Panda: Dragon Warrior": "Master kung fu, defeat Tai Lung, and fulfill your destiny as the Dragon Warrior.",
  "Kung Fu Panda": "Master kung fu, defeat Tai Lung, and fulfill your destiny as the Dragon Warrior.",
  "Harry Potter: Hogwarts Adventures": "Cast powerful spells, explore the castle, and defend Hogwarts from dark forces.",
  "Hogwarts Adventures": "Cast powerful spells, explore the castle, and defend Hogwarts from dark forces.",
  "Crown of Ashes: Kingdoms at War": "Command four legendary heroes through an epic war, forge alliances, and decide the fate of a kingdom engulfed in flames.",
  "Crown of Ashes": "Command four legendary heroes through an epic war, forge alliances, and decide the fate of a kingdom engulfed in flames.",
  "Neon Mercenary": "Take contracts, upgrade cybernetic implants, and carve your legend through three neon-lit districts.",
  "Wobbly Warriors: Arena Clash": "Wobble, Punch, and Knock Them Down!",
  "Wobbly Warriors": "Wobble, Punch, and Knock Them Down!",
  "Karate Legends: Ultimate Dojo": "Train Hard. Fight Smart. Become a Champion.",
  "Karate Legends": "Train Hard. Fight Smart. Become a Champion.",
  "Wobbly Warriors: Arena Clash": "Wobble, Punch, and Knock Them Down!",
  "Wobbly Warriors": "Wobble, Punch, and Knock Them Down!",
  "Iron Fist: Arena Champions": "Enter the Arena. Master Your Power.",
  "Iron Fist": "Enter the Arena. Master Your Power.",
  "Shadow Arena: Ultimate Fighters": "Six Fighters. Four Arenas. One Champion.",
  "Shadow Arena": "Six Fighters. Four Arenas. One Champion.",
  "Whispering Woods: The Eight Notes": "Eight Notes. One Forest. No Escape.",
  "Whispering Woods": "Eight Notes. One Forest. No Escape.",
  "The Cursed House: Escape": "Stay Quiet. Hide Fast. Escape Alive.",
  "The Cursed House": "Stay Quiet. Hide Fast. Escape Alive.",
  "Cursed House": "Stay Quiet. Hide Fast. Escape Alive.",
  "Corridor 9: Endless Passage": "Notice Everything. Trust Nothing. Find Exit 9.",
  "Corridor 9": "Notice Everything. Trust Nothing. Find Exit 9.",
  "Midnight Shift: Haunted Factory": "Watch the Cameras. Save Your Power. Survive the Night.",
  "Midnight Shift": "Watch the Cameras. Save Your Power. Survive the Night.",
  "Portal Shift: Dimension Escape": "Two Portals. Endless Possibilities. One Way Out.",
  "Portal Shift": "Two Portals. Endless Possibilities. One Way Out.",
  "Pharaoh's Secret: Lost Temple": "Unlock the past. Escape the curse.",
  "Pharaoh's Secret": "Unlock the past. Escape the curse.",
  "Perspective: Impossible Rooms": "Change Your View. Change Reality.",
  "Perspective": "Change Your View. Change Reality.",
  "Biohazard Escape: Project X": "Survive the Infection. Uncover the Truth. Escape Alive.",
  "Biohazard Escape": "Survive the Infection. Uncover the Truth. Escape Alive.",
  "Tomb Raiders: Pharaoh's Revenge": "Break the Curse. Fight the Guardians. Escape the Tomb.",
  "Tomb Raiders: Pharaoh’s Revenge": "Break the Curse. Fight the Guardians. Escape the Tomb.",
  "Tomb Raiders": "Break the Curse. Fight the Guardians. Escape the Tomb.",
  "Deep Sea Escape: Abyss Facility": "Escape a mysterious underwater facility and survive the dangers of the deep.",
  "Deep Sea Escape": "Escape a mysterious underwater facility and survive the dangers of the deep.",
  "Outlaw Legends: Wild Frontier": "Draw Fast. Fight Hard. Become a Legend.",
  "Outlaw Legends": "Draw Fast. Fight Hard. Become a Legend.",
  "Prison of Fear: Final Lockdown": "No Guards. No Mercy. No Escape.",
  "Prison of Fear": "No Guards. No Mercy. No Escape.",
  "Carnival of Fear: Clown Hunt": "The Show Is Over. The Nightmare Begins.",
  "Carnival of Fear": "The Show Is Over. The Nightmare Begins.",
  "Deep Mine: The Forgotten Ones": "The Deeper You Go, the Darker It Gets.",
  "Deep Mine": "The Deeper You Go, the Darker It Gets.",
  "Deck of Shadows: Monster Hunt": "Draw Your Cards. Face the Darkness.",
  "Deck of Shadows": "Draw Your Cards. Face the Darkness.",
  "Dead Draw: Survival Bunker": "Every Card Is a Choice. Every Choice Could Be Your Last.",
  "Dead Draw": "Every Card Is a Choice. Every Choice Could Be Your Last.",
  "Wild Kingdom 3D": "Six species, one wilderness. Hunt, survive, raise a family, and rule your territory.",
  "Iron Arena: Tank Battles": "Command your tank, conquer the battlefield, and dominate in tactical armored warfare.",
  "Throw Masters": "Aim. Throw. Become a Champion.",
  "Wild West: Card Showdown": "Play Your Hand. Rule the Wild West.",
  "Wild West Card Showdown": "Play Your Hand. Rule the Wild West.",
  "Prison Escape 3D": "Plan your escape, solve puzzles, and sneak your way to freedom.",
  "Prison Escape": "Plan your escape, solve puzzles, and sneak your way to freedom.",
  "Urban Skate Rush": "Master street tricks, explore urban skateparks, and build epic combos.",
  "Texas Hold'em Poker": "Take your seat at the ultimate Texas Hold'em Poker table.",
};

// Game-specific About section decorations (maps to CSS data-decoration attribute)
const GAME_DECORATIONS = {
  "Classic Chess": "knight",
  "Stonewild": "cube",
  "Ball Adventure 3D": "ball-adventure-3d",
  "Rooftop Sniper": "crosshair",
  "Arena Gladiator": "shield",
  "Liquid Sort": "flask",
  "Element Merge": "elements",
  "Farm Life": "sprout",
  "Car Wash Studio": "car-wash-studio",
  "Parking Master": "parking",
  "Lumberjack Life": "lumberjack",
  "Bomb Squad": "bomb-squad",
  "Laser Maze": "laser-maze",
  "Parking Jam": "parking-jam",
  "Mini Golf Journey": "mini-golf-journey",
  "Boxing Club": "boxing-club",
  "Street Basketball": "street-basketball",
  "Penalty Kick": "penalty-kick",
  "Fishing Journey": "fishing-journey",
  "Cake Designer": "cake-designer",
  "Cozy Cleanup": "cozy-cleanup",
  "Supermarket Rush": "supermarket",
  "Dentist Studio": "tooth",
  "Tower Defense Mini": "tower",
  "Castle Rush": "castle",
  "Train Commander": "train",
  "Crowd Rush": "crowd",
  "Blade Rush": "blade-rush",
  "Bottle Flip": "bottle-flip",
  "Stack Tower": "stack-tower",
  "Jump Ball": "jump-ball",
  "Helix Drop": "helix-drop",
  "Delivery Rush": "delivery-rush",
  // Task 1: 10 games
  "Dungeon Knight": "dungeon-knight",
  "Night Corridor": "night-corridor",
  "Web Hero: City Defender": "web-hero-city-defender",
  "Pirate Cove": "pirate-cove",
  "Mountain Journey": "mountain-journey",
  "Zombie Outbreak": "zombie-outbreak",
  "Water Tanks": "water-tanks",
  "Island Conquest": "island-conquest",
  "Highway Racer": "highway-racer",
  "Kart Legends": "kart-legends",
  // Task 2: 8 games
  "Downhill Riders": "downhill-riders",
  "Stunt Racer 3D": "stunt-racer",
  "Police Escape 3D": "police-escape",
  "Rooftop Dash": "rooftop-dash",
  "Lost Toy": "lost-toy",
  "Color Platforms": "color-platforms",
  "Mario Adventure 3D": "mario-adventure",
  "Dimension Dash": "dimension-dash",
  "Archery Master 3D": "archery-master",
  "Darts Championship 3D": "darts-championship",
  "Bowling Master 3D": "bowling-master",
  "Air Hockey": "air-hockey",
  "Swimming Champions": "swimming-champions",
  "Ping Pong Clash": "ping-pong-clash",
  "Color Switch": "color-switch",
  "Snake Classic": "snake-classic",
  "Checkers Classic": "checkers-classic",
  "Backgammon Classic": "backgammon-classic",
  "Memory Cards": "memory-cards",
  "2048 Puzzle": "2048-puzzle",
  "Doll Repair Workshop": "doll-repair-workshop",
  "Maze Muncher": "maze-muncher",
  "Fruit Slice": "fruit-slice",
  "Flappy Wings": "flappy-wings",
  "Mahjong Classic": "mahjong-classic",
  "Dot Connect": "dot-connect",
  "Gravity Sketch": "gravity-sketch",
  "Neon Circuit": "neon-circuit",
  "Block Escape": "block-escape",
  "Crazy Cards": "crazy-cards",
  "Strike Force: Elite Combat": "strike-force",
  "Strike Force": "strike-force",
  "Tank Warfare 3D": "tank-warfare",
  "Sky Combat 3D": "sky-combat",
  "Metro Rush: City Runner": "metro-rush",
  "Metro Rush": "metro-rush",
  "Shadow Warriors: Rise of Legends": "shadow-warriors-legends",
  "Shadow Warriors": "shadow-warriors",
  "Shadow Runner: Urban Escape": "shadow-runner",
  "Shadow Runner": "shadow-runner",
  "Vice Streets 3D": "vice-streets-3d",
  "Hulk: Open World 3D": "hulk-open-world-3d",
  "My Little Buddy": "my-little-buddy",
  "Teddy Quest: Magical Kingdom": "teddy-quest",
  "Teddy Quest": "teddy-quest",
  "Feather Fury: Island Siege": "feather-fury",
  "Feather Fury": "feather-fury",
  "Flame & Aqua: Twin Temple": "flame-aqua",
  "Flame & Aqua": "flame-aqua",
  "Flame and Aqua: Twin Temple": "flame-aqua",
  "Jungle Dash: Island Adventure": "jungle-dash",
  "Jungle Dash": "jungle-dash",
  "Ninja Turtles: Shadow Strike": "ninja-turtles",
  "Ninja Turtles": "ninja-turtles",
  "Kung Fu Panda: Dragon Warrior": "kung-fu-panda",
  "Kung Fu Panda": "kung-fu-panda",
  "Harry Potter: Hogwarts Adventures": "hogwarts-adventures",
  "Hogwarts Adventures": "hogwarts-adventures",
  "Crown of Ashes: Kingdoms at War": "crown-of-ashes",
  "Crown of Ashes": "crown-of-ashes",
  "Neon Mercenary": "neon-mercenary",
  "60 Seconds: Last Shelter": "last-shelter",
  "Last Shelter": "last-shelter",
  "Midnight Shift: Haunted Factory": "midnight-shift",
  "Midnight Shift": "midnight-shift",
  "Corridor 9: Endless Passage": "corridor-9",
  "Corridor 9": "corridor-9",
  "The Cursed House: Escape": "cursed-house",
  "The Cursed House": "cursed-house",
  "Cursed House": "cursed-house",
  "Whispering Woods: The Eight Notes": "whispering-woods",
  "Whispering Woods": "whispering-woods",
  "Motel 6: Last Guest": "motel-6",
  "Motel 6": "motel-6",
  "Iron Fist: Arena Champions": "iron-fist",
  "Iron Fist": "iron-fist",
  "Karate Legends: Ultimate Dojo": "karate-legends",
  "Karate Legends": "karate-legends",
  "Wobbly Warriors: Arena Clash": "wobbly-warriors",
  "Wobbly Warriors": "wobbly-warriors",
  "Shadow Arena: Ultimate Fighters": "shadow-arena",
  "Shadow Arena": "shadow-arena",
  "Ultimate MMA Championship 3D": "ultimate-mma",
  "Last Hope: Zombie Survival": "last-hope",
  "Last Hope": "last-hope",
  "Oceanbound: Survival Journey": "oceanbound",
  "Oceanbound": "oceanbound",
  "Dinosaur Island 3D": "dinosaur-island",
  "Wild Kingdom 3D": "wild-kingdom",
  "Iron Arena: Tank Battles": "iron-arena",
  "Throw Masters": "throw-masters",
  "Trump Masters": "trump-masters",
  "Deep Sea Escape: Abyss Facility": "deep-sea-escape",
  "Deep Sea Escape": "deep-sea-escape",
  "Tomb Raiders: Pharaoh's Revenge": "tomb-raiders",
  "Tomb Raiders": "tomb-raiders",
  "Biohazard Escape: Project X": "biohazard-escape",
  "Biohazard Escape": "biohazard-escape",
  "Perspective: Impossible Rooms": "perspective",
  "Perspective": "perspective",
  "Pharaoh's Secret: Lost Temple": "pharaohs-secret",
  "Pharaoh's Secret": "pharaohs-secret",
  "Portal Shift: Dimension Escape": "portal-shift",
  "Portal Shift": "portal-shift",
  "Outlaw Legends: Wild Frontier": "outlaw-legends",
  "Outlaw Legends": "outlaw-legends",
  "Deep Mine: The Forgotten Ones": "deep-mine",
  "Deep Mine": "deep-mine",
  "Carnival of Fear: Clown Hunt": "carnival-of-fear",
  "Carnival of Fear": "carnival-of-fear",
  "Prison of Fear: Final Lockdown": "prison-of-fear",
  "Prison of Fear": "prison-of-fear",
  "Dead Draw: Survival Bunker": "dead-draw",
  "Dead Draw": "dead-draw",
  "Deck of Shadows: Monster Hunt": "deck-of-shadows",
  "Deck of Shadows": "deck-of-shadows",
  "Wild West: Card Showdown": "wild-west-showdown",
  "Wild West Card Showdown": "wild-west-showdown",
  "Spider Royale": "spider-royale",
  "Color Clash": "color-clash",
  "Armenian Blot Heritage": "armenian-blot",
  "Hill Rider": "hill-rider",
  "School Life Simulator 3D": "school-life-3d",
  "Zoo Simulator 3D": "zoo",
  "Escape Quest: Hidden Rooms": "escape-quest",
  "Escape Quest": "escape-quest",
  "Escape 100: Mystery Doors": "escape-100-mystery",
  "Escape 100": "escape-100-mystery",
  "Outpost 47: Frozen Secrets": "outpost-47",
  "Outpost 47": "outpost-47",
  "Prison Escape 3D": "prison-escape",
  "Prison Escape": "prison-escape",
  "Urban Skate Rush": "urban-skate-rush",
  "Texas Hold'em Poker": "texas-holdem-poker",
  "Space Station Escape": "space-station-escape",
  "Haunted Mansion Escape": "haunted-mansion-escape",
  "Alpine Rush": "alpine-rush",
};

// Short descriptions displayed below the tagline (only for games that need it)
const GAME_SHORT_DESCRIPTIONS = {
  "Crazy Cards": "Match cards by color or rank, play powerful eights, and outsmart your opponents in fast-paced card battles.",
  "Sky Combat 3D": "Pilot powerful fighter jets, engage in thrilling dogfights, and dominate the skies across challenging 3D battlefields.",
  "Oceanbound: Survival Journey": "Explore the open ocean, build your raft, and survive against the odds.",
  "Oceanbound": "Explore the open ocean, build your raft, and survive against the odds.",
  "Dinosaur Island 3D": "Explore a prehistoric island, survive deadly dinosaurs, and find your way home.",
  "Armenian Blot Heritage": "Play traditional Armenian Blot in strategic team matches.",
};

// About section description overrides (replaces backend description for specific games)
const GAME_ABOUT_OVERRIDES = {
  "Spider Royale": "Master the art of solitaire in Spider Royale! Stack cards, build perfect sequences, and clear the board with smart moves and strategy.",
  "Escape 100: Mystery Doors": "Enter a mysterious building filled with 100 locked doors, each hiding a unique challenge. Search for clues, discover hidden objects, crack secret codes, and solve clever puzzles to unlock the next room. Every door brings a new mystery. Can you escape them all?",
  "Escape 100": "Enter a mysterious building filled with 100 locked doors, each hiding a unique challenge. Search for clues, discover hidden objects, crack secret codes, and solve clever puzzles to unlock the next room. Every door brings a new mystery. Can you escape them all?",
};

// Fallback: generate a short tagline from description if not predefined
function getTagline(game) {
  if (GAME_TAGLINES[game.name]) return GAME_TAGLINES[game.name];
  // Skip fallback for games with a short description (they don't need a tagline)
  if (GAME_SHORT_DESCRIPTIONS[game.name]) return null;
  // For other games, use first sentence or short excerpt
  if (!game.description) return null;
  const firstSentence = gameDescription(game).split(/[.!?]/)[0];
  if (firstSentence && firstSentence.length <= 80) return firstSentence + ".";
  return null;
}

/**
 * Same game apart from the live rating stats? (The ratings panel tracks those
 * itself.) Then a refetch keeps the object already on screen, so the running
 * game never receives a new `game` prop for nothing.
 */
const LIVE_FIELDS = new Set(["averageRating", "ratingsCount", "categoryMatch"]);
function stableJson(value, skip) {
  if (Array.isArray(value)) return `[${value.map((v) => stableJson(v)).join(",")}]`;
  if (!value || typeof value !== "object") return JSON.stringify(value) ?? "null";
  const keys = Object.keys(value).filter((k) => !skip?.has(k)).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`).join(",")}}`;
}
function sameGameContent(a, b) {
  return Boolean(a && b) && stableJson(a, LIVE_FIELDS) === stableJson(b, LIVE_FIELDS);
}

export default function GameDetail() {
  const { id } = useParams();
  // A game known from the catalog renders at once (and its game chunk starts
  // downloading immediately); the detail fetch then confirms it.
  const [game, setGame] = useState(() => peekGame(id));
  const [state, setState] = useState(() => (game ? "ok" : "loading")); // loading | ok | notfound | error
  const [restartNonce, setRestartNonce] = useState(0);
  const [muted, setMuted] = useState(false);
  const openAuth = useOutletContext()?.openAuth;
  const { t, lang } = useTranslation();

  // Latest backend rating stats reported by the ratings panel, kept apart from
  // `game` so a new rating never hands GameRenderer a new game object.
  const [ratingStats, setRatingStats] = useState(null);
  const onRatingStatsChange = useCallback((stats) => setRatingStats(stats), []);
  const requestLogin = useCallback(() => openAuth?.("login"), [openAuth]);

  useEffect(() => {
    let cancelled = false;
    const known = peekGame(id);
    setGame((prev) => (prev && (prev.id || prev._id) === id ? prev : known));
    setState(known ? "ok" : "loading");
    setRestartNonce(0);
    setRatingStats(null);
    const epoch = cacheEpoch();
    api
      .getGame(id)
      .then((data) => {
        rememberGame(data, epoch);
        if (cancelled) return;
        setGame((prev) => (sameGameContent(prev, data) ? prev : data));
        setState("ok");
      })
      .catch((err) => {
        if (cancelled) return;
        // A 404 always wins (the game is gone); any other failure keeps a
        // game already shown from the catalog instead of replacing it.
        if (err.status === 404) setState("notfound");
        else if (!known) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state === "loading") {
    return (
      <div className="game-page game-page--loading" role="status" aria-busy="true">
        <span className="gc-visually-hidden">{t("Loading…")}</span>
        <span className="skeleton-line skeleton-line--heading" />
        <div className="game-page__stage-skeleton" />
      </div>
    );
  }

  if (state === "notfound") {
    return (
      <div className="empty-state">
        <p className="empty-state__big">{t("Game not found")}</p>
        <p className="empty-state__sub">
          <Link to="/" className="linkbtn">
            {t("Back to all games")}
          </Link>
        </p>
      </div>
    );
  }

  if (state === "error") {
    return <div className="form-alert">{t("Couldn’t load this game. Try again.")}</div>;
  }

  const PlayableGame = getGameComponent(game);
  // The Mute button only lights up for games that actually honour the prop —
  // every other game behaves exactly as before.
  const canMute = gameSupportsMute(game);
  const mainCategory = getMainCategory(game);
  const secondaryCategories = getSecondaryCategories(game);

  return (
    <article className="game-page">
      {/* Back Navigation */}
      <Link to="/" className="game-page__back">
        <span className="game-page__back-arrow" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </span>
        {t("Back")}
      </Link>

      {/* Game Page Header */}
      <header className="game-page__header">
        <div className="game-page__title-row">
          <h1 className="game-page__title">{gameTitle(game, lang)}</h1>
          {mainCategory && (
            <Link
              to={`/?typeId=${mainCategory.id}`}
              className="game-page__category"
            >
              {t(mainCategory.name)}
            </Link>
          )}
          <a href="#ratings" className="game-page__rating-link" aria-label={t("Jump to player ratings")}>
            <RatingBadge game={ratingStats || game} />
          </a>
        </div>
        {getTagline(game) && (
          <p className="game-page__tagline">{t(getTagline(game))}</p>
        )}
        {GAME_SHORT_DESCRIPTIONS[game.name] && (
          <p className="game-page__short-desc">{t(GAME_SHORT_DESCRIPTIONS[game.name])}</p>
        )}
      </header>

      {/* Game Stage with Toolbar */}
      <GamePlayer
        title={gameTitle(game, lang)}
        likeButton={<GameLikeButton gameId={game.id || game._id} />}
        onRestart={
          PlayableGame ? () => setRestartNonce((n) => n + 1) : undefined
        }
        muted={muted}
        onToggleMute={canMute ? () => setMuted((m) => !m) : undefined}
      >
        {PlayableGame ? (
          <GameRenderer game={game} restartNonce={restartNonce} muted={muted} />
        ) : null}
      </GamePlayer>

      {/* About Section - Premium Editorial Panel */}
      <section className="game-page__about" data-decoration={GAME_DECORATIONS[game.name] || "diamond"}>
        <p className="game-page__about-eyebrow">{t("About the Game")}</p>
        <div className="game-page__about-header">
          <h2 className="game-page__about-title">{gameTitle(game, lang)}</h2>
          {mainCategory && (
            <div className="game-page__about-tags">
              {[mainCategory, ...secondaryCategories].map((c) => (
                <Link
                  key={c.id}
                  to={`/?typeId=${c.id}`}
                  className="game-page__tag"
                >
                  {t(c.name)}
                </Link>
              ))}
            </div>
          )}
        </div>
        <p className="game-page__about-text">{GAME_ABOUT_OVERRIDES[game.name] || gameDescription(game, lang)}</p>
      </section>

      {/* Ratings + comments: two columns on wide containers, stacked (ratings first) otherwise */}
      <div className="game-social">
        <div className="game-social__inner">
          <GameRatingPanel
            key={game.id || game._id}
            gameId={game.id || game._id}
            initialStats={{ averageRating: game.averageRating, ratingsCount: game.ratingsCount }}
            onStatsChange={onRatingStatsChange}
            onRequestLogin={requestLogin}
          />

          <GameComments key={`comments-${game.id || game._id}`} gameId={game.id || game._id} onRequestAuth={openAuth} />
        </div>
      </div>
    </article>
  );
}

/**
 * Supermarket Rush — turns a level + its tier layout (data/tiers.js) into
 * the actual runtime world: which shelves exist this shift and how full
 * they start, collision colliders for the player, and the waypoint "lanes"
 * the customer AI walks along. Nothing here is React or Three.js — the
 * scene just reads this object and the gameStore mutations it drives.
 */
import { buildTierLayout, tierAllShelves } from "../data/tiers.js";
import { getProduct } from "../data/products.js";

const APPROACH = 1.1; // how far in front of a shelf's face the walking lane / interact point sits
const SHELF_HALF_WIDTH = 0.52;
const SHELF_DEPTH = 0.5;
const WALL_T = 0.3;
const FRONT_CROSS_BUFFER = 0.7;
const AISLE_FIRST_Z = 3.6; // == data/tiers.js AISLE_Z_START
const AISLE_UNIT_SPACING = 2.6; // == data/tiers.js SHELF_SPACING

function approachX(shelf) {
  return shelf.facing === "+x" ? shelf.x + APPROACH : shelf.x - APPROACH;
}

function shelfCollider(shelf) {
  return shelf.facing === "+x"
    ? { minX: shelf.x - SHELF_DEPTH, maxX: shelf.x, minZ: shelf.z - SHELF_HALF_WIDTH, maxZ: shelf.z + SHELF_HALF_WIDTH }
    : { minX: shelf.x, maxX: shelf.x + SHELF_DEPTH, minZ: shelf.z - SHELF_HALF_WIDTH, maxZ: shelf.z + SHELF_HALF_WIDTH };
}

/** Slot layout (row/column grid on the shelf face) for a given capacity. */
export function buildSlots(capacity) {
  const rows = capacity > 12 ? 3 : capacity > 6 ? 2 : 1;
  const cols = Math.max(1, Math.ceil(capacity / rows));
  const rowHeights = rows === 1 ? [0.78] : rows === 2 ? [0.44, 0.98] : [0.34, 0.74, 1.14];
  const spacing = Math.min(0.17, 0.92 / cols);
  const slots = [];
  let i = 0;
  for (let r = 0; r < rows && i < capacity; r++) {
    for (let c = 0; c < cols && i < capacity; c++) {
      slots.push({ zOff: (c - (cols - 1) / 2) * spacing, y: rowHeights[r] });
      i++;
    }
  }
  return slots;
}

function buildShelfRuntime(def, plan, deco) {
  const product = getProduct(def.productId);
  const capacity = deco ? Math.max(4, plan?.capacity ?? product.boxCapacity) : plan.capacity;
  const stock = deco ? capacity : Math.min(plan.start, capacity);
  return {
    shelfId: def.shelfId,
    productId: def.productId,
    aisleId: def.aisleId,
    aisleLabel: def.aisleLabel || null,
    x: def.x,
    z: def.z,
    facing: def.facing,
    deco,
    capacity,
    stock,
    slots: buildSlots(capacity),
    collider: shelfCollider(def),
    interactPoint: { x: approachX(def), z: def.z },
  };
}

function checkoutRuntime(def, index) {
  const cx = def.x, cz = def.z;
  return {
    id: def.id,
    x: cx,
    z: cz,
    collider: { minX: cx, maxX: cx + 0.6, minZ: cz - 0.6, maxZ: cz + 0.6 },
    operatePoint: { x: cx - 0.45, z: cz },
    queuePoint: (k) => ({ x: cx + 1.15 + k * 0.78, z: cz }),
    index,
  };
}

/**
 * Decorative, always-stocked gondola sections that close the gaps between
 * (and around) the active shelf units of each aisle side, so an aisle reads
 * as one continuous run instead of isolated 1 m cabinets. Each has a
 * collider; they sit on the shelf line, never in a walking lane.
 */
function buildFillers(shelves) {
  const lines = new Map();
  for (const s of shelves) {
    const key = `${s.aisleId}|${s.facing}|${s.x}`;
    if (!lines.has(key)) lines.set(key, { aisleId: s.aisleId, facing: s.facing, x: s.x, zs: [] });
    lines.get(key).zs.push(s.z);
  }
  const fillers = [];
  for (const line of lines.values()) {
    const zs = line.zs.sort((a, b) => a - b);
    // Every aisle side spans three unit slots (data/tiers.js); the dairy
    // fridge run starts 1.4 m further in.
    const first = line.aisleId === "dairy" ? AISLE_FIRST_Z + 1.4 : AISLE_FIRST_Z;
    const z0 = first - SHELF_HALF_WIDTH;
    const z1 = first + 2 * AISLE_UNIT_SPACING + SHELF_HALF_WIDTH;
    let cursor = z0;
    const push = (a, b) => {
      if (b - a < 0.2) return;
      const f = { aisleId: line.aisleId, facing: line.facing, x: line.x, z0: a, z1: b, fridge: line.aisleId === "dairy" };
      f.collider = line.facing === "+x"
        ? { minX: line.x - SHELF_DEPTH, maxX: line.x, minZ: a, maxZ: b }
        : { minX: line.x, maxX: line.x + SHELF_DEPTH, minZ: a, maxZ: b };
      fillers.push(f);
    };
    for (const z of zs) {
      push(cursor, z - SHELF_HALF_WIDTH);
      cursor = z + SHELF_HALF_WIDTH;
    }
    push(cursor, Math.max(cursor, z1));
  }
  return fillers;
}

/**
 * Builds the full runtime world for a level: active shelves (with starting
 * stock), the collider list for player movement, checkout counters, the
 * warehouse, cart corral, decorative sections, and the nav data the
 * customer AI needs to walk realistic, collision-free routes.
 */
export function buildWorld(level) {
  const layout = buildTierLayout(level.tier);
  const activeIds = new Set(Object.keys(level.stock));
  const all = tierAllShelves(layout);

  const shelves = [];
  for (const s of all) {
    if (s.deco) {
      if (!activeIds.has(s.pairId)) continue;
      const basePlan = level.stock[s.pairId];
      shelves.push(buildShelfRuntime(s, basePlan, true));
    } else {
      if (!activeIds.has(s.shelfId)) continue;
      shelves.push(buildShelfRuntime(s, level.stock[s.shelfId], false));
    }
  }

  const checkouts = layout.checkouts.slice(0, level.checkoutLanes).map(checkoutRuntime);

  const walls = [
    { minX: -layout.halfWidth - WALL_T, maxX: -layout.halfWidth, minZ: -WALL_T, maxZ: layout.bounds.depth + WALL_T },
    { minX: layout.halfWidth, maxX: layout.halfWidth + WALL_T, minZ: -WALL_T, maxZ: layout.bounds.depth + WALL_T },
    { minX: -layout.halfWidth, maxX: -layout.entrance.halfWidth, minZ: -WALL_T, maxZ: 0 },
    { minX: layout.entrance.halfWidth, maxX: layout.halfWidth, minZ: -WALL_T, maxZ: 0 },
    { minX: -layout.halfWidth, maxX: layout.halfWidth, minZ: layout.bounds.depth, maxZ: layout.bounds.depth + WALL_T },
  ];

  const pallets = layout.warehouse.pallets.map((p, i) => ({
    id: `pallet-${i}`,
    x: p.x,
    z: p.z,
    collider: { minX: p.x - 0.55, maxX: p.x + 0.55, minZ: p.z - 0.55, maxZ: p.z + 0.55 },
  }));

  // Fillers never cover an interact point, a lane stop or a queue slot —
  // narrow spots (the dairy corridor, the 2nd checkout queue) keep their gaps.
  const keepClear = [
    ...shelves.filter((s) => !s.deco).map((s) => s.interactPoint),
    ...checkouts.flatMap((c) => Array.from({ length: 6 }, (_, k) => c.queuePoint(k))),
  ];
  const fillers = buildFillers(shelves).filter((f) => !keepClear.some((p) =>
    p.x + 0.5 > f.collider.minX && p.x - 0.5 < f.collider.maxX && p.z + 0.5 > f.collider.minZ && p.z - 0.5 < f.collider.maxZ));
  const shelfColliders = [...shelves.map((s) => s.collider), ...fillers.map((f) => f.collider)];
  const checkoutColliders = checkouts.map((c) => c.collider);
  const palletColliders = pallets.map((p) => p.collider);
  const colliders = [...walls, ...shelfColliders, ...checkoutColliders, ...palletColliders];

  // Nav lanes: group active, non-deco shelves by aisle/fridge so the
  // customer AI can walk "into" one lane, visit each stop, then leave via
  // the open front cross-aisle — see engine/customerAI.js `routeTo`.
  const laneGroups = new Map();
  for (const s of shelves) {
    if (s.deco) continue;
    const key = s.aisleId;
    if (!laneGroups.has(key)) laneGroups.set(key, { id: key, laneX: approachX(s), stops: [] });
    laneGroups.get(key).stops.push({ shelfId: s.shelfId, productId: s.productId, x: approachX(s), z: s.z });
  }
  const lanes = Array.from(laneGroups.values()).map((g) => ({
    ...g,
    stops: g.stops.sort((a, b) => a.z - b.z),
  }));
  const zStarts = [];
  for (const aisle of layout.aisles) if (laneGroups.has(aisle.id)) zStarts.push(aisle.zStart);
  if (laneGroups.has("dairy")) zStarts.push(layout.fridge.zStart);
  const frontCrossZ = (zStarts.length ? Math.min(...zStarts) : 2.0) - FRONT_CROSS_BUFFER;

  const nav = {
    door: { x: 0, z: 1.2 },
    frontCrossZ,
    lanes,
    checkouts: checkouts.map((c) => ({ id: c.id, x: c.x, z: c.z, queuePoint: c.queuePoint, operatePoint: c.operatePoint })),
  };

  return {
    level,
    layout,
    shelves,
    fillers,
    checkouts,
    walls,
    pallets,
    colliders,
    nav,
    cartCorral: layout.cartCorral,
    decorSpots: layout.decorSpots,
    warehouse: layout.warehouse,
    trolleyAvailable: level.trolley && layout.trolleyAvailable,
    playerSpawn: { x: 0, z: 1.5, yaw: Math.PI },
  };
}

export function findShelf(world, shelfId) {
  return world.shelves.find((s) => s.shelfId === shelfId) || null;
}

let entityUid = 0;

/** Loose carts, a spill and a fallen item to start the shift with, per the level's flags. */
export function buildShiftEntities(world, level) {
  const carts = [];
  if (level.carts) {
    // Loose carts sit on the open front floor: clear of the player spawn /
    // entrance, the checkout queues (left wall) and the aisle runs.
    const count = level.cartsTarget || 3;
    const hw = world.layout.halfWidth;
    const spots = [];
    for (let x = 2.6; x <= hw - 2.4; x += 1.9) spots.push(x);
    for (let x = -2.6; x >= -hw + 5.4; x -= 1.9) spots.push(x);
    spots.sort((a, b) => Math.abs(a) - Math.abs(b));
    for (let i = 0; i < count; i++) {
      const x = spots[i % spots.length] ?? (i % 2 ? -2.6 : 2.6);
      const z = i < spots.length ? (i % 2 ? 1.25 : 1.6) : 2.3;
      carts.push({
        id: `cart-${++entityUid}`,
        x,
        z,
        yaw: (Math.random() - 0.5) * 2.4 + (i % 2 ? Math.PI : 0),
        carried: false,
        returned: false,
        roll: 0,
      });
    }
  }

  const spills = [];
  if (level.spill) {
    const spot = world.shelves.find((s) => !s.deco) || null;
    spills.push({
      id: `spill-${++entityUid}`,
      x: spot ? spot.interactPoint.x + 0.6 : 0,
      z: spot ? spot.interactPoint.z + 0.9 : world.nav.frontCrossZ,
      progress: 0,
      cleaned: false,
    });
  }

  const fallen = [];
  if (level.fallen) {
    const candidates = world.shelves.filter((s) => !s.deco);
    const shelf = candidates[Math.floor(Math.random() * candidates.length)];
    if (shelf) {
      const dx = shelf.facing === "+x" ? 0.8 : -0.8;
      fallen.push({
        id: `fallen-${++entityUid}`,
        x: shelf.interactPoint.x + dx * 0.3,
        z: shelf.interactPoint.z + 0.3,
        productId: shelf.productId,
        shelfId: shelf.shelfId,
        state: "onFloor",
        resolved: false,
        spin: Math.random() * Math.PI,
      });
    }
  }

  return { carts, spills, fallen };
}

/** Applies the Shelf Capacity upgrade to a level's stock plan before building the world/tasks. */
export function withCapacityUpgrade(level, mult) {
  if (mult === 1) return level;
  const stock = {};
  for (const [id, plan] of Object.entries(level.stock)) {
    stock[id] = { capacity: Math.max(plan.capacity, Math.round(plan.capacity * mult)), start: plan.start };
  }
  return { ...level, stock };
}

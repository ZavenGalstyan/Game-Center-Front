/**
 * Supermarket Rush — lightweight cart handling (no physics engine).
 *
 * A cart is two circles along its long axis (nose + rear) on the X/Z
 * plane. The pushed cart steers by easing its yaw toward the pusher's
 * facing (it swings around like a real cart instead of snapping), is held
 * at a fixed distance in front of the pusher, and is pushed out of static
 * colliders; whatever the cart can't move through is handed back to the
 * pusher, so you can't shove a cart through a shelf. Loose carts get
 * nudged out of the way when bumped by the player, a pushed cart or a
 * customer, sliding and turning a little.
 *
 * Yaw convention: forward = (-sin yaw, -cos yaw), like the player.
 */

export const CART_R = 0.29;
const NOSE = 0.2; // circle offsets from the cart centre along its forward axis
const REAR = -0.16;

const fwd = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];

export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Minimal push that moves circle (x,z,r) out of every AABB collider. */
function circlePush(x, z, r, colliders) {
  let px = 0, pz = 0;
  for (const c of colliders) {
    if (x + r <= c.minX || x - r >= c.maxX || z + r <= c.minZ || z - r >= c.maxZ) continue;
    const cx = Math.max(c.minX, Math.min(x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = x - cx, dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d > 1e-6) {
      if (d < r) { px += (dx / d) * (r - d); pz += (dz / d) * (r - d); }
    } else {
      // centre inside the box: leave along the shallowest axis
      const l = x - c.minX, rr = c.maxX - x, b = z - c.minZ, t = c.maxZ - z;
      const m = Math.min(l, rr, b, t);
      if (m === l) px -= l + r; else if (m === rr) px += rr + r; else if (m === b) pz -= b + r; else pz += t + r;
    }
  }
  return [px, pz];
}

/** Pushes a cart (both circles) out of the colliders; mutates cart.x/z. */
export function resolveCart(cart, colliders) {
  for (let it = 0; it < 3; it++) {
    const [fx, fz] = fwd(cart.yaw || 0);
    const a = circlePush(cart.x + fx * NOSE, cart.z + fz * NOSE, CART_R, colliders);
    const b = circlePush(cart.x + fx * REAR, cart.z + fz * REAR, CART_R, colliders);
    const px = Math.abs(a[0]) > Math.abs(b[0]) ? a[0] : b[0];
    const pz = Math.abs(a[1]) > Math.abs(b[1]) ? a[1] : b[1];
    if (Math.abs(px) < 1e-4 && Math.abs(pz) < 1e-4) return;
    cart.x += px;
    cart.z += pz;
  }
}

/**
 * Moves a pushed cart for one frame. `hold` = cart-centre distance in front
 * of the pusher. Returns the [dx, dz] the pusher must be moved back by
 * because the cart was blocked (0,0 when free).
 */
export function stepPushedCart(cart, player, dt, colliders, hold = 0.66) {
  cart.yaw = lerpAngle(cart.yaw || 0, player.yaw, 1 - Math.exp(-dt * 6.5));
  const [fx, fz] = fwd(cart.yaw);
  const tx = player.x + fx * hold, tz = player.z + fz * hold;
  const k = 1 - Math.exp(-dt * 18);
  const nx = cart.x + (tx - cart.x) * k;
  const nz = cart.z + (tz - cart.z) * k;
  cart.x = nx;
  cart.z = nz;
  resolveCart(cart, colliders);
  const bx = cart.x - nx, bz = cart.z - nz;
  return Math.hypot(bx, bz) > 0.004 ? [bx, bz] : [0, 0];
}

/**
 * Bumps a loose cart away from a circular body (player/customer/another
 * cart's nose). Returns the push the body must take back if the cart was
 * pinned against a collider.
 */
export function bumpLooseCart(cart, bx, bz, br, colliders) {
  const [fx, fz] = fwd(cart.yaw || 0);
  let best = null;
  for (const off of [NOSE, REAR]) {
    const cx = cart.x + fx * off, cz = cart.z + fz * off;
    const dx = cx - bx, dz = cz - bz;
    const d = Math.hypot(dx, dz);
    const pen = br + CART_R - d;
    if (pen > 0 && d > 1e-5 && (!best || pen > best.pen)) best = { pen, nx: dx / d, nz: dz / d, off };
  }
  if (!best) return null;
  const ox = cart.x, oz = cart.z;
  cart.x += best.nx * best.pen;
  cart.z += best.nz * best.pen;
  // off-centre hits turn the cart a little (torque ≈ lever × push)
  const side = best.nx * Math.cos(cart.yaw) - best.nz * Math.sin(cart.yaw);
  cart.yaw += side * best.off * best.pen * 2.2;
  resolveCart(cart, colliders);
  const moved = (cart.x - ox) * best.nx + (cart.z - oz) * best.nz;
  const left = best.pen - moved;
  return left > 0.004 ? [-best.nx * left, -best.nz * left] : null;
}

/** World-space centre of a cart's nose circle (for pushing loose carts with a pushed one). */
export function cartNose(cart) {
  const [fx, fz] = fwd(cart.yaw || 0);
  return [cart.x + fx * NOSE, cart.z + fz * NOSE];
}

/**
 * Moves a walking customer around a cart: one convex circle (no notch to
 * wedge into), pushed out along the normal plus a sideways slide toward the
 * customer's next waypoint, so they walk round it instead of stalling.
 */
const AVOID_R = 0.46;
export function sidestepCart(cart, body, br) {
  const dx = body.x - cart.x, dz = body.z - cart.z;
  const d = Math.hypot(dx, dz);
  const pen = br + AVOID_R - d;
  if (pen <= 0 || d < 1e-5) return;
  const target = body.path && body.path[0];
  // a cart parked right on a waypoint would make it unreachable — walk through instead
  if (target && Math.hypot(target.x - cart.x, target.z - cart.z) < AVOID_R + br + 0.1) return;
  const nx = dx / d, nz = dz / d;
  body.x += nx * pen;
  body.z += nz * pen;
  if (target) {
    let tx = -nz, tz = nx;
    if ((target.x - body.x) * tx + (target.z - body.z) * tz < 0) { tx = -tx; tz = -tz; }
    body.x += tx * pen * 0.8;
    body.z += tz * pen * 0.8;
  }
}

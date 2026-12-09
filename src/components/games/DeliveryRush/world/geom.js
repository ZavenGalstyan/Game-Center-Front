/**
 * Delivery Rush — geometry accumulator.
 *
 * The city is static, so instead of thousands of meshes it is *baked*: every
 * building, kerb, lamp post and tree is appended into one of a few growable
 * vertex buffers and uploaded as a single BufferGeometry. A whole district ends
 * up as ~6 draw calls (opaque / glass / emissive / foliage / road / markings)
 * while still supporting per-object colour, because colour is written per
 * vertex rather than per material.
 *
 * Shapes come from a tiny library of unit primitives created once and then
 * copied+transformed into the buffers — no per-object THREE.Geometry
 * allocation, so baking a district costs a few hundred milliseconds even on a
 * modest laptop.
 */

import * as THREE from "three";

/* --------------------------------------------------------------- primitives */

const _shapes = new Map();

function nonIndexed(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const src = {
    position: g.attributes.position.array,
    normal: g.attributes.normal.array,
    count: g.attributes.position.count,
  };
  g.dispose();
  if (g !== geo) geo.dispose();
  return src;
}

/**
 * Unit primitives, all centred on the origin and 1 unit across unless noted.
 * They are created on first use and cached for the lifetime of the page.
 */
export function shape(name) {
  let s = _shapes.get(name);
  if (s) return s;
  let geo;
  switch (name) {
    case "box":
      geo = new THREE.BoxGeometry(1, 1, 1);
      break;
    case "cyl6":
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1);
      break;
    case "cyl8":
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1);
      break;
    case "cyl12":
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1);
      break;
    case "cyl16":
      geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1);
      break;
    case "taper8": // trunk / lamp column: narrower at the top
      geo = new THREE.CylinderGeometry(0.34, 0.5, 1, 8, 1);
      break;
    case "cone6":
      geo = new THREE.ConeGeometry(0.5, 1, 6, 1);
      break;
    case "cone8":
      geo = new THREE.ConeGeometry(0.5, 1, 8, 1);
      break;
    case "ico0":
      geo = new THREE.IcosahedronGeometry(0.5, 0);
      break;
    case "ico1":
      geo = new THREE.IcosahedronGeometry(0.5, 1);
      break;
    case "dodeca":
      geo = new THREE.DodecahedronGeometry(0.5, 0);
      break;
    case "sphere":
      geo = new THREE.SphereGeometry(0.5, 10, 7);
      break;
    case "wedge":
      geo = wedgeGeometry();
      break;
    case "plane": // 1x1 in the XZ plane, facing +Y
      geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      break;
    case "quad": // 1x1 in the XY plane, facing +Z
      geo = new THREE.PlaneGeometry(1, 1);
      break;
    default:
      geo = new THREE.BoxGeometry(1, 1, 1);
  }
  s = nonIndexed(geo);
  _shapes.set(name, s);
  return s;
}

/** Gable-roof prism: ridge runs along X, 1x1x1, apex at +Y. */
function wedgeGeometry() {
  const g = new THREE.BufferGeometry();
  const v = [];
  const A = [-0.5, -0.5, -0.5], B = [0.5, -0.5, -0.5], C = [0.5, -0.5, 0.5], D = [-0.5, -0.5, 0.5];
  const E = [-0.5, 0.5, 0], F = [0.5, 0.5, 0];
  const tri = (a, b, c) => v.push(...a, ...b, ...c);
  tri(A, B, C); tri(A, C, D);       // underside
  tri(D, C, F); tri(D, F, E);       // +Z slope
  tri(B, A, E); tri(B, E, F);       // -Z slope
  tri(A, D, E);                     // -X gable
  tri(C, B, F);                     // +X gable
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/* -------------------------------------------------------------- accumulator */

class Growable {
  constructor(cap = 4096) {
    this.a = new Float32Array(cap);
    this.n = 0;
  }
  need(extra) {
    if (this.n + extra <= this.a.length) return;
    let cap = this.a.length || 4096;
    while (cap < this.n + extra) cap *= 2;
    const next = new Float32Array(cap);
    next.set(this.a.subarray(0, this.n));
    this.a = next;
  }
  view() {
    return this.a.subarray(0, this.n);
  }
}

const _m = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

export class MeshAcc {
  constructor(cap = 8192) {
    this.pos = new Growable(cap * 3);
    this.nrm = new Growable(cap * 3);
    this.col = new Growable(cap * 3);
    this.verts = 0;
  }

  get empty() {
    return this.verts === 0;
  }

  /**
   * Append a unit primitive transformed into place.
   *
   * @param name   primitive id from shape()
   * @param p      [x, y, z] centre
   * @param s      [sx, sy, sz] size
   * @param color  linear [r, g, b]
   * @param rot    yaw, or [rx, ry, rz]
   */
  add(name, p, s, color, rot = 0) {
    const src = shape(name);
    if (Array.isArray(rot)) _e.set(rot[0], rot[1], rot[2], "YXZ");
    else _e.set(0, rot, 0, "YXZ");
    _q.setFromEuler(_e);
    _v.set(p[0], p[1], p[2]);
    _s.set(s[0], s[1], s[2]);
    _m.compose(_v, _q, _s);
    _nm.getNormalMatrix(_m);
    this._append(src, _m, _nm, color);
    return this;
  }

  /** Axis-aligned box given by min/max on X/Z plus a base Y and height. */
  boxRect(x0, z0, x1, z1, y0, h, color) {
    return this.add(
      "box",
      [(x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2],
      [Math.abs(x1 - x0), h, Math.abs(z1 - z0)],
      color,
    );
  }

  /** Flat, upward-facing quad — the fast path for road surface and paint. */
  quadY(x0, z0, x1, z1, y, color) {
    this._quad(
      [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1],
      [0, 1, 0],
      color,
    );
    return this;
  }

  /** Arbitrary upward-facing quad from four XZ corners (counter-clockwise). */
  quadYPoints(a, b, c, d, y, color) {
    this._quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, 1, 0], color);
    return this;
  }

  _quad(a, b, c, d, n, col) {
    const P = this.pos, N = this.nrm, C = this.col;
    P.need(18); N.need(18); C.need(18);
    const p = P.a, nn = N.a, cc = C.a;
    let i = P.n, j = N.n, k = C.n;
    const push = (v) => {
      p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2];
      nn[j++] = n[0]; nn[j++] = n[1]; nn[j++] = n[2];
      cc[k++] = col[0]; cc[k++] = col[1]; cc[k++] = col[2];
    };
    // Corners arrive in ring order (x0z0 -> x1z0 -> x1z1 -> x0z1). Emitting
    // them in that order winds the triangles clockwise as seen from above, so
    // every road, kerb top and lane marking would be back-face culled. The
    // reversed order below puts the front face where the normal points.
    push(a); push(c); push(b);
    push(a); push(d); push(c);
    P.n = i; N.n = j; C.n = k;
    this.verts += 6;
  }

  _append(src, m, nm, col) {
    const count = src.count;
    const P = this.pos, N = this.nrm, C = this.col;
    P.need(count * 3); N.need(count * 3); C.need(count * 3);
    const sp = src.position, sn = src.normal;
    const p = P.a, nn = N.a, cc = C.a;
    const me = m.elements, ne = nm.elements;
    let i = P.n, j = N.n, k = C.n;
    const r = col[0], g = col[1], b = col[2];
    for (let v = 0; v < count; v++) {
      const x = sp[v * 3], y = sp[v * 3 + 1], z = sp[v * 3 + 2];
      p[i++] = me[0] * x + me[4] * y + me[8] * z + me[12];
      p[i++] = me[1] * x + me[5] * y + me[9] * z + me[13];
      p[i++] = me[2] * x + me[6] * y + me[10] * z + me[14];
      const nx = sn[v * 3], ny = sn[v * 3 + 1], nz = sn[v * 3 + 2];
      let ox = ne[0] * nx + ne[3] * ny + ne[6] * nz;
      let oy = ne[1] * nx + ne[4] * ny + ne[7] * nz;
      let oz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
      const len = Math.hypot(ox, oy, oz) || 1;
      nn[j++] = ox / len; nn[j++] = oy / len; nn[j++] = oz / len;
      cc[k++] = r; cc[k++] = g; cc[k++] = b;
    }
    P.n = i; N.n = j; C.n = k;
    this.verts += count;
  }

  /** One flat-shaded-normal triangle with per-vertex normals. */
  _tri(a, b, c, na, nb, nc, ca, cb, cc2) {
    const P = this.pos, N = this.nrm, C = this.col;
    P.need(9); N.need(9); C.need(9);
    const vs = [a, b, c], ns = [na, nb, nc], cs = [ca, cb, cc2];
    for (let t = 0; t < 3; t++) {
      P.a[P.n++] = vs[t][0]; P.a[P.n++] = vs[t][1]; P.a[P.n++] = vs[t][2];
      N.a[N.n++] = ns[t][0]; N.a[N.n++] = ns[t][1]; N.a[N.n++] = ns[t][2];
      C.a[C.n++] = cs[t][0]; C.a[C.n++] = cs[t][1]; C.a[C.n++] = cs[t][2];
    }
    this.verts += 3;
  }

  /**
   * Smooth rounded hull lofted along +Z. Each section is a squircle ring
   * (`n` = squareness: 2 is an ellipse, 6 is almost a box) spanning y0..y1 with
   * half-width hw, so a car body gets curved flanks and a crowned bonnet from a
   * handful of sections. `col` is a linear rgb triple or fn(v) with v in -1..1
   * going from underside to roof, used to bake a cheap dark-below shading.
   * Sections must be in ascending z.
   */
  loft(sections, col, { n = 3.2, seg = 16, caps = true } = {}) {
    const e = 2 / n;
    const rings = sections.map((s) => {
      const yc = (s.y0 + s.y1) / 2, hh = Math.max(0.001, (s.y1 - s.y0) / 2), hw = Math.max(0.001, s.hw);
      const ring = [];
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const c = Math.cos(a), sn = Math.sin(a);
        const sc = Math.sign(c) * Math.abs(c) ** e, ss = Math.sign(sn) * Math.abs(sn) ** e;
        const gx = Math.sign(c) * Math.abs(c) ** (2 - e) / hw, gy = Math.sign(sn) * Math.abs(sn) ** (2 - e) / hh;
        const gl = Math.hypot(gx, gy) || 1;
        ring.push({ p: [(s.cx || 0) + hw * sc, yc + hh * ss, s.z], nn: [gx / gl, gy / gl, 0], v: ss });
      }
      return ring;
    });
    const cf = typeof col === "function" ? col : () => col;
    for (let i = 0; i < rings.length - 1; i++) {
      const A = rings[i], B = rings[i + 1];
      const dz = sections[i + 1].z - sections[i].z;
      for (let k = 0; k < seg; k++) {
        const k2 = (k + 1) % seg;
        const q = [A[k], A[k2], B[k2], B[k]];
        // tilt normals along the surface slope between sections so the hull
        // shades as one continuous skin rather than a stack of rings
        const nz = (r, s) => {
          const dr = [B[s].p[0] - A[s].p[0], B[s].p[1] - A[s].p[1]];
          return [r.nn[0], r.nn[1], -(r.nn[0] * dr[0] + r.nn[1] * dr[1]) / (dz || 1)];
        };
        const n0 = nz(A[k], k), n1 = nz(A[k2], k2), n2 = nz(B[k2], k2), n3 = nz(B[k], k);
        const nm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        this._tri(q[0].p, q[1].p, q[2].p, nm(n0), nm(n1), nm(n2), cf(q[0].v), cf(q[1].v), cf(q[2].v));
        this._tri(q[0].p, q[2].p, q[3].p, nm(n0), nm(n2), nm(n3), cf(q[0].v), cf(q[2].v), cf(q[3].v));
      }
    }
    if (caps) {
      for (const [ri, sgn] of [[0, -1], [rings.length - 1, 1]]) {
        const R = rings[ri], s = sections[ri];
        const ctr = [s.cx || 0, (s.y0 + s.y1) / 2, s.z], nrm = [0, 0, sgn];
        for (let k = 0; k < seg; k++) {
          const a = R[k], b = R[(k + 1) % seg];
          const [p1, p2] = sgn > 0 ? [a, b] : [b, a];
          this._tri(ctr, p1.p, p2.p, nrm, nrm, nrm, cf(0), cf(p1.v), cf(p2.v));
        }
      }
    }
    return this;
  }

  /** Hand the accumulated vertices to the GPU as one BufferGeometry. */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.pos.view()), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(this.nrm.view()), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.col.view()), 3));
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * A named bundle of accumulators — one per material channel. Callers just
 * write into `acc.opaque`, `acc.glass`, ... and bake() turns them into meshes.
 */
export function createChannels(names) {
  const out = {};
  for (const n of names) out[n] = new MeshAcc();
  return out;
}

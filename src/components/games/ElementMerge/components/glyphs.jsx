/**
 * Element Merge — hand-made flat illustrations, one per element (64x64
 * viewBox). Pure static SVG, no gradients or filters, so hundreds can be on
 * screen at once at no cost. Shared helpers (cloud, drop, tree, house…)
 * keep related elements visually consistent. Anything missing here falls
 * back to the procedural icon in icons.jsx.
 */
const C = {
  fo: "#ff8a1f", fy: "#ffd23f", red: "#e8452c", w: "#38a9ec", wd: "#1f6fb8", wl: "#a8e6ff",
  e: "#a0703f", ed: "#6e4a28", st: "#9aa3ad", sd: "#646d79", lf: "#4cbf56", ld: "#2e8a3c",
  tr: "#8a5a32", sa: "#f1d08a", sn: "#f4f8ff", m: "#b9c3cf", md: "#6f7a88", g: "#f5c542",
  p: "#a78bfa", n: "#27235e", sk: "#f1c39b", wh: "#ffffff", dk: "#1f2233", pk: "#f58fb0",
};

const cloud = (x, y, s = 1, f = "#eef4fb") => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M-18 8a8 8 0 0 1 2-15.6A11 11 0 0 1 4-12a9 9 0 0 1 14 4 8 8 0 0 1 0 16Z" fill={f} />
);
const drop = (x, y, s = 1, f = C.w) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-14c5 8 9 13 9 18a9 9 0 0 1-18 0c0-5 4-10 9-18Z" fill={f} />
);
const tree = (x, y, s = 1, f = C.lf) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2.5" y="2" width="5" height="12" rx="1" fill={C.tr} />
    <circle cx="0" cy="-4" r="11" fill={f} />
    <circle cx="-4" cy="-7" r="4" fill="#fff" opacity=".18" />
  </g>
);
const pine = (x, y, s = 1, f = C.ld) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2" y="8" width="4" height="7" fill={C.tr} />
    <path d="M0-16 12 9H-12Z" fill={f} />
  </g>
);
const house = (x, y, s = 1, wall = "#f3e3c3", roof = C.red) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-12" y="-4" width="24" height="18" fill={wall} />
    <path d="M-15-3 0-16 15-3Z" fill={roof} />
    <rect x="-3" y="4" width="6" height="10" fill={C.tr} />
    <rect x="-10" y="0" width="5" height="5" fill={C.wl} />
  </g>
);
const planet = (cx, cy, r, f, ring) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={f} />
    <circle cx={cx - r * 0.35} cy={cy - r * 0.35} r={r * 0.3} fill="#fff" opacity=".2" />
    {ring && <ellipse cx={cx} cy={cy} rx={r * 1.7} ry={r * 0.45} fill="none" stroke={ring} strokeWidth="3" transform={`rotate(-18 ${cx} ${cy})`} />}
  </g>
);
const star = (x, y, s = 1, f = C.g) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-12 3.5-3.7 12-3.7 5.2 1.6 7.6 10 0 5 -7.6 10-5.2 1.6-12-3.7-3.5-3.7Z" fill={f} />
);
const bolt = (x, y, s = 1, f = C.fy) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M3-16-9 2h8l-4 14L11-4H3Z" fill={f} />
);
const wave = (y, f = C.w) => <path d={`M4 ${y}q7-6 14 0t14 0 14 0 14 0V60H4Z`} fill={f} />;
const mountain = (f = C.st, snow = C.sn) => (
  <g>
    <path d="M4 54 24 16l10 16 6-8 20 30Z" fill={f} />
    <path d="M24 16l-6 11 4 2 3-3 3 4 3-3Z" fill={snow} />
  </g>
);
const screen = (inner) => (
  <g>
    <rect x="8" y="12" width="48" height="32" rx="3" fill={C.dk} />
    <rect x="11" y="15" width="42" height="26" rx="1.5" fill="#2b5c8a" />
    <rect x="28" y="44" width="8" height="6" fill={C.md} />
    <rect x="20" y="50" width="24" height="4" rx="2" fill={C.m} />
    {inner}
  </g>
);
const coin = (x, y, r = 10) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#d9a521" />
    <circle cx={x} cy={y} r={r * 0.75} fill={C.g} />
    <rect x={x - 1.5} y={y - r * 0.45} width="3" height={r * 0.9} rx="1" fill="#d9a521" />
  </g>
);
const head = (f, ears, extra) => (
  <g>
    {ears}
    <ellipse cx="32" cy="36" rx="17" ry="16" fill={f} />
    <circle cx="25" cy="33" r="2.4" fill={C.dk} />
    <circle cx="39" cy="33" r="2.4" fill={C.dk} />
    {extra}
  </g>
);
const gear = (x, y, r, f = C.m) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 45, 90, 135].map((a) => <rect key={a} x={-r * 0.22} y={-r * 1.25} width={r * 0.44} height={r * 2.5} rx="1.5" fill={f} transform={`rotate(${a})`} />)}
    <circle r={r} fill={f} />
    <circle r={r * 0.4} fill={C.md} />
  </g>
);

export const GLYPHS = {
  /* ------------------------------------------------------------- PRIMAL */
  heat: () => (<g><circle cx="32" cy="32" r="12" fill={C.fo} />{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M32 6q4 4 0 8t0 8" fill="none" stroke={C.red} strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} 32 32)`} />)}</g>),
  sea: () => (<g>{wave(30, C.wl)}{wave(38, C.w)}{wave(47, C.wd)}</g>),
  land: () => (<g><path d="M4 40q14-8 28-4t28-2V56H4Z" fill={C.e} /><path d="M4 40q14-8 28-4t28-2v5q-14 3-28 0T4 45Z" fill={C.lf} /></g>),
  wind: () => (<g fill="none" stroke="#cfe9ff" strokeWidth="4" strokeLinecap="round"><path d="M6 24h30a6 6 0 1 0-6-6" /><path d="M6 34h44a6 6 0 1 1-6 6" /><path d="M10 44h18" /></g>),
  steam: () => (<g><path d="M14 46h36l-4 10H18Z" fill={C.md} /><rect x="12" y="42" width="40" height="5" rx="2" fill={C.m} />{[22, 32, 42].map((x) => <path key={x} d={`M${x} 38q-5-6 0-12t0-14`} fill="none" stroke="#e8f2fb" strokeWidth="4" strokeLinecap="round" />)}</g>),
  lava: () => (<g><path d="M4 50q8-12 18-6t18-8 20 4V58H4Z" fill="#7a2410" /><path d="M8 52q8-8 16-4t16-6 16 2" fill="none" stroke={C.fo} strokeWidth="5" strokeLinecap="round" /><circle cx="22" cy="32" r="4" fill={C.fo} /><circle cx="40" cy="24" r="3" fill={C.fy} /></g>),
  energy: () => (<g><circle cx="32" cy="32" r="24" fill="#3b2f7a" /><circle cx="32" cy="32" r="18" fill="none" stroke={C.p} strokeWidth="2" />{bolt(32, 32, 1.2)}</g>),
  mud: () => (<g><ellipse cx="32" cy="44" rx="27" ry="12" fill={C.ed} /><ellipse cx="30" cy="42" rx="20" ry="7" fill="#82593a" /><circle cx="22" cy="40" r="2.5" fill="#a87b52" /><circle cx="40" cy="44" r="2" fill="#a87b52" /></g>),
  cloud: () => (<g>{cloud(32, 32, 1.3)}</g>),
  dust: () => (<g fill="#c9a877">{[[14, 30, 3], [24, 22, 2], [32, 34, 4], [44, 26, 2.5], [50, 38, 3], [22, 44, 2.5], [38, 46, 2], [12, 40, 1.5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity={0.5 + (i % 3) * 0.2} />)}</g>),
  stone: () => (<g><path d="M8 48 14 26 30 16l18 6 8 20-10 12H16Z" fill={C.st} /><path d="M30 16l18 6-6 10-14-4Z" fill="#c2c9d1" /><path d="M16 54l12-14 18 2" fill="none" stroke={C.sd} strokeWidth="2" /></g>),
  rain: () => (<g>{cloud(32, 24, 1.1, "#c9d6e6")}{[20, 32, 44].map((x, i) => <g key={x}>{drop(x, 50 + (i % 2) * 4, 0.45)}</g>)}</g>),
  cold: () => (<g stroke="#bfe8ff" strokeWidth="3.5" strokeLinecap="round">{[0, 60, 120].map((a) => <g key={a} transform={`rotate(${a} 32 32)`}><path d="M32 8v48" /><path d="M26 13l6 6 6-6M26 51l6-6 6 6" fill="none" /></g>)}</g>),
  ice: () => (<g><path d="M14 22 32 12l18 10v22L32 54 14 44Z" fill="#bfe8ff" /><path d="M32 32 14 22 32 12l18 10Z" fill="#e6f7ff" /><path d="M32 32v22L50 44V22Z" fill="#8fd0f2" /></g>),
  storm: () => (<g>{cloud(32, 24, 1.25, "#5d6577")}{bolt(32, 46, 0.8)}</g>),
  lightning: () => (<g>{bolt(32, 32, 1.8)}</g>),

  /* -------------------------------------------------------------- WORLD */
  sand: () => (<g><path d="M6 52q14-24 26-24t26 24Z" fill={C.sa} /><g fill="#d9b46a">{[[24, 42], [32, 36], [40, 44], [30, 48], [18, 49], [46, 50]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.4" />)}</g></g>),
  glass: () => (<g><path d="M18 10h28l-4 44H22Z" fill="#cdeefc" opacity=".75" /><path d="M18 10h28l-4 44H22Z" fill="none" stroke="#8fd0f2" strokeWidth="2.5" /><path d="M24 16l2 32" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" /></g>),
  metal: () => (<g><path d="M8 44 18 28h28l10 16Z" fill={C.m} /><path d="M8 44h48v8H8Z" fill={C.md} /><path d="M20 31h12" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".7" /></g>),
  soil: () => (<g><path d="M6 50q4-14 26-14t26 14Z" fill="#5e3d22" /><path d="M32 36v-8" stroke={C.ld} strokeWidth="2.5" /><path d="M32 30q-8-2-8-8 8 0 8 8 0-8 8-8 0 6-8 8Z" fill={C.lf} /><circle cx="22" cy="46" r="1.5" fill="#86603e" /><circle cx="42" cy="45" r="1.5" fill="#86603e" /></g>),
  mountain: () => mountain(),
  hill: () => (<g><path d="M2 54q16-34 34-24t26 24Z" fill="#6ec06a" /><path d="M2 54q16-34 34-24" fill="none" stroke="#8ed58a" strokeWidth="3" /></g>),
  valley: () => (<g><path d="M2 54 14 14l12 26 6 6 6-6 12-26 12 40Z" fill={C.st} /><path d="M22 54q10-10 20 0Z" fill={C.lf} /></g>),
  river: () => (<g><path d="M4 54h56V40q-14 4-22-6T22 16Q14 10 4 12Z" fill="#7cc576" /><path d="M24 8q-8 10 4 20t2 26h10q8-14-4-26T32 8Z" fill={C.w} /></g>),
  canyon: () => (<g><path d="M2 54V20l12-4 6 12 4 26Z" fill="#c4622d" /><path d="M62 54V24l-10-6-8 14-4 22Z" fill="#b2542a" /><path d="M24 54q8-6 16 0Z" fill={C.w} /></g>),
  cliff: () => (<g><path d="M4 18h30l4 10-4 8 6 18H4Z" fill={C.st} /><path d="M4 18h30v4H4Z" fill={C.lf} /><path d="M38 54h22V40q-10-6-22 0Z" fill={C.w} /></g>),
  cave: () => (<g><path d="M4 54q4-40 28-40t28 40Z" fill={C.st} /><path d="M18 54q2-20 14-20t14 20Z" fill={C.dk} /></g>),
  desert: () => (<g><circle cx="46" cy="18" r="8" fill={C.fy} /><path d="M2 46q14-12 30-4t30-4V58H2Z" fill={C.sa} /><path d="M2 52q20-8 40 0t20-2V58H2Z" fill="#e0b964" /></g>),
  oasis: () => (<g><path d="M2 48q30-10 60 0V58H2Z" fill={C.sa} /><ellipse cx="34" cy="50" rx="18" ry="5" fill={C.w} /><path d="M22 48q-2-16 2-26" stroke={C.tr} strokeWidth="3.5" fill="none" /><path d="M24 22q-10-6-16 2 8-2 16-2 0-10 12-12-10 6-12 12 10-2 14 6-8-6-14-6Z" fill={C.lf} /></g>),
  island: () => (<g>{wave(46)}<path d="M14 48q18-16 36 0Z" fill={C.sa} /><path d="M32 44q2-14-4-24" stroke={C.tr} strokeWidth="3" fill="none" /><path d="M28 20q-10-4-14 4 6-3 14-4 0-8 10-8-8 4-10 8 8 0 10 8-6-6-10-8Z" fill={C.lf} /></g>),
  beach: () => (<g><path d="M2 40q30 10 60-6V58H2Z" fill={C.sa} /><path d="M2 40q30 10 60-6V24q-30 16-60 8Z" fill={C.w} /><path d="M40 52 44 28" stroke={C.tr} strokeWidth="2" /><path d="M32 30q12-12 24 2Z" fill={C.red} /></g>),
  coast: () => (<g><path d="M2 54V26q14-4 22 6t10 22Z" fill="#7cc576" /><path d="M2 30q14-4 22 6" stroke={C.sa} strokeWidth="4" fill="none" /><path d="M34 54q-2-16-10-22l38 0V54Z" fill={C.w} /></g>),
  ocean: () => (<g><rect x="4" y="22" width="56" height="34" rx="6" fill={C.wd} />{wave(30, C.w)}<path d="M4 40q7-6 14 0t14 0 14 0 14 0" fill="none" stroke={C.wl} strokeWidth="2.5" /></g>),
  lake: () => (<g><ellipse cx="32" cy="38" rx="28" ry="16" fill="#7cc576" /><ellipse cx="32" cy="38" rx="21" ry="10" fill={C.w} /><path d="M20 36h10M34 41h8" stroke={C.wl} strokeWidth="2" strokeLinecap="round" /></g>),
  waterfall: () => (<g><path d="M4 14h22v40H4ZM40 14h20v40H40Z" fill={C.st} /><rect x="24" y="12" width="18" height="38" fill={C.w} /><path d="M28 16v30M36 16v30" stroke={C.wl} strokeWidth="2" /><ellipse cx="33" cy="52" rx="18" ry="5" fill={C.wl} /></g>),
  glacier: () => (<g>{wave(48)}<path d="M6 48 18 18l10 10 8-14 20 34Z" fill="#bfe8ff" /><path d="M18 18l10 10 8-14 4 8-10 12-6-4Z" fill="#e6f7ff" /></g>),
  snow: () => (<g stroke={C.sn} strokeWidth="3" strokeLinecap="round">{[0, 60, 120].map((a) => <g key={a} transform={`rotate(${a} 32 32)`}><path d="M32 8v48" /><path d="M27 14l5 5 5-5M27 50l5-5 5 5" fill="none" /></g>)}<circle cx="32" cy="32" r="3" fill={C.sn} /></g>),
  avalanche: () => (<g>{mountain()}<g fill={C.sn}><circle cx="44" cy="40" r="6" /><circle cx="52" cy="48" r="4.5" /><circle cx="36" cy="48" r="4" /></g></g>),
  volcano: () => (<g><path d="M30 14q-6-6 0-10 8 2 4 8" fill="#8a8f99" opacity=".8" /><path d="M4 56 24 18h16l20 38Z" fill="#6b4a3a" /><path d="M24 18h16l-4 8-4-3-4 5-2-4Z" fill={C.fo} /><path d="M30 24q-2 12-8 20" stroke={C.fo} strokeWidth="3" fill="none" /></g>),
  geyser: () => (<g><ellipse cx="32" cy="52" rx="26" ry="6" fill="#8b9a6b" /><path d="M26 52q-2-26 6-42 8 16 6 42Z" fill="#e8f6ff" /><path d="M29 50q0-20 3-34" stroke={C.wl} strokeWidth="2" fill="none" />{cloud(32, 14, 0.6)}</g>),
  crystal: () => (<g><path d="M24 54 18 26l8-14 8 14-4 28Z" fill="#c48bfa" /><path d="M36 54l2-22 8-10 6 12-6 20Z" fill="#9f6cf0" /><path d="M26 12l8 14-8 2Z" fill="#e4ccff" /></g>),
  gem: () => (<g><path d="M14 24 22 12h20l8 12-18 30Z" fill="#38d6c4" /><path d="M14 24h36L32 54Z" fill="#20b0a2" /><path d="M22 12l4 12h12l4-12" fill="#8ff0e4" /></g>),
  coal: () => (<g><path d="M8 46 16 24l18-6 18 12 4 18-14 8H18Z" fill="#2b2d33" /><path d="M16 24l18-6 4 8-14 6Z" fill="#4a4d57" /><circle cx="38" cy="40" r="3" fill={C.fo} opacity=".7" /></g>),
  salt: () => (<g><path d="M8 52q24-30 48 0Z" fill="#f1f3f8" />{[[18, 46], [30, 40], [40, 46], [26, 48], [34, 34]].map(([x, y], i) => <rect key={i} x={x} y={y} width="5" height="5" fill="#d7dde8" transform={`rotate(20 ${x} ${y})`} />)}</g>),
  clay: () => (<g><path d="M22 14h20v6q10 6 10 18 0 16-20 16T12 38q0-12 10-18Z" fill="#c97b4a" /><path d="M16 34h32" stroke="#a65d33" strokeWidth="3" /><rect x="20" y="10" width="24" height="5" rx="2" fill="#a65d33" /></g>),
  ore: () => (<g><path d="M8 48 14 24l20-8 18 10 4 22-14 8H18Z" fill={C.sd} /><g fill={C.g}><circle cx="24" cy="32" r="3" /><circle cx="38" cy="28" r="2.5" /><circle cx="34" cy="44" r="3.5" /><circle cx="46" cy="40" r="2" /></g></g>),
  magma: () => (<g><circle cx="32" cy="34" r="22" fill="#7a2410" /><path d="M14 30q8 4 12-4t14 2 10 10M18 44q8-4 14 2t12-2" fill="none" stroke={C.fo} strokeWidth="3.5" strokeLinecap="round" /><circle cx="40" cy="24" r="3" fill={C.fy} /></g>),
  obsidian: () => (<g><path d="M20 56 12 30 28 8l20 16-6 32Z" fill="#1d1830" /><path d="M28 8l20 16-14 6Z" fill="#4b3d7a" /><path d="M20 30l8-16" stroke="#7a6cc0" strokeWidth="2" /></g>),
  reef: () => (<g><rect x="4" y="10" width="56" height="46" rx="8" fill="#1c76b0" /><path d="M14 56V40q-6-6-2-12M14 40q6-4 6-12M30 56V34q-6-6-4-14M30 34q8-4 8-12M46 56V42q6-4 6-12" stroke="#ff7f6b" strokeWidth="4" strokeLinecap="round" fill="none" /></g>),
  plateau: () => (<g><path d="M4 56 12 24h40l8 32Z" fill="#c8794a" /><path d="M12 24h40l-2 6H14Z" fill={C.lf} /><path d="M10 40h44" stroke="#a65d33" strokeWidth="2" /></g>),
  pearl: () => (<g><path d="M6 44q4-22 26-22t26 22q-26 14-52 0Z" fill="#e7c6d6" /><circle cx="32" cy="38" r="11" fill="#fbf6ff" /><circle cx="28" cy="34" r="3.5" fill="#fff" /><circle cx="32" cy="38" r="11" fill="none" stroke="#d9c7f0" strokeWidth="1.5" /></g>),

  /* ------------------------------------------------------------- NATURE */
  plant: () => (<g><path d="M18 56h28l-4-12H22Z" fill="#c97b4a" /><path d="M32 44V26" stroke={C.ld} strokeWidth="3" /><path d="M32 32q-14 0-14-12 14 0 14 12ZM32 28q12 0 12-12-12 0-12 12Z" fill={C.lf} /></g>),
  tree: () => tree(32, 32, 1.8),
  forest: () => (<g>{pine(18, 34, 1.1)}{pine(46, 34, 1.1)}{pine(32, 38, 1.3, "#3a9e48")}</g>),
  wood: () => (<g><path d="M10 26h40v16H10Z" fill={C.tr} transform="rotate(-10 30 34)" /><ellipse cx="50" cy="31" rx="7" ry="8" fill="#d9a46a" transform="rotate(-10 30 34)" /><ellipse cx="50" cy="31" rx="3" ry="4" fill="none" stroke={C.tr} strokeWidth="1.5" transform="rotate(-10 30 34)" /></g>),
  seed: () => (<g><ellipse cx="32" cy="36" rx="12" ry="17" fill="#b07a40" transform="rotate(25 32 36)" /><path d="M28 24q6 10 2 24" stroke="#8a5a2c" strokeWidth="2" fill="none" /><path d="M40 20q2-8 10-8-2 8-10 8Z" fill={C.lf} /></g>),
  grass: () => (<g fill={C.lf}><path d="M8 56q4-24 8-30-1 14 2 30ZM18 56q2-30 10-40-4 20-4 40ZM30 56q0-26 6-34-2 18 0 34ZM40 56q4-20 12-26-6 12-6 26ZM50 56q2-12 8-18-3 8-2 18Z" /></g>),
  flower: () => (<g><path d="M32 36v20" stroke={C.ld} strokeWidth="3" /><path d="M32 48q8-8 14-4-6 6-14 4Z" fill={C.lf} />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="32" cy="16" rx="6" ry="9" fill={C.pk} transform={`rotate(${a} 32 26)`} />)}<circle cx="32" cy="26" r="5" fill={C.fy} /></g>),
  moss: () => (<g><path d="M6 52q4-18 26-18t26 18Z" fill={C.st} /><path d="M10 44q6-12 22-12t22 12q-4-2-8 1-4-3-7 0-4-3-7 0-4-3-7 0-4-3-7 0-4-2-8-1Z" fill="#6cae3e" /></g>),
  mushroom: () => (<g><path d="M26 34h12l2 20H24Z" fill="#f4ead8" /><path d="M8 36q2-24 24-24t24 24Z" fill={C.red} /><circle cx="22" cy="26" r="3.5" fill="#fff" /><circle cx="36" cy="20" r="3" fill="#fff" /><circle cx="44" cy="30" r="2.5" fill="#fff" /></g>),
  fruit: () => (<g><path d="M32 18q-14-6-20 8t8 26q6 4 12 0 6 4 12 0 14-12 8-26t-20-8Z" fill={C.red} /><path d="M32 18q0-6 4-10" stroke={C.tr} strokeWidth="2.5" fill="none" /><path d="M34 14q8-6 14 0-8 4-14 0Z" fill={C.lf} /><ellipse cx="22" cy="28" rx="3" ry="5" fill="#fff" opacity=".35" /></g>),
  vine: () => (<g><path d="M14 6q20 10 8 22t10 24" stroke={C.ld} strokeWidth="3" fill="none" />{[[22, 12], [16, 26], [28, 36], [22, 48]].map(([x, y], i) => <path key={i} d={`M${x} ${y}q10-4 14 4-10 4-14-4Z`} fill={C.lf} />)}</g>),
  berry: () => (<g><path d="M32 10q2 8 0 14" stroke={C.ld} strokeWidth="2" /><path d="M32 12q8-4 12 2-6 2-12-2Z" fill={C.lf} /><g fill="#6d3fc4">{[[26, 30], [38, 30], [32, 40], [22, 42], [42, 42], [32, 52]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" />)}</g><circle cx="24" cy="28" r="2" fill="#fff" opacity=".5" /></g>),
  wheat: () => (<g><path d="M32 58V12" stroke="#c99a3c" strokeWidth="2.5" />{[14, 22, 30, 38].map((y) => <g key={y} fill="#e8b84a"><ellipse cx="27" cy={y} rx="4" ry="6" transform={`rotate(-30 27 ${y})`} /><ellipse cx="37" cy={y} rx="4" ry="6" transform={`rotate(30 37 ${y})`} /></g>)}</g>),
  corn: () => (<g><path d="M20 56q-6-24 12-34-6 14-4 34Z" fill={C.lf} /><path d="M44 56q6-24-12-34 6 14 4 34Z" fill={C.ld} /><ellipse cx="32" cy="30" rx="8" ry="20" fill={C.fy} /><path d="M27 18h10M26 26h12M26 34h12M27 42h10" stroke="#e0a92a" strokeWidth="1.5" /></g>),
  cactus: () => (<g><rect x="26" y="12" width="12" height="44" rx="6" fill="#3fa858" /><path d="M26 36h-8a5 5 0 0 1-5-5V22" stroke="#3fa858" strokeWidth="8" strokeLinecap="round" fill="none" /><path d="M38 30h7a5 5 0 0 0 5-5v-6" stroke="#3fa858" strokeWidth="8" strokeLinecap="round" fill="none" /><ellipse cx="32" cy="58" rx="16" ry="3" fill={C.sa} /></g>),
  swamp: () => (<g><path d="M2 44q30-6 60 0V58H2Z" fill="#4f6b3a" /><path d="M8 48q6-2 12 0M36 52q8-2 14 0" stroke="#7a9a5a" strokeWidth="2" fill="none" /><path d="M16 44V18M22 44V24M46 44V20" stroke="#6b8f3a" strokeWidth="2.5" /><g fill="#7a4a2a"><rect x="14" y="16" width="4" height="10" rx="2" /><rect x="44" y="18" width="4" height="10" rx="2" /></g></g>),
  leaf: () => (<g><path d="M12 52Q8 18 52 10q2 40-40 42Z" fill={C.lf} /><path d="M12 52 44 20M24 40h10M30 34l-2-10" stroke={C.ld} strokeWidth="2.5" fill="none" /></g>),
  pollen: () => (<g fill={C.fy}>{[[20, 22, 5], [36, 18, 4], [44, 32, 6], [28, 36, 7], [18, 46, 4], [40, 48, 5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}<g fill="#e0a92a">{[[28, 36], [44, 32]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" />)}</g></g>),
  garden: () => (<g><path d="M4 40h56v16H4Z" fill="#6ec06a" />{[12, 26, 40, 52].map((x, i) => <g key={x}><path d={`M${x} 40V28`} stroke={C.ld} strokeWidth="2" /><circle cx={x} cy="26" r="5" fill={[C.pk, C.fy, C.red, C.p][i]} /></g>)}<path d="M4 46h56M8 42v14M20 42v14M32 42v14M44 42v14M56 42v14" stroke="#f3e3c3" strokeWidth="2" /></g>),
  root: () => (<g><path d="M4 22h56" stroke="#5e3d22" strokeWidth="2" /><path d="M32 6q-12 0-12 12h24Q44 6 32 6Z" fill={C.lf} /><path d="M32 18v14q-4 8-12 12m12-12q4 10 12 12M32 32v22M26 40l-8 2M38 46l6 6" stroke="#c9a06a" strokeWidth="3" strokeLinecap="round" fill="none" /></g>),
  thorn: () => (<g><path d="M14 56Q30 34 46 8" stroke="#5a7a2a" strokeWidth="4" fill="none" /><path d="M22 44l-8-4 10-2ZM30 32l10 0-6-6ZM36 24l-8-6 10 0ZM42 14l8 2-6 4Z" fill="#7a9a3a" /></g>),
  herb: () => (<g><path d="M32 58V14" stroke={C.ld} strokeWidth="2.5" />{[[18, 0], [28, 1], [38, 0], [46, 1]].map(([y, s], i) => <ellipse key={i} cx={s ? 40 : 24} cy={y} rx="9" ry="4.5" fill={i % 2 ? "#7ccf6a" : C.lf} transform={`rotate(${s ? -30 : 30} ${s ? 40 : 24} ${y})`} />)}</g>),
  fern: () => (<g><path d="M14 58Q24 30 50 10" stroke={C.ld} strokeWidth="2.5" fill="none" />{[0, 1, 2, 3, 4, 5].map((i) => <g key={i} fill={C.lf}><ellipse cx={20 + i * 5.5} cy={46 - i * 6.5} rx="7" ry="2.6" transform={`rotate(${-60 + i * 4} ${20 + i * 5.5} ${46 - i * 6.5})`} /><ellipse cx={24 + i * 5.5} cy={50 - i * 6.5} rx="7" ry="2.6" transform={`rotate(${20 + i * 4} ${24 + i * 5.5} ${50 - i * 6.5})`} /></g>)}</g>),
  bamboo: () => (<g>{[22, 36].map((x, j) => <g key={x}><rect x={x - 4} y={6 + j * 6} width="8" height={50 - j * 6} rx="3" fill="#7cc04a" />{[18, 30, 42].map((y) => <rect key={y} x={x - 5} y={y + j * 4} width="10" height="2.5" fill="#4e8a2a" />)}</g>)}<path d="M40 18q10-6 16 0-8 2-16 0Z" fill={C.lf} /></g>),
  jungle: () => (<g><rect x="4" y="6" width="56" height="50" rx="8" fill="#1f5e34" /><path d="M8 56q6-30 20-36M56 56q-6-28-22-34" stroke={C.tr} strokeWidth="3" fill="none" /><path d="M8 20q14-10 26 2-14-2-26-2ZM30 18q14-12 28 0-14-2-28 0ZM4 36q12-10 22 0-10-2-22 0ZM38 34q12-8 22 2-10-4-22-2Z" fill={C.lf} /></g>),
  meadow: () => (<g><path d="M2 36q30-8 60 0V58H2Z" fill="#7ccf6a" />{[[14, 44, C.pk], [26, 50, C.fy], [40, 42, "#fff"], [50, 50, C.pk], [32, 40, C.p]].map(([x, y, f], i) => <circle key={i} cx={x} cy={y} r="3" fill={f} />)}{cloud(40, 16, 0.6)}</g>),
  algae: () => (<g><rect x="4" y="6" width="56" height="50" rx="8" fill="#1c76b0" /><path d="M16 56q-6-10 0-20t0-22M30 56q6-12 0-22t2-20M46 56q-6-12 2-22" stroke="#3fbf7a" strokeWidth="5" strokeLinecap="round" fill="none" /></g>),
  reed: () => (<g><path d="M4 50q28-6 56 0V58H4Z" fill={C.w} />{[18, 30, 42].map((x, i) => <g key={x}><path d={`M${x} 52V${16 + i * 4}`} stroke="#6b8f3a" strokeWidth="2.5" /><rect x={x - 2.5} y={14 + i * 4} width="5" height="12" rx="2.5" fill="#7a4a2a" /></g>)}</g>),
  sap: () => (<g><rect x="8" y="4" width="18" height="56" fill={C.tr} /><path d="M26 18q8 6 8 16a6 6 0 0 1-12 0q0-4 4-8Z" fill="#e8a030" /><circle cx="30" cy="34" r="1.8" fill="#fff" opacity=".6" /></g>),
  nectar: () => (<g>{drop(32, 34, 2, "#f0b030")}<ellipse cx="26" cy="32" rx="3" ry="6" fill="#fff" opacity=".4" /></g>),

  /* --------------------------------------------------------------- LIFE */
  life: () => (<g><path d="M32 54C12 40 8 30 8 22a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 8-4 18-24 32Z" fill="#f0506e" /><path d="M10 32h10l4-8 6 16 4-10h20" stroke="#fff" strokeWidth="3" fill="none" strokeLinejoin="round" /></g>),
  cell: () => (<g><circle cx="32" cy="32" r="24" fill="#9fe0c8" opacity=".8" /><circle cx="32" cy="32" r="24" fill="none" stroke="#4fb894" strokeWidth="3" /><circle cx="36" cy="30" r="8" fill="#7a5cc4" /><circle cx="20" cy="40" r="2.5" fill="#4fb894" /><circle cx="24" cy="22" r="2" fill="#4fb894" /></g>),
  microbe: () => (<g><path d="M12 32c0-10 10-14 20-14s20 4 20 14-10 14-20 14-20-4-20-14Z" fill="#7fd36b" /><path d="M52 32q6-4 10 2M12 32q-6 4-10-2M24 18l-4-8M40 46l4 8" stroke="#4fa83e" strokeWidth="2.5" fill="none" /><circle cx="28" cy="30" r="3" fill="#3a7a2e" /><circle cx="38" cy="34" r="2" fill="#3a7a2e" /></g>),
  plankton: () => (<g><rect x="4" y="6" width="56" height="50" rx="8" fill="#1c76b0" />{[[18, 22], [36, 18], [46, 34], [24, 40], [38, 46]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="4" fill="#9ff0d0" /><path d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`} stroke="#9ff0d0" strokeWidth="1.2" /></g>)}</g>),
  coral: () => (<g><path d="M32 58V36M32 40q-10-4-12-16M20 24q-4-6 0-12M32 36q10-4 12-14M44 22q4-6 2-12M32 44q-4-12 0-24" stroke="#ff7f6b" strokeWidth="5" strokeLinecap="round" fill="none" /><ellipse cx="32" cy="58" rx="18" ry="3" fill={C.sa} /></g>),
  egg: () => (<g><path d="M32 8c12 0 20 18 20 30a20 20 0 0 1-40 0c0-12 8-30 20-30Z" fill="#f8f0e0" /><ellipse cx="24" cy="26" rx="4" ry="7" fill="#fff" /><path d="M18 40l6-4 6 4 6-4 6 4 6-4" stroke="#d9c6a0" strokeWidth="2" fill="none" /></g>),
  fish: () => (<g><path d="M8 32q16-18 36 0-20 18-36 0Z" fill="#f59e0b" /><path d="M44 32l14-10v20Z" fill="#f59e0b" /><circle cx="18" cy="30" r="2.5" fill={C.dk} /><path d="M26 24q4 8 0 16" stroke="#d97706" strokeWidth="2" fill="none" /></g>),
  insect: () => (<g><ellipse cx="32" cy="38" rx="10" ry="14" fill="#3a8a3a" /><circle cx="32" cy="20" r="7" fill="#2e6e2e" /><path d="M22 32l-10-6M22 40H10M22 48l-10 6M42 32l10-6M42 40h12M42 48l10 6M28 14l-4-8M36 14l4-8" stroke={C.dk} strokeWidth="2" strokeLinecap="round" /></g>),
  bee: () => (<g><ellipse cx="24" cy="20" rx="9" ry="6" fill="#dff3ff" opacity=".9" /><ellipse cx="40" cy="20" rx="9" ry="6" fill="#dff3ff" opacity=".9" /><ellipse cx="32" cy="36" rx="16" ry="13" fill={C.fy} /><path d="M24 26v20M32 24v24M40 26v20" stroke={C.dk} strokeWidth="4" /><circle cx="18" cy="34" r="2" fill={C.dk} /></g>),
  ant: () => (<g fill="#3a2418"><circle cx="16" cy="34" r="7" /><circle cx="30" cy="36" r="5" /><ellipse cx="46" cy="38" rx="10" ry="8" /><path d="M26 40l-6 10M30 40v12M34 40l6 10M12 28l-6-8M18 28l2-8" stroke="#3a2418" strokeWidth="2.2" fill="none" /></g>),
  spider: () => (<g><path d="M32 4v18" stroke="#cbd5e1" strokeWidth="1.5" /><g stroke={C.dk} strokeWidth="2.5" fill="none" strokeLinecap="round"><path d="M26 34q-10-8-18-4M26 38H8M26 42q-10 4-16 12M38 34q10-8 18-4M38 38h18M38 42q10 4 16 12" /></g><circle cx="32" cy="28" r="7" fill={C.dk} /><ellipse cx="32" cy="42" rx="10" ry="11" fill={C.dk} /><circle cx="30" cy="27" r="1.5" fill={C.red} /><circle cx="34" cy="27" r="1.5" fill={C.red} /></g>),
  worm: () => (<g><path d="M8 44q8-14 16 0t16 0 14-10" stroke="#e88a8a" strokeWidth="9" strokeLinecap="round" fill="none" /><circle cx="54" cy="33" r="1.8" fill={C.dk} /></g>),
  butterfly: () => (<g><path d="M30 30Q18 6 8 16t20 18ZM34 30Q46 6 56 16T36 34Z" fill="#a78bfa" /><path d="M30 34Q12 36 14 48t16-8ZM34 34q18 2 16 14T34 40Z" fill="#f58fb0" /><rect x="30" y="20" width="4" height="28" rx="2" fill={C.dk} /><path d="M31 20l-5-8M33 20l5-8" stroke={C.dk} strokeWidth="1.5" /></g>),
  frog: () => (<g><ellipse cx="32" cy="40" rx="22" ry="15" fill="#5cbf4a" /><circle cx="20" cy="24" r="8" fill="#5cbf4a" /><circle cx="44" cy="24" r="8" fill="#5cbf4a" /><circle cx="20" cy="24" r="4" fill="#fff" /><circle cx="44" cy="24" r="4" fill="#fff" /><circle cx="20" cy="24" r="2" fill={C.dk} /><circle cx="44" cy="24" r="2" fill={C.dk} /><path d="M22 42q10 6 20 0" stroke="#2e7a2a" strokeWidth="2.5" fill="none" /></g>),
  snake: () => (<g><path d="M10 50q14 8 22-4t-6-14 6-14 18 0" stroke="#58a84a" strokeWidth="9" strokeLinecap="round" fill="none" /><ellipse cx="52" cy="18" rx="7" ry="5" fill="#58a84a" /><circle cx="54" cy="16" r="1.5" fill={C.dk} /><path d="M58 20l4 2-4 1" stroke={C.red} strokeWidth="1.5" fill="none" /></g>),
  lizard: () => (<g><path d="M8 40q12-10 24-6t22-4" stroke="#7ac24a" strokeWidth="9" strokeLinecap="round" fill="none" /><path d="M32 34 26 46M40 32l4 12M24 36l-4-10M44 31l2-10" stroke="#7ac24a" strokeWidth="3.5" strokeLinecap="round" /><circle cx="54" cy="28" r="1.5" fill={C.dk} /></g>),
  turtle: () => (<g><ellipse cx="32" cy="38" rx="20" ry="14" fill="#3f8a3a" /><path d="M16 38h32M24 28l-2 18M40 28l2 18M32 24v28" stroke="#2a6226" strokeWidth="2" /><circle cx="56" cy="38" r="6" fill="#8ac26a" /><circle cx="58" cy="36" r="1.5" fill={C.dk} /><ellipse cx="18" cy="52" rx="5" ry="3" fill="#8ac26a" /><ellipse cx="44" cy="52" rx="5" ry="3" fill="#8ac26a" /></g>),
  bird: () => (<g><ellipse cx="30" cy="36" rx="16" ry="12" fill="#4aa3df" /><circle cx="44" cy="26" r="8" fill="#4aa3df" /><path d="M51 26l8 2-8 3Z" fill={C.fo} /><circle cx="46" cy="24" r="1.8" fill={C.dk} /><path d="M20 34q10-14 22-2-12 0-22 2Z" fill="#2f7fb8" /><path d="M14 36 4 30l4 10Z" fill="#2f7fb8" /></g>),
  feather: () => (<g><path d="M14 54Q16 22 50 8q0 32-32 44Z" fill="#e8eef8" /><path d="M12 56 46 14" stroke="#9aa8c0" strokeWidth="2" /><path d="M24 40l-4-6M30 32l-4-8M36 26l-2-8M26 44l8 0M32 36l8-2" stroke="#c4cfe0" strokeWidth="1.5" /></g>),
  nest: () => (<g><path d="M6 36q26 26 52 0Z" fill="#a0703f" /><path d="M8 38q24 10 48 0M10 44q22 8 44 0" stroke="#6e4a28" strokeWidth="2" fill="none" />{[24, 32, 40].map((x) => <ellipse key={x} cx={x} cy="34" rx="5" ry="6" fill="#bfe3f0" />)}</g>),
  animal: () => (<g fill="#a0703f"><ellipse cx="32" cy="42" rx="12" ry="10" /><ellipse cx="16" cy="28" rx="5" ry="7" /><ellipse cx="26" cy="18" rx="5" ry="7" /><ellipse cx="38" cy="18" rx="5" ry="7" /><ellipse cx="48" cy="28" rx="5" ry="7" /></g>),
  wolf: () => head("#8a94a6", <g fill="#8a94a6"><path d="M16 30 14 8l14 12ZM48 30l2-22-14 12Z" /></g>, <g><path d="M24 42q8-2 16 0l-8 12Z" fill="#e2e8f0" /><circle cx="32" cy="44" r="3" fill={C.dk} /></g>),
  fox: () => head("#f08a2a", <g fill="#f08a2a"><path d="M16 30 14 8l14 12ZM48 30l2-22-14 12Z" /></g>, <g><path d="M16 38q16 4 32 0-6 14-16 16-10-2-16-16Z" fill="#fff" /><circle cx="32" cy="44" r="3" fill={C.dk} /></g>),
  horse: () => (<g><path d="M18 58V36q0-16 12-24l4-6 2 8q14 6 14 20l-4 6-10-4-6 22Z" fill="#9a6034" /><path d="M30 12q-8 8-10 22" stroke="#4a2a14" strokeWidth="5" fill="none" strokeLinecap="round" /><circle cx="38" cy="22" r="2" fill={C.dk} /><circle cx="47" cy="38" r="1.5" fill={C.dk} /></g>),
  cow: () => head("#f4f1ea", <g><path d="M14 26q-8-8-6-14 6 4 12 10ZM50 26q8-8 6-14-6 4-12 10Z" fill="#e8d6b0" /><ellipse cx="12" cy="32" rx="6" ry="3" fill="#f4f1ea" /><ellipse cx="52" cy="32" rx="6" ry="3" fill="#f4f1ea" /></g>, <g><ellipse cx="32" cy="45" rx="11" ry="7" fill="#f0b8b8" /><circle cx="28" cy="45" r="1.8" fill={C.dk} /><circle cx="36" cy="45" r="1.8" fill={C.dk} /><path d="M38 24q6 0 7 6-6 0-7-6Z" fill={C.dk} /></g>),
  pig: () => head("#f6a5b5", <g fill="#f08aa0"><path d="M16 28 18 14l10 8ZM48 28l-2-14-10 8Z" /></g>, <g><ellipse cx="32" cy="43" rx="8" ry="6" fill="#f08aa0" /><circle cx="29" cy="43" r="1.8" fill="#b04a60" /><circle cx="35" cy="43" r="1.8" fill="#b04a60" /></g>),
  sheep: () => (<g><g fill="#f4f4f0">{[[20, 24], [32, 20], [44, 24], [16, 36], [48, 36], [22, 46], [42, 46], [32, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" />)}</g><ellipse cx="32" cy="36" rx="9" ry="11" fill="#3a3a44" /><circle cx="28" cy="33" r="1.8" fill="#fff" /><circle cx="36" cy="33" r="1.8" fill="#fff" /></g>),
  deer: () => head("#b87a42", <g stroke="#7a4a22" strokeWidth="3" strokeLinecap="round" fill="none"><path d="M22 24 14 6M18 14l-8 2M42 24l8-18M46 14l8 2" /></g>, <g><ellipse cx="32" cy="46" rx="6" ry="5" fill="#e8c8a0" /><circle cx="32" cy="44" r="2.5" fill={C.dk} /></g>),
  bear: () => head("#8a5a32", <g fill="#8a5a32"><circle cx="17" cy="22" r="7" /><circle cx="47" cy="22" r="7" /></g>, <g><ellipse cx="32" cy="44" rx="8" ry="6" fill="#c89a6a" /><circle cx="32" cy="42" r="3" fill={C.dk} /></g>),
  lion: () => (<g>{[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => <circle key={a} cx={32 + Math.cos((a * Math.PI) / 180) * 18} cy={34 + Math.sin((a * Math.PI) / 180) * 18} r="9" fill="#c26a1a" />)}{head("#f0b44a", null, <g><ellipse cx="32" cy="44" rx="6" ry="4" fill="#fbe0a8" /><path d="M29 41h6l-3 3Z" fill={C.dk} /></g>)}</g>),
  elephant: () => (<g><ellipse cx="14" cy="32" rx="12" ry="16" fill="#9aa3b5" /><ellipse cx="50" cy="32" rx="12" ry="16" fill="#9aa3b5" /><circle cx="32" cy="30" r="15" fill="#aeb6c6" /><path d="M32 38q0 14-6 18" stroke="#aeb6c6" strokeWidth="8" strokeLinecap="round" fill="none" /><circle cx="26" cy="28" r="2.2" fill={C.dk} /><circle cx="38" cy="28" r="2.2" fill={C.dk} /><path d="M24 40l-4 6M40 40l4 6" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></g>),
  whale: () => (<g><path d="M6 36q2-16 26-16t24 18q-10 12-30 10T6 36Z" fill="#3b6fb0" /><path d="M54 32q4-8 8-10-2 8-4 12" fill="#3b6fb0" /><path d="M10 40q20 6 40-2" stroke="#a8c8f0" strokeWidth="5" fill="none" strokeLinecap="round" /><circle cx="16" cy="32" r="2" fill={C.dk} /><path d="M24 18q-2-8 2-12M24 18q-6-6-10-4M24 18q6-6 10-4" stroke={C.wl} strokeWidth="2.5" fill="none" strokeLinecap="round" /></g>),
  dolphin: () => (<g><path d="M6 42q10-26 34-24 10 2 16 10-8 0-12 4 6 6 10 14-8-4-14-6Q22 36 6 42Z" fill="#7aa6d0" /><path d="M30 20l4-10 6 10Z" fill="#7aa6d0" /><circle cx="46" cy="26" r="1.8" fill={C.dk} /></g>),
  shark: () => (<g><path d="M4 38q14-14 36-10l16 6-14 8q-20 6-38-4Z" fill="#7d8ea3" /><path d="M24 30l8-20 8 18Z" fill="#7d8ea3" /><path d="M8 38q20 6 40 0" fill="#e2e8f0" /><circle cx="44" cy="33" r="1.8" fill={C.dk} /><path d="M38 38l2-3 2 3 2-3 2 3" stroke="#fff" strokeWidth="1.2" fill="none" /></g>),
  human: () => (<g><circle cx="32" cy="16" r="9" fill={C.sk} /><path d="M23 13q2-8 9-8t9 8q-6-3-18 0Z" fill="#5a3a22" /><path d="M18 56q0-24 14-26t14 26Z" fill="#3b82f6" /><circle cx="29" cy="16" r="1.4" fill={C.dk} /><circle cx="35" cy="16" r="1.4" fill={C.dk} /></g>),
  phoenix: () => (<g><path d="M32 30Q14 10 4 18q6 10 22 18ZM32 30Q50 10 60 18q-6 10-22 18Z" fill={C.fo} /><path d="M32 30Q20 16 12 20q6 8 18 14ZM32 30Q44 16 52 20q-6 8-18 14Z" fill={C.fy} /><ellipse cx="32" cy="36" rx="6" ry="10" fill={C.red} /><circle cx="32" cy="24" r="5" fill={C.red} /><path d="M32 46q-8 8-4 14 4-6 4-14 0 8 4 14 4-6-4-14Z" fill={C.fo} /></g>),
  dragon: () => (<g><path d="M20 26 6 12l4 18ZM40 22l18-10-8 18Z" fill="#2f8a5a" /><path d="M14 52q2-28 22-30 14 0 16 10-4 6-14 4-6 8 2 16Z" fill="#3fb070" /><path d="M42 22l4-10M36 22l-2-10" stroke="#e8d6a0" strokeWidth="3" strokeLinecap="round" /><circle cx="44" cy="28" r="2" fill={C.fy} /><path d="M52 32q6 0 10-4" stroke={C.fo} strokeWidth="3" strokeLinecap="round" /></g>),
  golem: () => (<g><rect x="18" y="8" width="28" height="22" rx="4" fill={C.st} /><rect x="12" y="30" width="40" height="22" rx="5" fill={C.sd} /><rect x="16" y="52" width="10" height="8" fill={C.sd} /><rect x="38" y="52" width="10" height="8" fill={C.sd} /><rect x="24" y="16" width="5" height="4" fill="#7ff0ff" /><rect x="35" y="16" width="5" height="4" fill="#7ff0ff" /><path d="M24 36l6 8M40 34l-4 10" stroke="#4a5260" strokeWidth="2" /></g>),

  /* ------------------------------------------------------- CIVILIZATION */
  tool: () => (<g><rect x="29" y="22" width="6" height="36" rx="2" fill={C.tr} transform="rotate(-30 32 40)" /><path d="M14 18h26l4 10H18Z" fill={C.m} transform="rotate(-30 32 40)" /></g>),
  hearth: () => (<g><ellipse cx="32" cy="52" rx="22" ry="5" fill={C.sd} />{[14, 24, 34, 44, 50].map((x, i) => <circle key={i} cx={x} cy={50 - (i % 2) * 2} r="5" fill={C.st} />)}<path d="M32 18c-6 8-12 12-12 20a12 12 0 0 0 24 0c0-8-6-12-12-20Z" fill={C.fo} /><path d="M32 30c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-2-5-5-9Z" fill={C.fy} /></g>),
  hut: () => (<g><path d="M12 54V34h40v20Z" fill="#c99a5a" /><path d="M6 36 32 10l26 26Z" fill="#d9b46a" /><path d="M10 34 32 12M20 34l12-20M44 34 32 14" stroke="#b08a40" strokeWidth="1.5" /><path d="M26 54V42h12v12Z" fill="#6e4a28" /></g>),
  house: () => house(32, 36, 1.6),
  village: () => (<g>{house(18, 34, 0.9, "#f3e3c3", "#c2452c")}{house(46, 32, 0.9, "#e8d8b8", "#2f7fb8")}{house(32, 44, 0.9)}</g>),
  farm: () => (<g><path d="M2 38h60v20H2Z" fill="#e0b964" /><path d="M6 44h52M4 50h56M2 56h60" stroke="#c99a3c" strokeWidth="2" /><path d="M12 38V22l10-8 10 8v16Z" fill={C.red} /><path d="M17 38v-9h10v9" fill="#fff" /><path d="M40 38V24h10v14Z" fill="#e8e8f0" /><circle cx="45" cy="24" r="5" fill="#cfd6e0" /></g>),
  flour: () => (<g><path d="M18 22q-4-10 4-12h20q8 2 4 12 8 8 6 22-2 12-20 12T12 44q-2-14 6-22Z" fill="#f4ead8" /><path d="M18 22h28" stroke="#c99a5a" strokeWidth="3" /><path d="M32 32v14M26 36l6-4 6 4M26 42l6-4 6 4" stroke="#e8b84a" strokeWidth="2" fill="none" /></g>),
  bread: () => (<g><path d="M8 42q0-20 24-20t24 20v6H8Z" fill="#d99a4a" /><path d="M8 46h48v6q0 4-4 4H12q-4 0-4-4Z" fill="#b8742a" /><path d="M20 30l4 8M30 28l4 8M40 30l4 8" stroke="#f4d09a" strokeWidth="3" strokeLinecap="round" /></g>),
  food: () => (<g><path d="M6 34h52q-2 20-26 20T6 34Z" fill="#e8e8f0" /><ellipse cx="32" cy="34" rx="26" ry="5" fill="#d0d6e0" /><circle cx="24" cy="30" r="6" fill={C.red} /><circle cx="34" cy="28" r="6" fill="#f0b030" /><circle cx="42" cy="31" r="5" fill={C.lf} /></g>),
  wheel: () => (<g><circle cx="32" cy="32" r="24" fill="none" stroke="#8a5a32" strokeWidth="7" />{[0, 45, 90, 135].map((a) => <path key={a} d="M32 10v44" stroke="#a87b52" strokeWidth="4" transform={`rotate(${a} 32 32)`} />)}<circle cx="32" cy="32" r="6" fill="#6e4a28" /></g>),
  cart: () => (<g><path d="M8 24h40l-4 18H12Z" fill="#b8844a" /><path d="M48 28h12" stroke={C.tr} strokeWidth="4" strokeLinecap="round" /><circle cx="20" cy="46" r="8" fill="none" stroke="#6e4a28" strokeWidth="4" /><circle cx="40" cy="46" r="8" fill="none" stroke="#6e4a28" strokeWidth="4" /></g>),
  road: () => (<g><path d="M24 4h16l18 56H6Z" fill="#4b5160" /><path d="M32 8v8M32 24v10M32 42v14" stroke={C.fy} strokeWidth="3" /><path d="M24 4 6 60M40 4l18 56" stroke="#e8e8f0" strokeWidth="2" /></g>),
  boat: () => (<g>{wave(48)}<path d="M8 38h48l-8 12H16Z" fill="#a0603a" /><path d="M32 38V10" stroke={C.tr} strokeWidth="2.5" /><path d="M34 12q14 10 0 22Z" fill="#f4ead8" /></g>),
  sail: () => (<g><path d="M30 6v50" stroke={C.tr} strokeWidth="3" /><path d="M32 8q24 18 0 44Z" fill="#f4ead8" /><path d="M28 14q-16 16 0 32Z" fill="#e0d4b8" /></g>),
  ship: () => (<g>{wave(50)}<path d="M4 38h56l-8 14H12Z" fill="#7a3a22" /><path d="M20 38V8M42 38V12" stroke={C.tr} strokeWidth="2.5" /><path d="M22 10q12 12 0 24ZM44 14q10 10 0 20Z" fill="#f4ead8" /><path d="M4 42h56" stroke={C.g} strokeWidth="2" /></g>),
  paper: () => (<g><path d="M14 6h26l10 10v42H14Z" fill="#f8f4ea" /><path d="M40 6v10h10" fill="#e0d8c4" /><path d="M20 26h24M20 34h24M20 42h16" stroke="#c4bca8" strokeWidth="2.5" strokeLinecap="round" /></g>),
  ink: () => (<g><path d="M22 20h20v6q8 6 8 16v12H14V42q0-10 8-16Z" fill="#3550b0" /><rect x="24" y="12" width="16" height="8" rx="2" fill="#6e4a28" /><ellipse cx="26" cy="38" rx="3" ry="6" fill="#fff" opacity=".25" /></g>),
  writing: () => (<g><path d="M10 54h44" stroke={C.dk} strokeWidth="2" /><path d="M12 50q8-10 14-2t12-4" stroke="#1e2a5a" strokeWidth="2.5" fill="none" /><path d="M52 6Q30 14 26 44l6-6Q48 26 52 6Z" fill="#e8eef8" /><path d="M26 44 46 14" stroke="#9aa8c0" strokeWidth="1.5" /></g>),
  book: () => (<g><path d="M8 14q12-4 24 2v40q-12-6-24-2Z" fill="#c2452c" /><path d="M56 14q-12-4-24 2v40q12-6 24-2Z" fill="#e05a3c" /><path d="M12 18q10-2 18 2v32q-8-4-18-2Z" fill="#f8f4ea" /><path d="M52 18q-10-2-18 2v32q8-4 18-2Z" fill="#f8f4ea" /></g>),
  library: () => (<g><rect x="6" y="6" width="52" height="52" rx="3" fill="#7a4a2a" /><path d="M8 24h48M8 42h48" stroke="#5a3418" strokeWidth="3" />{[[10, 8], [16, 9], [22, 7], [30, 8], [36, 9], [44, 7], [50, 8]].map(([x, h], i) => <g key={i}><rect x={x} y={23 - h * 1.8} width="5" height={h * 1.8} fill={[C.red, C.w, C.g, C.lf, C.p, C.fo, C.wd][i]} /><rect x={x} y={41 - h * 1.7} width="5" height={h * 1.7} fill={[C.lf, C.p, C.red, C.g, C.w, C.wd, C.fo][i]} /></g>)}</g>),
  knowledge: () => (<g><path d="M32 8a16 16 0 0 0-10 28c2 2 3 5 3 8h14c0-3 1-6 3-8A16 16 0 0 0 32 8Z" fill={C.fy} /><rect x="25" y="46" width="14" height="5" rx="2" fill={C.m} /><rect x="27" y="52" width="10" height="4" rx="2" fill={C.md} /><path d="M28 30l4-6 4 6" stroke="#e0a92a" strokeWidth="2.5" fill="none" /></g>),
  school: () => (<g><path d="M6 56V28h52v28Z" fill="#d96a4a" /><path d="M2 30 32 10l30 20Z" fill="#7a3a22" /><path d="M26 56V42h12v14Z" fill="#6e4a28" />{[12, 44].map((x) => <rect key={x} x={x} y="34" width="8" height="8" fill={C.wl} />)}<circle cx="32" cy="24" r="4" fill={C.g} /></g>),
  city: () => (<g><rect x="6" y="28" width="12" height="28" fill="#5a6a8a" /><rect x="20" y="12" width="14" height="44" fill="#7a8aa8" /><rect x="36" y="22" width="10" height="34" fill="#4a5a7a" /><rect x="48" y="32" width="10" height="24" fill="#6a7a98" />{[16, 24, 32, 40, 48].map((y) => <g key={y} fill={C.fy}><rect x="23" y={y} width="3" height="3" /><rect x="28" y={y} width="3" height="3" /></g>)}{[30, 38, 46].map((y) => <rect key={y} x="39" y={y} width="4" height="3" fill={C.fy} />)}</g>),
  trade: () => (<g><path d="M8 22h40l-8-8M56 42H16l8 8" stroke={C.p} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />{coin(20, 34, 7)}{coin(44, 32, 7)}</g>),
  market: () => (<g><rect x="10" y="30" width="44" height="26" fill="#d9b46a" /><path d="M6 30h52l-4-14H10Z" fill="#e05a3c" /><path d="M14 16 12 30M24 16v14M34 16v14M44 16l2 14" stroke="#fff" strokeWidth="3" /><circle cx="20" cy="38" r="4" fill={C.red} /><circle cx="30" cy="38" r="4" fill={C.fo} /><circle cx="40" cy="38" r="4" fill={C.lf} /></g>),
  coin: () => coin(32, 32, 22),
  money: () => (<g><rect x="6" y="18" width="52" height="30" rx="3" fill="#5cb870" /><rect x="10" y="22" width="44" height="22" rx="2" fill="none" stroke="#3a8a4a" strokeWidth="2" /><circle cx="32" cy="33" r="8" fill="#8ad89a" /><path d="M32 27v12M29 30h5a2 2 0 0 1 0 4h-4a2 2 0 0 0 0 4h5" stroke="#2a6a3a" strokeWidth="1.8" fill="none" /></g>),
  bank: () => (<g><path d="M4 22 32 8l28 14Z" fill="#cfd6e0" /><rect x="6" y="22" width="52" height="5" fill="#b0b8c6" />{[12, 24, 36, 48].map((x) => <rect key={x} x={x - 2} y="28" width="8" height="20" fill="#e8edf3" />)}<rect x="4" y="48" width="56" height="8" fill="#b0b8c6" /></g>),
  bridge: () => (<g>{wave(48)}<path d="M2 32h60v6H2Z" fill="#8a5a32" /><path d="M8 38q24-24 48 0" stroke="#a87b52" strokeWidth="4" fill="none" /><path d="M14 38v12M50 38v12" stroke="#6e4a28" strokeWidth="5" /></g>),
  clock: () => (<g><circle cx="32" cy="32" r="24" fill="#f8f4ea" stroke="#8a5a32" strokeWidth="5" /><path d="M32 18v14l9 6" stroke={C.dk} strokeWidth="3.5" strokeLinecap="round" fill="none" />{[0, 90, 180, 270].map((a) => <rect key={a} x="31" y="11" width="2" height="4" fill={C.dk} transform={`rotate(${a} 32 32)`} />)}</g>),
  calendar: () => (<g><rect x="8" y="12" width="48" height="44" rx="5" fill="#f8f4ea" /><path d="M8 17a5 5 0 0 1 5-5h38a5 5 0 0 1 5 5v9H8Z" fill={C.red} /><path d="M20 8v8M44 8v8" stroke={C.dk} strokeWidth="3" strokeLinecap="round" />{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={14 + (i % 3) * 13} y={32 + Math.floor(i / 3) * 11} width="8" height="7" rx="1" fill={i === 4 ? C.red : "#d0d6e0"} />)}</g>),
  medicine: () => (<g><rect x="8" y="24" width="48" height="18" rx="9" fill="#f8f4ea" transform="rotate(-35 32 33)" /><path d="M8 33a9 9 0 0 1 9-9h15v18H17a9 9 0 0 1-9-9Z" fill={C.red} transform="rotate(-35 32 33)" /></g>),
  law: () => (<g><path d="M32 8v44M18 56h28M12 18h40" stroke="#c9a03a" strokeWidth="3.5" strokeLinecap="round" /><path d="M12 18 4 36h16ZM52 18l-8 18h16Z" fill="none" stroke="#c9a03a" strokeWidth="2" /><path d="M4 36q8 8 16 0ZM44 36q8 8 16 0Z" fill={C.g} /></g>),
  king: () => (<g><path d="M8 46 4 16l16 12 12-20 12 20 16-12-4 30Z" fill={C.g} /><rect x="8" y="46" width="48" height="8" rx="2" fill="#d9a521" /><circle cx="20" cy="40" r="3" fill={C.red} /><circle cx="32" cy="38" r="3.5" fill={C.w} /><circle cx="44" cy="40" r="3" fill={C.lf} /></g>),

  /* ----------------------------------------------------------- INDUSTRY */
  forge: () => (<g><path d="M8 22h40q8 0 12 6H44v8l-6 4v8h8v6H18v-6h8v-8l-8-6q-10-2-10-12Z" fill="#4a5260" /><path d="M8 22h40" stroke="#7a8496" strokeWidth="3" /><circle cx="50" cy="12" r="3" fill={C.fo} /><circle cx="44" cy="8" r="2" fill={C.fy} /></g>),
  steel: () => (<g><path d="M10 14h44v8H38v20h16v8H10v-8h16V22H10Z" fill="#8a9ab0" /><path d="M10 14h44v3H10Z" fill="#c4d0de" /></g>),
  machine: () => (<g><rect x="8" y="20" width="48" height="34" rx="4" fill="#5a6a80" />{gear(24, 36, 8)}{gear(42, 32, 6, "#c4d0de")}<rect x="40" y="42" width="12" height="6" rx="1" fill={C.fo} /><rect x="14" y="14" width="10" height="6" fill="#4a5260" /></g>),
  factory: () => (<g><path d="M4 56V30l14 8v-8l14 8v-8l14 8V14h10v42Z" fill="#7a4a3a" /><rect x="10" y="44" width="6" height="6" fill={C.fy} /><rect x="24" y="44" width="6" height="6" fill={C.fy} /><rect x="38" y="44" width="6" height="6" fill={C.fy} />{cloud(52, 8, 0.35, "#9aa3ad")}</g>),
  gear: () => gear(32, 32, 16),
  engine: () => (<g><rect x="12" y="24" width="40" height="26" rx="3" fill="#5a6a80" /><rect x="16" y="14" width="8" height="10" fill="#7a8aa0" /><rect x="28" y="14" width="8" height="10" fill="#7a8aa0" /><rect x="40" y="14" width="8" height="10" fill="#7a8aa0" /><path d="M6 32h6M52 36h6" stroke="#4a5260" strokeWidth="4" /><circle cx="32" cy="38" r="6" fill={C.md} /></g>),
  steam_engine: () => (<g><rect x="10" y="26" width="34" height="18" rx="9" fill="#3a3f4a" /><rect x="14" y="12" width="8" height="14" fill="#2a2f3a" /><rect x="44" y="20" width="14" height="24" fill="#a0303a" /><circle cx="20" cy="48" r="7" fill="#c42a2a" /><circle cx="38" cy="48" r="7" fill="#c42a2a" />{cloud(18, 6, 0.35, "#e8eef8")}</g>),
  train: () => (<g><rect x="8" y="16" width="48" height="30" rx="8" fill="#e05a3c" /><rect x="14" y="22" width="14" height="10" rx="2" fill={C.wl} /><rect x="36" y="22" width="14" height="10" rx="2" fill={C.wl} /><circle cx="20" cy="50" r="5" fill={C.dk} /><circle cx="44" cy="50" r="5" fill={C.dk} /><rect x="8" y="38" width="48" height="4" fill={C.fy} /></g>),
  railway: () => (<g><path d="M22 4 6 60M42 4l16 56" stroke={C.m} strokeWidth="4" />{[10, 20, 30, 40, 50].map((y, i) => <rect key={y} x={20 - i * 3} y={y} width={24 + i * 6} height="4" fill={C.tr} />)}</g>),
  oil: () => (<g>{drop(32, 34, 2, "#1d1a26")}<ellipse cx="26" cy="32" rx="3" ry="6" fill="#6a5aa0" opacity=".5" /></g>),
  fuel: () => (<g><path d="M14 16h24l12 10v30H14Z" fill={C.red} /><rect x="38" y="8" width="10" height="8" rx="2" fill="#4a5260" /><path d="M20 26l18 22M38 26 20 48" stroke="#a02a1a" strokeWidth="3" /></g>),
  car: () => (<g><path d="M6 42v-8l8-2 8-12h20l10 12 6 2v8Z" fill="#e05a3c" /><path d="M24 22h8v10H18ZM36 22h5l7 10H36Z" fill={C.wl} /><circle cx="18" cy="44" r="6" fill={C.dk} /><circle cx="46" cy="44" r="6" fill={C.dk} /><circle cx="18" cy="44" r="2.5" fill={C.m} /><circle cx="46" cy="44" r="2.5" fill={C.m} /></g>),
  tire: () => (<g><circle cx="32" cy="32" r="24" fill="#2a2d36" /><circle cx="32" cy="32" r="12" fill={C.m} /><circle cx="32" cy="32" r="4" fill={C.md} />{[0, 30, 60, 90, 120, 150].map((a) => <rect key={a} x="30" y="8" width="4" height="6" fill="#4a4d57" transform={`rotate(${a * 2} 32 32)`} />)}</g>),
  electricity: () => (<g><rect x="18" y="26" width="28" height="22" rx="6" fill="#e8e8f0" /><path d="M24 26V14M40 26V14" stroke={C.md} strokeWidth="4" strokeLinecap="round" /><path d="M32 48v10" stroke={C.dk} strokeWidth="4" />{bolt(32, 37, 0.55, C.fo)}</g>),
  generator: () => (<g><rect x="6" y="20" width="52" height="32" rx="5" fill="#f0b030" /><rect x="10" y="26" width="24" height="20" rx="2" fill="#4a5260" />{bolt(46, 36, 0.6, C.dk)}<rect x="12" y="52" width="8" height="4" fill="#4a5260" /><rect x="44" y="52" width="8" height="4" fill="#4a5260" /></g>),
  wire: () => (<g><path d="M6 46q10-30 20-10t16-4 16 12" stroke="#e07a2a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M6 46l-2 6M58 44l4 4" stroke="#c89a3a" strokeWidth="3" /></g>),
  battery: () => (<g><rect x="12" y="16" width="36" height="40" rx="4" fill="#3a3f4a" /><rect x="24" y="10" width="12" height="6" rx="1" fill={C.m} /><rect x="16" y="34" width="28" height="18" rx="2" fill="#5cd070" /><rect x="16" y="20" width="28" height="12" rx="2" fill="#2a2f3a" />{bolt(30, 42, 0.35, "#fff")}</g>),
  lightbulb: () => (<g><circle cx="32" cy="24" r="16" fill={C.fy} /><circle cx="32" cy="24" r="21" fill={C.fy} opacity=".25" /><rect x="25" y="38" width="14" height="10" rx="2" fill={C.m} /><path d="M25 42h14M25 46h14" stroke={C.md} strokeWidth="1.5" /><path d="M28 28l4-6 4 6" stroke="#e0a92a" strokeWidth="2" fill="none" /></g>),
  motor: () => (<g><rect x="10" y="20" width="36" height="28" rx="6" fill="#4a7ab0" /><path d="M16 20v28M24 20v28M32 20v28" stroke="#3a6a9a" strokeWidth="2" /><rect x="46" y="30" width="12" height="8" fill={C.m} /><rect x="14" y="48" width="28" height="6" fill="#3a3f4a" /></g>),
  pump: () => (<g><rect x="18" y="20" width="16" height="36" rx="3" fill="#4a7ab0" /><path d="M26 20V10h22" stroke="#4a5260" strokeWidth="4" fill="none" /><path d="M34 34h14v10" stroke="#4a5260" strokeWidth="5" fill="none" />{drop(48, 54, 0.4)}</g>),
  crane: () => (<g><path d="M18 58V10h4v48ZM20 12h38v4H20Z" fill={C.fy} /><path d="M18 12 8 18h10M22 16l8-6 8 6 8-6 8 6" stroke="#e0a92a" strokeWidth="1.5" fill="none" /><path d="M52 16v18" stroke={C.dk} strokeWidth="1.5" /><rect x="46" y="34" width="12" height="8" fill={C.red} /><rect x="10" y="54" width="20" height="4" fill="#4a5260" /></g>),
  propeller: () => (<g>{[0, 120, 240].map((a) => <ellipse key={a} cx="32" cy="16" rx="6" ry="14" fill="#a0603a" transform={`rotate(${a} 32 32)`} />)}<circle cx="32" cy="32" r="6" fill={C.md} /></g>),
  airplane: () => (<g><path d="M6 34q0-4 4-4h40q8 0 10 4-2 4-10 4H10q-4 0-4-4Z" fill="#e8eef8" /><path d="M28 30 20 10h8l14 20ZM28 38l-8 16h8l14-16Z" fill="#7a9ac0" /><path d="M8 30 4 20h6l6 10Z" fill="#7a9ac0" /><path d="M46 32h6" stroke={C.wd} strokeWidth="2" /></g>),
  radio: () => (<g><path d="M18 22 46 8" stroke={C.md} strokeWidth="2.5" /><rect x="8" y="22" width="48" height="32" rx="5" fill="#a0603a" /><circle cx="22" cy="38" r="9" fill="#5a3a22" /><path d="M16 34h12M16 38h12M16 42h12" stroke="#a0603a" strokeWidth="1.2" /><rect x="36" y="30" width="14" height="6" rx="1" fill={C.fy} /><circle cx="43" cy="44" r="4" fill="#e8d6a0" /></g>),
  telephone: () => (<g><rect x="8" y="30" width="48" height="24" rx="6" fill={C.red} /><path d="M10 26q0-12 22-12t22 12v4H42v-6H22v6H10Z" fill="#a02a1a" /><circle cx="32" cy="42" r="7" fill="#f8f4ea" /><circle cx="32" cy="42" r="2" fill={C.dk} /></g>),
  camera: () => (<g><rect x="6" y="20" width="52" height="34" rx="5" fill="#3a3f4a" /><path d="M20 20l4-8h16l4 8Z" fill="#3a3f4a" /><circle cx="32" cy="37" r="12" fill="#cfd6e0" /><circle cx="32" cy="37" r="8" fill="#2b5c8a" /><circle cx="29" cy="34" r="2.5" fill="#fff" opacity=".7" /><rect x="46" y="24" width="7" height="4" fill={C.fy} /></g>),
  film: () => (<g><rect x="4" y="14" width="56" height="36" fill="#2a2d36" />{[8, 18, 28, 38, 48].map((x) => <g key={x} fill="#f8f4ea"><rect x={x} y="17" width="5" height="4" /><rect x={x} y="43" width="5" height="4" /></g>)}<rect x="8" y="24" width="22" height="16" fill="#7aa6d0" /><rect x="34" y="24" width="22" height="16" fill="#e0a070" /></g>),
  cement: () => (<g><path d="M14 18h36l4 38H10Z" fill="#c4c8d0" /><path d="M14 18q18-8 36 0" fill="#d8dce4" /><rect x="18" y="30" width="28" height="12" rx="2" fill="#8a94a6" /></g>),
  concrete: () => (<g>{[[6, 38], [26, 38], [46, 38], [16, 24], [36, 24], [26, 10]].map(([x, y], i) => <g key={i}><rect x={x} y={y} width="18" height="12" fill="#a8aeb8" /><rect x={x} y={y} width="18" height="3" fill="#c4c8d0" /></g>)}</g>),
  skyscraper: () => (<g><path d="M20 58V12l12-8 12 8v46Z" fill="#5a7aa8" /><path d="M32 4v-2" stroke={C.m} strokeWidth="2" />{[16, 22, 28, 34, 40, 46].map((y) => <g key={y} fill={C.wl}><rect x="24" y={y} width="5" height="3" /><rect x="35" y={y} width="5" height="3" /></g>)}</g>),
  elevator: () => (<g><rect x="12" y="6" width="40" height="52" rx="3" fill="#8a94a6" /><rect x="16" y="14" width="15" height="40" fill="#c4d0de" /><rect x="33" y="14" width="15" height="40" fill="#b0bccc" /><path d="M28 10l4-3 4 3Z" fill={C.fy} /></g>),

  /* --------------------------------------------------------- TECHNOLOGY */
  circuit: () => (<g><rect x="6" y="6" width="52" height="52" rx="6" fill="#1f7a4a" /><path d="M14 18h14v14h12M14 46h10V36M50 14v14H40M50 50H36V40" stroke={C.g} strokeWidth="2.5" fill="none" />{[[14, 18], [14, 46], [50, 14], [50, 50], [40, 32], [36, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill={C.g} />)}</g>),
  transistor: () => (<g><path d="M18 34a14 14 0 0 1 28 0v6H18Z" fill="#2a2d36" /><path d="M24 40v18M32 40v18M40 40v18" stroke={C.m} strokeWidth="3" /><rect x="18" y="36" width="28" height="4" fill="#4a4d57" /></g>),
  chip: () => (<g><rect x="14" y="14" width="36" height="36" rx="3" fill="#2a2d36" />{[20, 28, 36, 44].map((p) => <g key={p} stroke={C.m} strokeWidth="2.5"><path d={`M${p} 8v6M${p} 50v6M8 ${p}h6M50 ${p}h6`} /></g>)}<rect x="22" y="22" width="20" height="20" rx="2" fill="#4a7ab0" /></g>),
  computer: () => screen(<g><rect x="15" y="19" width="16" height="3" fill={C.wl} /><rect x="15" y="25" width="26" height="3" fill="#7ab0e0" /><rect x="15" y="31" width="20" height="3" fill="#7ab0e0" /></g>),
  keyboard: () => (<g><rect x="4" y="22" width="56" height="24" rx="4" fill="#3a3f4a" />{[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => <rect key={`${r}${c}`} x={8 + c * 6.2} y={26 + r * 6} width="4.6" height="4.4" rx="1" fill="#cfd6e0" />))}</g>),
  screen: () => screen(<path d="M11 36l12-10 8 6 10-10 12 12v7H11Z" fill="#5cb870" />),
  software: () => (<g><rect x="6" y="10" width="52" height="44" rx="5" fill="#e8eef8" /><path d="M6 15a5 5 0 0 1 5-5h42a5 5 0 0 1 5 5v5H6Z" fill="#7a5cc4" /><circle cx="12" cy="15" r="1.8" fill="#fff" /><circle cx="18" cy="15" r="1.8" fill="#fff" /><rect x="12" y="26" width="18" height="22" rx="2" fill={C.p} opacity=".5" /><path d="M36 28h16M36 34h12M36 40h16" stroke="#9aa8c0" strokeWidth="2.5" strokeLinecap="round" /></g>),
  code: () => (<g><rect x="4" y="10" width="56" height="44" rx="6" fill="#1f2233" /><path d="M22 22 12 32l10 10M42 22l10 10-10 10M36 18l-8 28" stroke="#5ce0a0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>),
  program: () => (<g><rect x="4" y="10" width="56" height="44" rx="6" fill="#1f2233" /><path d="M12 24l8 6-8 6" stroke="#5ce0a0" strokeWidth="3.5" fill="none" strokeLinecap="round" /><path d="M24 38h14" stroke="#5ce0a0" strokeWidth="3.5" strokeLinecap="round" /><path d="M12 46h30" stroke="#4a5a7a" strokeWidth="2.5" strokeLinecap="round" /></g>),
  data: () => (<g><ellipse cx="32" cy="14" rx="20" ry="7" fill="#7ab0e0" /><path d="M12 14v36c0 4 9 7 20 7s20-3 20-7V14c0 4-9 7-20 7s-20-3-20-7Z" fill="#4a7ab0" /><path d="M12 26c0 4 9 7 20 7s20-3 20-7M12 38c0 4 9 7 20 7s20-3 20-7" stroke="#7ab0e0" strokeWidth="2" fill="none" /></g>),
  network: () => (<g stroke="#7ab0e0" strokeWidth="2.5"><path d="M32 14 14 42M32 14l18 28M14 42h36M32 14v18M14 42l18-10 18 10" /><g stroke="none">{[[32, 14], [14, 42], [50, 42], [32, 32]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={i === 3 ? C.p : "#4a7ab0"} />)}</g></g>),
  internet: () => (<g><circle cx="32" cy="32" r="24" fill="#2f7fb8" /><path d="M8 32h48M32 8q-14 24 0 48M32 8q14 24 0 48M12 20h40M12 44h40" stroke={C.wl} strokeWidth="2" fill="none" /></g>),
  server: () => (<g>{[8, 24, 40].map((y) => <g key={y}><rect x="10" y={y} width="44" height="14" rx="2" fill="#3a3f4a" /><circle cx="18" cy={y + 7} r="2" fill="#5ce0a0" /><circle cx="25" cy={y + 7} r="2" fill={C.fy} /><path d={`M34 ${y + 7}h14`} stroke="#6a7080" strokeWidth="2" /></g>)}</g>),
  website: () => (<g><rect x="4" y="8" width="56" height="48" rx="5" fill="#f8fafc" /><path d="M4 13a5 5 0 0 1 5-5h46a5 5 0 0 1 5 5v5H4Z" fill="#9aa8c0" /><rect x="10" y="22" width="44" height="10" rx="2" fill="#7ab0e0" /><rect x="10" y="36" width="20" height="14" rx="2" fill="#f0b8b8" /><path d="M34 38h18M34 44h14" stroke="#cbd5e1" strokeWidth="2.5" /></g>),
  wifi: () => (<g fill="none" stroke="#38a9ec" strokeWidth="5" strokeLinecap="round"><path d="M8 26q24-20 48 0" /><path d="M16 34q16-12 32 0" /><path d="M24 42q8-6 16 0" /><circle cx="32" cy="50" r="3" fill="#38a9ec" stroke="none" /></g>),
  sensor: () => (<g><rect x="20" y="30" width="24" height="24" rx="4" fill="#3a3f4a" /><circle cx="32" cy="42" r="6" fill="#f0506e" /><path d="M20 22q12-10 24 0M14 14q18-14 36 0" stroke="#f0506e" strokeWidth="3" fill="none" strokeLinecap="round" /></g>),
  solar_panel: () => (<g><path d="M8 40 18 14h38L46 40Z" fill="#2b4f8a" /><path d="M13 27h38M27 14 21 40M41 14 35 40" stroke="#8fb8f0" strokeWidth="1.5" /><path d="M30 40v14M22 54h20" stroke={C.md} strokeWidth="3" /><circle cx="54" cy="8" r="5" fill={C.fy} /></g>),
  laser: () => (<g><rect x="4" y="26" width="24" height="12" rx="3" fill="#4a5260" /><path d="M28 32h32" stroke="#f0506e" strokeWidth="4" /><path d="M28 32h32" stroke="#fff" strokeWidth="1.5" /><circle cx="58" cy="32" r="5" fill="#f0506e" opacity=".5" /></g>),
  drone: () => (<g><path d="M14 20 32 32 50 20M14 44l18-12 18 12" stroke="#4a5260" strokeWidth="3.5" /><rect x="24" y="26" width="16" height="12" rx="4" fill="#3a3f4a" /><circle cx="32" cy="32" r="2.5" fill="#5ce0a0" />{[[14, 20], [50, 20], [14, 44], [50, 44]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="9" ry="2.5" fill="#9aa8c0" />)}</g>),
  robot: () => (<g><path d="M32 6v6" stroke={C.md} strokeWidth="2.5" /><circle cx="32" cy="5" r="3" fill={C.red} /><rect x="16" y="12" width="32" height="22" rx="5" fill="#b9c8dc" /><circle cx="25" cy="23" r="4" fill="#38a9ec" /><circle cx="39" cy="23" r="4" fill="#38a9ec" /><rect x="14" y="36" width="36" height="20" rx="4" fill="#8a9ab0" /><rect x="26" y="42" width="12" height="6" rx="1" fill={C.fy} /><path d="M14 40H8v10M50 40h6v10" stroke="#8a9ab0" strokeWidth="4" fill="none" strokeLinecap="round" /></g>),
  automation: () => (<g><rect x="8" y="50" width="20" height="8" fill="#4a5260" /><path d="M18 50V34l16-14 10 8" stroke="#f08a2a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" /><circle cx="18" cy="34" r="4" fill="#4a5260" /><circle cx="34" cy="20" r="4" fill="#4a5260" /><path d="M44 28l6-4M44 28l6 4" stroke="#4a5260" strokeWidth="3" strokeLinecap="round" /><rect x="40" y="46" width="16" height="12" fill={C.w} /></g>),
  ai: () => (<g><path d="M30 10a10 10 0 0 0-14 4 10 10 0 0 0-6 16 10 10 0 0 0 6 14 10 10 0 0 0 14 6ZM34 10a10 10 0 0 1 14 4 10 10 0 0 1 6 16 10 10 0 0 1-6 14 10 10 0 0 1-14 6Z" fill="#c48bfa" /><path d="M20 24h6v8M44 24h-6v8M22 40h8M42 40h-8" stroke="#6d3fc4" strokeWidth="2.2" fill="none" /></g>),
  algorithm: () => (<g><rect x="22" y="6" width="20" height="10" rx="5" fill="#5ce0a0" /><path d="M32 16v6M32 38v6M24 52h-8V30h6M40 30h8v22h-8" stroke="#9aa8c0" strokeWidth="2" fill="none" /><path d="M32 22 42 30 32 38 22 30Z" fill={C.fy} /><rect x="22" y="44" width="20" height="12" rx="2" fill="#7ab0e0" /></g>),
  smartphone: () => (<g><rect x="18" y="4" width="28" height="56" rx="6" fill="#2a2d36" /><rect x="21" y="10" width="22" height="42" rx="2" fill="#4a7ab0" /><rect x="24" y="14" width="7" height="7" rx="2" fill={C.fy} /><rect x="33" y="14" width="7" height="7" rx="2" fill="#5ce0a0" /><rect x="24" y="24" width="7" height="7" rx="2" fill="#f0506e" /><circle cx="32" cy="56" r="1.8" fill="#6a7080" /></g>),
  app: () => (<g>{[0, 1, 2, 3].map((i) => <rect key={i} x={10 + (i % 2) * 24} y={10 + Math.floor(i / 2) * 24} width="20" height="20" rx="6" fill={["#f0506e", "#38a9ec", "#5ce0a0", C.fy][i]} />)}</g>),
  virtual_reality: () => (<g><path d="M6 24q0-6 6-6h40q6 0 6 6v14q0 6-6 6H40l-4-6h-8l-4 6H12q-6 0-6-6Z" fill="#3a3f4a" /><rect x="12" y="24" width="16" height="12" rx="4" fill="#7a5cc4" /><rect x="36" y="24" width="16" height="12" rx="4" fill="#7a5cc4" /><path d="M6 28H2M58 28h4" stroke="#3a3f4a" strokeWidth="4" /></g>),
  cloud_storage: () => (<g>{cloud(32, 30, 1.3, "#7ab0e0")}<path d="M32 46V28M24 34l8-8 8 8" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>),
  nanobot: () => (<g><circle cx="32" cy="32" r="24" fill="#1f2233" /><rect x="24" y="24" width="16" height="16" rx="4" fill="#9aa8c0" /><path d="M24 30h-8M24 36h-8M40 30h8M40 36h8M30 24v-8M36 40v8" stroke="#9aa8c0" strokeWidth="2" /><circle cx="32" cy="32" r="3" fill="#5ce0a0" /></g>),
  quantum_computer: () => (<g><circle cx="32" cy="32" r="5" fill={C.p} />{[0, 60, 120].map((a) => <ellipse key={a} cx="32" cy="32" rx="26" ry="9" fill="none" stroke="#38d6c4" strokeWidth="2.5" transform={`rotate(${a} 32 32)`} />)}<circle cx="56" cy="34" r="3" fill={C.fy} /></g>),
  gps: () => (<g><path d="M32 58S12 36 12 24a20 20 0 0 1 40 0c0 12-20 34-20 34Z" fill="#f0506e" /><circle cx="32" cy="24" r="8" fill="#fff" /></g>),

  /* ------------------------------------------------------------- COSMOS */
  sky: () => (<g><rect x="4" y="6" width="56" height="52" rx="8" fill="#7cc4f0" />{cloud(26, 26, 0.7)}{cloud(44, 42, 0.55)}</g>),
  night: () => (<g><rect x="4" y="6" width="56" height="52" rx="8" fill={C.n} /><path d="M38 14a14 14 0 1 0 10 24 12 12 0 1 1-10-24Z" fill="#f4e9b0" />{star(16, 18, 0.3, "#fff")}{star(22, 44, 0.25, "#fff")}{star(48, 50, 0.3, "#fff")}</g>),
  star: () => star(32, 33, 2.2),
  sun: () => (<g>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="30" y="4" width="4" height="10" rx="2" fill={C.fo} transform={`rotate(${a} 32 32)`} />)}<circle cx="32" cy="32" r="15" fill={C.fy} /></g>),
  moon: () => (<g><circle cx="32" cy="32" r="22" fill="#e6e2d0" /><circle cx="24" cy="26" r="5" fill="#cfcab4" /><circle cx="40" cy="38" r="6" fill="#cfcab4" /><circle cx="38" cy="20" r="3" fill="#cfcab4" /></g>),
  space: () => (<g><rect x="4" y="6" width="56" height="52" rx="8" fill="#0f0c2e" />{[[14, 16, 1.5], [40, 12, 1], [50, 30, 1.8], [22, 40, 1.2], [36, 48, 1.5], [12, 50, 1], [30, 26, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" />)}{planet(44, 44, 6, "#a78bfa")}</g>),
  gravity: () => (<g><path d="M8 30q24 20 48 0M12 40q20 14 40 0M18 50q14 8 28 0" stroke={C.p} strokeWidth="2.5" fill="none" /><circle cx="32" cy="16" r="9" fill={C.red} /><path d="M32 7q2-4 6-4" stroke={C.ld} strokeWidth="2" fill="none" /></g>),
  orbit: () => (<g><ellipse cx="32" cy="32" rx="26" ry="14" fill="none" stroke="#7ab0e0" strokeWidth="2" strokeDasharray="4 3" /><circle cx="32" cy="32" r="9" fill={C.fy} /><circle cx="56" cy="26" r="5" fill="#38a9ec" /></g>),
  planet: () => planet(32, 32, 15, "#f0a050", "#e8d6a0"),
  mars: () => (<g>{planet(32, 32, 22, "#d0542a")}<path d="M16 26q6 4 12 0M34 42q6-2 10 2" stroke="#a03a1a" strokeWidth="3" fill="none" /></g>),
  asteroid: () => (<g><path d="M10 36 16 16l18-8 16 10 6 18-12 16-20 2Z" fill="#7a7068" /><circle cx="26" cy="26" r="4" fill="#5a524c" /><circle cx="40" cy="38" r="5" fill="#5a524c" /><circle cx="22" cy="44" r="2.5" fill="#5a524c" /></g>),
  meteor: () => (<g><path d="M8 8l30 30" stroke={C.fo} strokeWidth="10" strokeLinecap="round" opacity=".5" /><path d="M14 14l26 26" stroke={C.fy} strokeWidth="4" strokeLinecap="round" /><circle cx="44" cy="44" r="12" fill="#7a5a48" /><circle cx="40" cy="40" r="3" fill="#5a4034" /></g>),
  comet: () => (<g><path d="M6 8q20 10 34 26" stroke="#7ad0f0" strokeWidth="12" strokeLinecap="round" opacity=".35" /><path d="M10 12q18 10 30 22" stroke="#bfe8ff" strokeWidth="5" strokeLinecap="round" /><circle cx="44" cy="40" r="9" fill="#e6f7ff" /></g>),
  rocket: () => (<g><path d="M32 4q14 12 12 36H20Q18 16 32 4Z" fill="#e8eef8" /><path d="M32 4q8 6 10 14H22q2-8 10-14Z" fill={C.red} /><circle cx="32" cy="26" r="5" fill="#38a9ec" stroke={C.md} strokeWidth="2" /><path d="M20 30 10 44h10ZM44 30l10 14H44Z" fill={C.red} /><path d="M24 42q8 22 16 0Z" fill={C.fo} /></g>),
  astronaut: () => (<g><rect x="18" y="34" width="28" height="22" rx="6" fill="#e8eef8" /><circle cx="32" cy="22" r="15" fill="#e8eef8" /><rect x="22" y="15" width="20" height="13" rx="6" fill="#2b5c8a" /><path d="M25 18h6" stroke="#7ab0e0" strokeWidth="2.5" strokeLinecap="round" /><rect x="27" y="40" width="10" height="7" rx="1" fill={C.red} /></g>),
  satellite: () => (<g><rect x="4" y="24" width="18" height="14" fill="#2b4f8a" /><rect x="42" y="24" width="18" height="14" fill="#2b4f8a" /><path d="M10 24v14M16 24v14M48 24v14M54 24v14" stroke="#8fb8f0" strokeWidth="1" /><rect x="24" y="20" width="16" height="22" rx="2" fill={C.g} /><path d="M22 31h-2M44 31h-2" stroke={C.md} strokeWidth="2" /><path d="M32 20v-8" stroke={C.md} strokeWidth="2" /><circle cx="32" cy="10" r="3" fill="#e8eef8" /></g>),
  space_station: () => (<g><rect x="4" y="18" width="14" height="28" fill="#2b4f8a" /><rect x="46" y="18" width="14" height="28" fill="#2b4f8a" /><rect x="18" y="29" width="28" height="6" fill={C.m} /><rect x="24" y="22" width="16" height="20" rx="4" fill="#e8eef8" /><circle cx="32" cy="32" r="3" fill="#38a9ec" /></g>),
  solar_system: () => (<g><circle cx="32" cy="32" r="7" fill={C.fy} />{[14, 21, 28].map((r) => <circle key={r} cx="32" cy="32" r={r} fill="none" stroke="#5a6a9a" strokeWidth="1.2" />)}<circle cx="46" cy="32" r="3" fill="#38a9ec" /><circle cx="18" cy="20" r="3.5" fill="#d0542a" /><circle cx="40" cy="58" r="4" fill="#f0a050" /></g>),
  galaxy: () => (<g><ellipse cx="32" cy="32" rx="26" ry="22" fill="#2a1f5e" /><path d="M32 32q-14-4-12-14t16-6M32 32q14 4 12 14t-16 6M32 32q4-14 14-12M32 32q-4 14-14 12" stroke="#c4b5fd" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="32" cy="32" r="4" fill="#fff" /></g>),
  nebula: () => (<g><ellipse cx="26" cy="30" rx="20" ry="14" fill="#c84ab0" opacity=".6" /><ellipse cx="40" cy="36" rx="18" ry="14" fill="#4a7ae0" opacity=".6" /><ellipse cx="32" cy="32" rx="10" ry="8" fill="#f0a0d0" opacity=".6" />{star(22, 24, 0.25, "#fff")}{star(44, 40, 0.3, "#fff")}</g>),
  black_hole: () => (<g><ellipse cx="32" cy="32" rx="28" ry="10" fill="none" stroke={C.fo} strokeWidth="5" /><ellipse cx="32" cy="32" rx="22" ry="7" fill="none" stroke={C.fy} strokeWidth="2" /><circle cx="32" cy="32" r="12" fill="#05040e" /></g>),
  supernova: () => (<g>{[0, 30, 60, 90, 120, 150].map((a) => <path key={a} d="M32 2l3 30-3 30-3-30Z" fill={a % 60 ? C.fo : C.fy} transform={`rotate(${a} 32 32)`} />)}<circle cx="32" cy="32" r="10" fill="#fff" /></g>),
  exoplanet: () => (<g><circle cx="14" cy="16" r="8" fill="#f0506e" opacity=".9" />{planet(36, 38, 18, "#3fb8a0")}<path d="M22 34q14 6 28-2" stroke="#2a8a78" strokeWidth="3" fill="none" /></g>),
  deep_space: () => (<g><rect x="4" y="6" width="56" height="52" rx="8" fill="#05040e" />{[[16, 18], [44, 14], [30, 34], [50, 44], [14, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1" fill="#c4b5fd" />)}<ellipse cx="38" cy="30" rx="8" ry="3" fill="#3a2f7a" /></g>),
  dark_matter: () => (<g><circle cx="32" cy="32" r="24" fill="#120e28" /><circle cx="32" cy="32" r="24" fill="none" stroke="#5a4aa0" strokeWidth="2" strokeDasharray="3 4" /><circle cx="32" cy="32" r="14" fill="none" stroke="#3a2f7a" strokeWidth="2" strokeDasharray="2 3" /><circle cx="32" cy="32" r="4" fill="#5a4aa0" /></g>),
  wormhole: () => (<g>{[24, 18, 12, 7].map((r, i) => <ellipse key={r} cx="32" cy={32 + i * 2} rx={r + 4} ry={r} fill="none" stroke={["#4a3aa0", "#7a5cc4", "#a78bfa", "#e0d4ff"][i]} strokeWidth="3" />)}<circle cx="32" cy="38" r="3" fill="#fff" /></g>),
  universe: () => (<g><circle cx="32" cy="32" r="27" fill="#0f0c2e" /><path d="M32 32q-12-2-10-12t14-4M32 32q12 2 10 12t-14 4" stroke="#c4b5fd" strokeWidth="2.5" fill="none" />{planet(16, 46, 4, "#f0a050")}{planet(48, 16, 3, "#38a9ec")}{[[12, 22], [50, 44], [40, 54], [22, 10]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill="#fff" />)}<circle cx="32" cy="32" r="27" fill="none" stroke={C.p} strokeWidth="2" /></g>),
  telescope: () => (<g><path d="M10 30 46 12l4 10-36 18Z" fill="#7a5cc4" /><path d="M44 10l8-4 6 12-8 4Z" fill="#5a3ca0" /><path d="M28 32 18 58M30 32l10 26M29 32v26" stroke={C.md} strokeWidth="3" /></g>),
  constellation: () => (<g><rect x="4" y="6" width="56" height="52" rx="8" fill={C.n} /><path d="M12 44 22 30l14 6 10-16 8 4" stroke="#7a8ad0" strokeWidth="1.5" fill="none" />{[[12, 44], [22, 30], [36, 36], [46, 20], [54, 24]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" fill="#fff" />)}</g>),
  cosmic_dust: () => (<g>{[[14, 20, 2], [24, 14, 1.4], [30, 28, 2.6], [42, 20, 1.8], [50, 32, 2.2], [20, 40, 1.8], [36, 44, 2.4], [48, 50, 1.4], [12, 52, 1.6], [28, 54, 1.2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? "#c4b5fd" : "#f0c0e0"} />)}</g>),
  pulsar: () => (<g><path d="M32 32 18 4h28ZM32 32l14 28H18Z" fill="#7ad0f0" opacity=".45" /><circle cx="32" cy="32" r="8" fill="#e6f7ff" /><ellipse cx="32" cy="32" rx="18" ry="5" fill="none" stroke="#7ad0f0" strokeWidth="2" /></g>),
  quasar: () => (<g><ellipse cx="32" cy="32" rx="26" ry="9" fill="#e07a2a" opacity=".7" /><path d="M32 2v60" stroke="#bfe8ff" strokeWidth="5" strokeLinecap="round" /><circle cx="32" cy="32" r="8" fill="#fff" /></g>),
  rainbow: () => (<g>{[C.red, C.fo, C.fy, C.lf, C.w, C.p].map((f, i) => <path key={f} d={`M${6 + i * 3.5} 48a${26 - i * 3.5} ${26 - i * 3.5} 0 0 1 ${52 - i * 7} 0`} stroke={f} strokeWidth="3.6" fill="none" />)}{cloud(12, 48, 0.4)}{cloud(52, 48, 0.4)}</g>),
  unicorn: () => (<g><path d="M18 58V36q0-16 12-24l4-6 2 8q14 6 14 20l-4 6-10-4-6 22Z" fill="#f8f4ff" /><path d="M36 8 44 -2l-2 12Z" fill={C.g} /><path d="M30 12q-8 8-10 22" stroke="#e879f9" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M26 16q-6 8-6 16" stroke="#7ad0f0" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="38" cy="22" r="2" fill={C.dk} /></g>),
  aurora: () => (<g><rect x="4" y="6" width="56" height="52" rx="8" fill={C.n} /><path d="M6 34q10-22 20-8t18-12 16 6" stroke="#5ce0a0" strokeWidth="7" fill="none" strokeLinecap="round" opacity=".8" /><path d="M8 42q12-16 22-4t26-10" stroke="#a78bfa" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" /><path d="M4 50l12-6 10 4 14-8 20 8v10H4Z" fill="#1a1640" /></g>),
  alien: () => (<g><path d="M32 6c14 0 22 10 22 22 0 14-12 28-22 28S10 42 10 28C10 16 18 6 32 6Z" fill="#7ad06a" /><ellipse cx="22" cy="30" rx="7" ry="10" fill={C.dk} transform="rotate(-25 22 30)" /><ellipse cx="42" cy="30" rx="7" ry="10" fill={C.dk} transform="rotate(25 42 30)" /><path d="M28 46q4 2 8 0" stroke="#3a7a2e" strokeWidth="2" fill="none" /></g>),
  time_machine: () => (<g><circle cx="32" cy="32" r="24" fill="#3a2f7a" />{[0, 1, 2].map((i) => <circle key={i} cx="32" cy="32" r={20 - i * 5} fill="none" stroke={[C.g, C.p, "#7ad0f0"][i]} strokeWidth="2" strokeDasharray="5 3" />)}<path d="M32 20v12l8 5" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" /></g>),
};

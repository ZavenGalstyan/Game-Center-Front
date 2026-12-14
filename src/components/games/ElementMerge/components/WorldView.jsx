/**
 * Element Merge — the evolving miniature world. A single lightweight 2.5D
 * (isometric) SVG island whose features switch on as key elements are
 * discovered. Static shapes + a few CSS keyframe loops (clouds, smoke,
 * birds, orbit) — no canvas, no per-frame JS. `FEATURES` doubles as the
 * source for "your world evolved" notices in ElementMerge.jsx.
 */
import { memo } from "react";

/** Island ground grid -> screen. u,v in [-1,1]; (−1,−1) is the back corner. */
const P = (u, v) => [200 + (u - v) * 76, 142 + (u + v) * 38];
const pt = (u, v) => P(u, v).join(",");

export const FEATURES = [
  { key: "land", req: ["land"], label: "The land spreads wide" },
  { key: "sea", req: ["sea"], label: "A sea surrounds the island" },
  { key: "clouds", req: ["cloud"], label: "Clouds drift over the world" },
  { key: "rain", req: ["rain"], label: "Rain begins to fall" },
  { key: "mountains", req: ["mountain"], label: "Mountains rise" },
  { key: "volcano", req: ["volcano"], label: "A volcano awakens" },
  { key: "snow", req: ["snow"], label: "Snow caps the peaks" },
  { key: "lake", req: ["lake"], label: "A lake fills the valley" },
  { key: "river", req: ["river"], label: "A river runs to the sea" },
  { key: "desert", req: ["desert"], label: "Dunes spread in the east" },
  { key: "beach", req: ["beach"], label: "Sandy beaches form" },
  { key: "grass", req: ["plant"], label: "The land turns green" },
  { key: "trees", req: ["tree"], label: "Trees take root" },
  { key: "forest", req: ["forest"], label: "A forest grows" },
  { key: "flowers", req: ["flower"], label: "Flowers bloom" },
  { key: "fish", req: ["fish"], label: "Fish fill the waters" },
  { key: "whale", req: ["whale"], label: "Whales sing offshore" },
  { key: "birds", req: ["bird"], label: "Birds take flight" },
  { key: "animals", req: ["animal"], label: "Animals roam the meadows" },
  { key: "people", req: ["human"], label: "The first people arrive" },
  { key: "hut", req: ["hut"], label: "The first shelter stands" },
  { key: "houses", req: ["house"], label: "Houses are built" },
  { key: "village", req: ["village"], label: "A village grows" },
  { key: "farm", req: ["farm"], label: "Fields are ploughed" },
  { key: "road", req: ["road"], label: "Roads connect the land" },
  { key: "boat", req: ["boat"], label: "Boats set sail" },
  { key: "bridge", req: ["bridge"], label: "A bridge spans the river" },
  { key: "city", req: ["city"], label: "A city rises" },
  { key: "factory", req: ["factory"], label: "Factories start working" },
  { key: "railway", req: ["railway"], label: "Railways are laid" },
  { key: "car", req: ["car"], label: "Cars drive the roads" },
  { key: "power", req: ["electricity"], label: "Power lines hum" },
  { key: "lights", req: ["lightbulb"], label: "The city lights up" },
  { key: "towers", req: ["skyscraper"], label: "Skyscrapers touch the clouds" },
  { key: "antenna", req: ["internet"], label: "The world goes online" },
  { key: "solar", req: ["solar_panel"], label: "Solar fields gleam" },
  { key: "robot", req: ["robot"], label: "Robots lend a hand" },
  { key: "drone", req: ["drone"], label: "Drones buzz overhead" },
  { key: "sun", req: ["sun"], label: "The sun shines" },
  { key: "moon", req: ["moon"], label: "The moon rises" },
  { key: "stars", req: ["star"], label: "Stars appear" },
  { key: "rocket", req: ["rocket"], label: "A rocket stands ready" },
  { key: "satellite", req: ["satellite"], label: "A satellite circles the world" },
  { key: "station", req: ["space_station"], label: "A space station orbits" },
  { key: "planet", req: ["planet"], label: "A new planet in the sky" },
  { key: "galaxy", req: ["galaxy"], label: "The galaxy glows above" },
  { key: "rainbow", req: ["rainbow"], label: "A rainbow arcs over the world" },
  { key: "dragon", req: ["dragon"], label: "A dragon nests on the volcano" },
  { key: "aurora", req: ["aurora"], label: "Auroras dance in the sky" },
];

export function activeFeatures(discoveredSet) {
  const on = new Set();
  for (const f of FEATURES) if (f.req.every((id) => discoveredSet.has(id))) on.add(f.key);
  return on;
}

const Tree = ({ u, v, s = 1, pine }) => {
  const [x, y] = P(u, v);
  return pine ? (
    <g transform={`translate(${x} ${y}) scale(${s})`}><rect x="-1.5" y="-4" width="3" height="5" fill="#6b4423" /><path d="M0-22 7-3H-7Z" fill="#2e7d3e" /><path d="M0-22 7-3H0Z" fill="#256a34" /></g>
  ) : (
    <g transform={`translate(${x} ${y}) scale(${s})`}><rect x="-1.5" y="-6" width="3" height="7" fill="#6b4423" /><circle cy="-12" r="7.5" fill="#43a64e" /><circle cx="2.5" cy="-11" r="5" fill="#368c40" /></g>
  );
};

const House = ({ u, v, s = 1, roof = "#c8553d", wall = "#f1e3c6", lit }) => {
  const [x, y] = P(u, v);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-9-2 0 3V-9L-9-14Z" fill={wall} />
      <path d="M0 3 9-2V-14L0-9Z" fill="#d8c7a4" />
      <path d="M-10-13 0-8 0-20-5-22Z" fill={roof} />
      <path d="M0-8 10-13 5-22 0-20Z" fill="#9e3f2c" />
      <rect x="-6" y="-9" width="3" height="3.5" fill={lit ? "#ffd86b" : "#7ab8d8"} transform="skewY(29)" />
    </g>
  );
};

const Tower = ({ u, v, h, w = 9, c = "#7d8fb0", lit }) => {
  const [x, y] = P(u, v);
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-w} 0 0 ${w / 2} 0 ${w / 2 - h} ${-w} ${-h}Z`} fill={c} />
      <path d={`M0 ${w / 2} ${w} 0 ${w} ${-h} 0 ${w / 2 - h}Z`} fill="#56647f" />
      <path d={`M${-w} ${-h} 0 ${-h - w / 2} ${w} ${-h} 0 ${w / 2 - h}Z`} fill="#a5b4cf" />
      {Array.from({ length: Math.floor(h / 8) }).map((_, i) => (
        <path key={i} d={`M${-w + 2} ${-h + 5 + i * 8}l${w - 4} ${(w - 4) / 2}`} stroke={lit ? "#ffd86b" : "#b8d4f0"} strokeWidth="1.6" />
      ))}
    </g>
  );
};

function WorldView({ discovered, eras = 1, compact = false }) {
  const has = (id) => discovered.has(id);
  const f = activeFeatures(discovered);
  const big = f.has("land");
  const green = f.has("grass");
  const sky = eras >= 5 ? "space" : eras >= 4 ? "dusk" : eras >= 2 ? "day" : discovered.size > 4 ? "dawn" : "void";
  const lit = f.has("lights");

  return (
    <div className={`em-world em-world--${sky}${compact ? " em-world--compact" : ""}`} aria-hidden="true">
      <svg className="em-world__svg" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid meet">
        {/* -------- sky layer */}
        {(f.has("stars") || sky === "space" || sky === "void") && (
          <g className="em-world__stars">
            {[[30, 20], [80, 50], [130, 14], [190, 30], [250, 12], [300, 44], [360, 22], [380, 70], [20, 80], [340, 90], [110, 84], [270, 70]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.6} fill="#fff" style={{ "--i": i }} />
            ))}
          </g>
        )}
        {f.has("galaxy") && <g opacity=".75"><ellipse cx="70" cy="40" rx="34" ry="11" fill="#7c5cd6" opacity=".35" transform="rotate(-18 70 40)" /><path d="M70 40q-18-4-14-12t20 0M70 40q18 4 14 12t-20 0" stroke="#d8c8ff" strokeWidth="2" fill="none" transform="rotate(-18 70 40)" /><circle cx="70" cy="40" r="3" fill="#fff" /></g>}
        {f.has("aurora") && <g className="em-world__aurora" opacity=".6"><path d="M0 60q60-40 120-10t140-20 140 10" stroke="#5ce0a0" strokeWidth="14" fill="none" /><path d="M0 74q70-30 140-6t130-14 130 8" stroke="#a78bfa" strokeWidth="9" fill="none" /></g>}
        {f.has("sun") && <g className="em-world__sun"><circle cx="340" cy="44" r="25" fill="#fff3b0" opacity=".18" /><circle cx="340" cy="44" r="16" fill="#ffd23f" /></g>}
        {f.has("moon") && <g><circle cx="44" cy="44" r="12" fill="#ece6c8" /><circle cx="50" cy="40" r="11" fill={sky === "space" ? "#0d0a26" : sky === "dusk" ? "#3a3470" : "#7cc4f0"} opacity=".85" /></g>}
        {f.has("planet") && <g><circle cx="290" cy="30" r="9" fill="#f0a050" /><ellipse cx="290" cy="30" rx="16" ry="4" fill="none" stroke="#e8d6a0" strokeWidth="2" transform="rotate(-15 290 30)" /></g>}
        {f.has("station") && <g transform="translate(150 26)"><rect x="-14" y="-4" width="9" height="8" fill="#3a6ab0" /><rect x="5" y="-4" width="9" height="8" fill="#3a6ab0" /><rect x="-5" y="-1.5" width="10" height="3" fill="#cfd6e0" /><circle r="3" fill="#e8eef8" /></g>}
        {f.has("rainbow") && <g opacity=".7">{["#e8452c", "#ff8a1f", "#ffd23f", "#4cbf56", "#38a9ec", "#a78bfa"].map((c, i) => <path key={c} d={`M${110 + i * 4} 150a${90 - i * 4} ${78 - i * 4} 0 0 1 ${180 - i * 8} 0`} stroke={c} strokeWidth="3.5" fill="none" />)}</g>}

        {/* -------- sea plane */}
        {f.has("sea") && (
          <g>
            <path d={`M${P(-1.55, -1.55)}L${P(1.55, -1.55)}L${P(1.55, 1.55)}L${P(-1.55, 1.55)}Z`} fill="#2f86c8" opacity=".95" />
            <path className="em-world__shimmer" d="M60 170q10-4 20 0M300 190q10-4 20 0M110 220q10-4 20 0M330 120q10-4 20 0M70 120q10-4 20 0" stroke="#a8e6ff" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* -------- island */}
        <g transform={big ? undefined : "translate(200 140) scale(.55) translate(-200 -140)"}>
          <path d={`M${pt(-1, 1)} ${pt(1, 1)} ${P(1, 1)[0]},${P(1, 1)[1] + 22} ${P(-1, 1)[0]},${P(-1, 1)[1] + 22}Z`} fill="#6e4a28" />
          <path d={`M${pt(1, 1)} ${pt(1, -1)} ${P(1, -1)[0]},${P(1, -1)[1] + 22} ${P(1, 1)[0]},${P(1, 1)[1] + 22}Z`} fill="#58391e" />
          <path d={`M${pt(-1, -1)} ${pt(1, -1)} ${pt(1, 1)} ${pt(-1, 1)}Z`} fill={green ? "#6cbf5a" : big ? "#b08a5a" : "#8a7a6a"} />
          {green && <path d={`M${pt(-1, -1)} ${pt(1, -1)} ${pt(1, 1)} ${pt(-1, 1)}Z`} fill="none" stroke="#86d26e" strokeWidth="3" />}
          {f.has("beach") && <path d={`M${pt(-1, 1)} ${pt(1, 1)} ${pt(1, -1)}`} fill="none" stroke="#f1d08a" strokeWidth="7" strokeLinejoin="round" />}
          {f.has("desert") && <g><path d={`M${pt(0.45, -0.95)} ${pt(0.95, -0.95)} ${pt(0.95, -0.2)} ${pt(0.45, -0.2)}Z`} fill="#f1d08a" /><path d={`M${pt(0.55, -0.7)}q8-6 16 0M${pt(0.7, -0.45)}q8-6 16 0`} stroke="#d9b46a" strokeWidth="2" fill="none" /></g>}
          {f.has("farm") && <g><path d={`M${pt(0.35, 0.05)} ${pt(0.85, 0.05)} ${pt(0.85, 0.45)} ${pt(0.35, 0.45)}Z`} fill="#e8c25a" />{[0.12, 0.22, 0.32].map((d) => <path key={d} d={`M${pt(0.35, 0.05 + d)}L${pt(0.85, 0.05 + d)}`} stroke="#c99a3c" strokeWidth="1.5" />)}</g>}
          {f.has("lake") && <ellipse cx={P(-0.05, -0.15)[0]} cy={P(-0.05, -0.15)[1]} rx="30" ry="12" fill="#3aa0e0" stroke="#a8e6ff" strokeWidth="1.5" />}
          {f.has("river") && <path d={`M${pt(-0.75, -0.75)}Q${pt(-0.5, 0.05)} ${pt(-0.25, 0.25)}T${pt(-0.2, 1)}`} stroke="#3aa0e0" strokeWidth="6" fill="none" strokeLinecap="round" />}
          {f.has("road") && <path d={`M${pt(0.05, 0.25)}L${pt(0.9, 0.25)}M${pt(0.05, 0.25)}L${pt(0.05, 1)}`} stroke="#5a5f6e" strokeWidth="5" fill="none" />}
          {f.has("railway") && <path d={`M${pt(0.98, -0.9)}L${pt(0.98, 0.95)}`} stroke="#8a8f99" strokeWidth="3" strokeDasharray="2 2" />}
          {f.has("solar") && [0, 1, 2].map((i) => { const [x, y] = P(0.5 + i * 0.13, 0.75); return <path key={i} d={`M${x - 7} ${y}l7-4 7 4-7 4Z`} fill="#2b4f8a" stroke="#8fb8f0" strokeWidth=".6" />; })}

          {/* back row */}
          {f.has("mountains") && <g>
            {[[-0.85, -0.75, 1.25], [-0.45, -0.9, 1], [-0.95, -0.35, 0.8]].map(([u, v, s], i) => { const [x, y] = P(u, v); return (
              <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-26 6 0-40 26 6Z" fill="#8d96a3" /><path d="M0-40 26 6 4 10Z" fill="#6b7480" />{f.has("snow") && <path d="M0-40-9-24-3-26 2-21 9-25Z" fill="#f4f8ff" />}</g>
            ); })}
          </g>}
          {f.has("volcano") && (() => { const [x, y] = P(0.1, -0.95); return (
            <g transform={`translate(${x} ${y})`}><path d="M-30 8-8-30H8L30 8Z" fill="#6b4a3a" /><path d="M-8-30H8L4-24-2-27-6-24Z" fill="#ff8a1f" /><path d="M2-26q-4 14-10 26" stroke="#ff8a1f" strokeWidth="2.5" fill="none" />
              <g className="em-world__smoke"><circle cx="0" cy="-38" r="6" fill="#8a8f99" opacity=".7" /><circle cx="6" cy="-48" r="8" fill="#8a8f99" opacity=".5" /></g>
              {f.has("dragon") && <path d="M14-30q8-8 16-2-6 0-8 4l6 2-10 0Z" fill="#3fb070" />}
            </g>); })()}
          {f.has("forest") && [[-0.8, -0.1], [-0.65, 0.05], [-0.85, 0.15], [-0.7, 0.3], [-0.9, 0.4], [-0.55, 0.2], [-0.75, 0.5]].map(([u, v], i) => <Tree key={i} u={u} v={v} pine s={1.1} />)}
          {f.has("antenna") && (() => { const [x, y] = P(-0.35, -0.4); return (
            <g transform={`translate(${x} ${y})`}><path d="M-6 0 0-38 6 0M-4-12h8M-2-24h4" stroke="#c4cdd8" strokeWidth="1.8" fill="none" /><circle cy="-40" r="2.5" fill="#f0506e" /><g className="em-world__signal" fill="none" stroke="#7ad0f0" strokeWidth="1.5"><path d="M-8-46q8-8 16 0" /><path d="M-13-50q13-12 26 0" /></g></g>); })()}
          {f.has("factory") && (() => { const [x, y] = P(0.7, -0.35); return (
            <g transform={`translate(${x} ${y})`}><path d="M-16 4V-10l8 4v-4l8 4v-4l8 4v12Z" fill="#8a4a3a" /><rect x="10" y="-26" width="5" height="26" fill="#6a3a2a" /><g className="em-world__smoke"><circle cx="12" cy="-32" r="5" fill="#9aa3ad" opacity=".7" /><circle cx="17" cy="-41" r="7" fill="#9aa3ad" opacity=".45" /></g></g>); })()}
          {f.has("city") && <g>
            <Tower u={0.05} v={-0.55} h={f.has("towers") ? 64 : 30} lit={lit} />
            <Tower u={0.3} v={-0.5} h={f.has("towers") ? 46 : 22} w={8} c="#8a9ec0" lit={lit} />
            <Tower u={0.15} v={-0.3} h={f.has("towers") ? 52 : 26} w={8} c="#6f86ad" lit={lit} />
            <Tower u={-0.1} v={-0.35} h={20} w={7} c="#9aaccc" lit={lit} />
          </g>}
          {f.has("power") && [[-0.2, 0.0], [0.3, -0.05], [0.8, -0.1]].map(([u, v], i, arr) => { const [x, y] = P(u, v); const n = arr[i + 1] && P(...arr[i + 1]); return (
            <g key={i}><path d={`M${x - 3} ${y}L${x} ${y - 26}L${x + 3} ${y}M${x - 5} ${y - 20}h10`} stroke="#7a8496" strokeWidth="1.4" fill="none" />{n && <path d={`M${x} ${y - 22}Q${(x + n[0]) / 2} ${(y + n[1]) / 2 - 14} ${n[0]} ${n[1] - 22}`} stroke="#5a6070" strokeWidth=".8" fill="none" />}</g>); })}

          {/* middle row */}
          {f.has("hut") && !f.has("houses") && (() => { const [x, y] = P(-0.1, 0.45); return <g transform={`translate(${x} ${y})`}><path d="M-10 2 0-16 10 2Z" fill="#d9b46a" /><path d="M-3 2 0-5 3 2Z" fill="#6e4a28" /></g>; })()}
          {f.has("houses") && <><House u={-0.15} v={0.45} lit={lit} /><House u={0.15} v={0.55} roof="#3b7fc4" lit={lit} /></>}
          {f.has("village") && <><House u={-0.3} v={0.7} s={0.9} roof="#d9a521" lit={lit} /><House u={0.3} v={0.85} s={0.9} lit={lit} /><House u={-0.05} v={0.85} s={0.85} roof="#3b7fc4" lit={lit} /></>}
          {f.has("bridge") && (() => { const [x, y] = P(-0.27, 0.55); return <path d={`M${x - 14} ${y + 4}q14-12 28-4`} stroke="#8a5a32" strokeWidth="4" fill="none" />; })()}
          {f.has("trees") && [[0.6, 0.55], [0.75, 0.7], [0.5, 0.9], [0.9, 0.55]].map(([u, v], i) => <Tree key={i} u={u} v={v} s={0.95} />)}
          {f.has("flowers") && [[0.2, 0.15], [0.3, 0.2], [0.25, 0.05], [-0.4, 0.85], [-0.5, 0.95]].map(([u, v], i) => { const [x, y] = P(u, v); return <circle key={i} cx={x} cy={y} r="2" fill={["#f58fb0", "#ffd23f", "#fff", "#a78bfa", "#f58fb0"][i]} />; })}
          {f.has("animals") && [[0.45, 0.15], [0.6, 0.3]].map(([u, v], i) => { const [x, y] = P(u, v); return (
            <g key={i} transform={`translate(${x} ${y})`}><ellipse cy="-5" rx="6" ry="3.5" fill={i ? "#f4f4f0" : "#9a6034"} /><circle cx="6" cy="-8" r="2.5" fill={i ? "#3a3a44" : "#9a6034"} /><path d="M-4-2v3M4-2v3" stroke="#3a3a44" strokeWidth="1.2" /></g>); })}
          {f.has("people") && [[0.0, 0.2], [0.12, 0.3]].map(([u, v], i) => { const [x, y] = P(u, v); return (
            <g key={i} transform={`translate(${x} ${y})`}><rect x="-1.6" y="-8" width="3.2" height="7" rx="1.4" fill={i ? "#e05a3c" : "#3b82f6"} /><circle cy="-10" r="2" fill="#f1c39b" /></g>); })}
          {f.has("robot") && (() => { const [x, y] = P(0.35, 0.35); return <g transform={`translate(${x} ${y})`}><rect x="-3.5" y="-12" width="7" height="6" rx="1.5" fill="#b9c8dc" /><rect x="-4" y="-6" width="8" height="6" rx="1" fill="#8a9ab0" /><circle cx="-1.5" cy="-9" r="1" fill="#38a9ec" /><circle cx="1.5" cy="-9" r="1" fill="#38a9ec" /></g>; })()}
          {f.has("car") && (() => { const [x, y] = P(0.5, 0.25); return <g className="em-world__car" transform={`translate(${x} ${y})`}><path d="M-7-2v-4l3-1 2-3h6l3 4v4Z" fill="#e05a3c" /><circle cx="-4" cy="-1" r="1.6" fill="#1f2233" /><circle cx="4" cy="-1" r="1.6" fill="#1f2233" /></g>; })()}
          {f.has("railway") && f.has("factory") && (() => { const [x, y] = P(0.98, 0.1); return <g transform={`translate(${x} ${y})`}><path d="M-6-2 6-8V-16L-6-10Z" fill="#e05a3c" /><path d="M-6-10 6-16" stroke="#ffd23f" strokeWidth="1" /></g>; })()}
          {f.has("rocket") && (() => { const [x, y] = P(0.85, 0.85); return (
            <g transform={`translate(${x} ${y})`}><path d="M-8 2 0-2 8 2 0 6Z" fill="#5a5f6e" /><path d="M0-34q6 6 5 26H-5q-1-20 5-26Z" fill="#e8eef8" /><path d="M0-34q3 3 4 8H-4q1-5 4-8Z" fill="#e8452c" /><path d="M-5-12-9-4h4ZM5-12l4 8H5Z" fill="#e8452c" /></g>); })()}
        </g>

        {/* -------- water life & boats (in front of the island) */}
        {f.has("sea") && f.has("fish") && <g className="em-world__fish"><path d="M68 196q6-6 12 0-6 6-12 0Zm12 0 5-4v8Z" fill="#f59e0b" /></g>}
        {f.has("sea") && f.has("whale") && <g transform="translate(330 205)"><path d="M-14 0q2-8 14-8t14 8Z" fill="#3b6fb0" /><path d="M-2-10q-1-6 2-9M-2-10q-5-4-8-3M-2-10q5-4 8-3" stroke="#a8e6ff" strokeWidth="1.5" fill="none" /></g>}
        {f.has("sea") && f.has("boat") && <g className="em-world__boat" transform="translate(110 228)"><path d="M-14 0h28l-5 6H-9Z" fill="#a0603a" /><path d="M0 0v-20" stroke="#6b4423" strokeWidth="1.5" /><path d="M1-19q10 8 0 16Z" fill="#f4ead8" /></g>}

        {/* -------- weather & flyers */}
        {f.has("clouds") && <g className="em-world__clouds">
          <g className="em-world__cloud" style={{ "--d": "38s" }}><path d="M40 62a8 8 0 0 1 2-15.6A11 11 0 0 1 62 42a9 9 0 0 1 14 4 8 8 0 0 1 0 16Z" fill={f.has("rain") && has("storm") ? "#6b7385" : "#f4f8fc"} opacity=".92" />
            {f.has("rain") && <path className="em-world__rain" d="M48 66l-3 10M58 66l-3 10M68 66l-3 10" stroke="#a8d8f8" strokeWidth="1.5" strokeLinecap="round" />}</g>
          <g className="em-world__cloud" style={{ "--d": "52s" }}><path d="M250 80a7 7 0 0 1 2-13A9 9 0 0 1 268 62a8 8 0 0 1 12 4 7 7 0 0 1 0 14Z" fill="#f4f8fc" opacity=".85" /></g>
        </g>}
        {f.has("birds") && <g className="em-world__birds" fill="none" stroke="#2a2f3a" strokeWidth="1.5" strokeLinecap="round"><path d="M200 70q4-4 8 0 4-4 8 0" /><path d="M222 60q3-3 6 0 3-3 6 0" /><path d="M186 58q3-3 6 0 3-3 6 0" /></g>}
        {f.has("drone") && <g className="em-world__drone" transform="translate(260 120)"><path d="M-8-2h16" stroke="#3a3f4a" strokeWidth="2" /><rect x="-3" y="-3" width="6" height="4" fill="#3a3f4a" /><path d="M-11-4h6M5-4h6" stroke="#9aa8c0" strokeWidth="1.5" /></g>}
        {f.has("satellite") && <g transform="translate(200 118)"><g className="em-world__orbit-x"><g className="em-world__orbit-y"><rect x="-9" y="-2.5" width="6" height="5" fill="#3a6ab0" /><rect x="3" y="-2.5" width="6" height="5" fill="#3a6ab0" /><rect x="-3" y="-3" width="6" height="6" fill="#f5c542" /></g></g></g>}
      </svg>
    </div>
  );
}

export default memo(WorldView);

/**
 * DEV-only browser harness (not imported by the game). On a dev page opened
 * with `?emtest=1`, run:
 *   await (await import('/src/components/games/ElementMerge/tools/harness.mjs')).setup()
 * Mounts <GamePlayer><GameRenderer name="Element Merge"> in StrictMode with
 * working Restart / Mute, then adds:
 *   __y() yield · __btn(text) click a button by label · __lang('en'|'ru')
 *   __drag(fromEl, toEl | {x,y}) — a real pointer drag between two DOM nodes
 *   window.__em (from the game) — state(), progress(), combine(a,b), go(s)
 */
export async function setup({ width = 1280, height = 720 } = {}) {
  const urls = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /\.vite\/deps\/(react|react-dom_client)\.js/.test(n));
  const R = await import(urls.find((u) => /deps\/react\.js/.test(u)));
  const RD = await import(urls.find((u) => /react-dom_client/.test(u)));
  const GP = (await import("/src/components/game/GamePlayer.jsx")).default;
  const GR = (await import("/src/components/games/GameRenderer.jsx")).default;
  const i18n = await import("/src/i18n/i18n.js");
  const React = R.default || R;
  const createRoot = RD.createRoot || RD.default.createRoot;
  document.body.innerHTML = `<div id="h" style="width:${width}px;height:${height}px;padding:10px"></div>`;
  const root = createRoot(document.getElementById("h"));
  const st = { muted: true, nonce: 0, game: "Element Merge" };
  window.__mount = () =>
    root.render(
      React.createElement(React.StrictMode, null,
        React.createElement(GP, {
          title: st.game, muted: st.muted,
          onToggleMute: () => { st.muted = !st.muted; window.__mount(); },
          onRestart: () => { st.nonce++; window.__mount(); },
        }, React.createElement(GR, { game: { name: st.game }, muted: st.muted, restartNonce: st.nonce }))));
  window.__st = st;
  window.__mount();
  const y = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  const t0 = performance.now();
  while (!window.__em && performance.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 100));
  window.__y = y;
  window.__lang = (l) => i18n.setLanguage(l);
  window.__btn = (text) => {
    const b = [...document.querySelectorAll(".em button")].find((x) => x.textContent.includes(text) && !x.disabled);
    if (b) b.click();
    return !!b;
  };
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const fire = (type, el, p) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, pointerId: 1, button: 0, isPrimary: true }));
  window.__drag = async (from, to) => {
    const a = center(from);
    const b = to.getBoundingClientRect ? center(to) : to;
    fire("pointerdown", from, a);
    for (let i = 1; i <= 6; i++) { fire("pointermove", window, { x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6 }); await y(); }
    fire("pointerup", window, b);
    await y(); await y();
  };
  window.__tap = async (el) => { const p = center(el); fire("pointerdown", el, p); fire("pointerup", window, p); await y(); await y(); };
  return true;
}

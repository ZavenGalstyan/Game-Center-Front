import { forwardRef, useCallback, useRef } from "react";
import ElementToken from "./ElementToken.jsx";
import ReactionFX from "./ReactionFX.jsx";
import WorldView from "./WorldView.jsx";

const MERGE_RADIUS = 46; // px, "close enough to combine" threshold
const TAP_SLOP = 6;

/**
 * The merge stage: the evolving world as a backdrop, with free-form element
 * tokens on top. Place, move, drag-to-combine, drag-to-trash and
 * tap-to-select. Token positions are normalized (0..1) against this box so
 * they survive resize/fullscreen.
 *
 * Performance: while a token is dragged its position is written straight
 * to the DOM node's transform — one React commit lands on pointerup.
 */
const WorkspaceCanvas = forwardRef(function WorkspaceCanvas(
  { tokens, discovered, eras, pickedUid, picking, onMove, onCombine, onRemove, onTapToken, onTapCanvas, bursts, onBurstDone, quality = "medium", particles = true, shakeUids, limitReached },
  containerRef,
) {
  const tokenNodes = useRef(new Map());
  const trashRef = useRef(null);
  const dragActive = useRef(false);

  const setTokenNode = useCallback((uid, node) => {
    if (node) tokenNodes.current.set(uid, node);
    else tokenNodes.current.delete(uid);
  }, []);

  const clearHoverHighlight = () => {
    for (const node of tokenNodes.current.values()) node.classList.remove("em-token--drop-target");
  };

  const onTokenPointerDown = useCallback((uid, e) => {
    if (dragActive.current) return;
    if (e.button !== undefined && e.button !== 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const node = tokenNodes.current.get(uid);
    if (!rect || !node) return;
    e.preventDefault();
    e.stopPropagation();
    dragActive.current = true;

    const startX = e.clientX;
    const startY = e.clientY;
    const tokenRect = node.getBoundingClientRect();
    const offsetX = startX - tokenRect.left - tokenRect.width / 2;
    const offsetY = startY - tokenRect.top - tokenRect.height / 2;
    const baseLeft = tokenRect.left + tokenRect.width / 2 - rect.left;
    const baseTop = tokenRect.top + tokenRect.height / 2 - rect.top;

    let moved = false;
    let hoverUid = null;
    let overTrash = false;

    const move = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > TAP_SLOP) { moved = true; node.classList.add("em-token--dragging"); }
      if (!moved) return;
      node.style.translate = `${dx}px ${dy}px`;
      node.style.zIndex = "50";

      const curX = baseLeft + dx;
      const curY = baseTop + dy;
      let best = null;
      let bestDist = MERGE_RADIUS;
      for (const [otherUid, otherNode] of tokenNodes.current) {
        if (otherUid === uid) continue;
        const or = otherNode.getBoundingClientRect();
        const d = Math.hypot(curX - (or.left + or.width / 2 - rect.left), curY - (or.top + or.height / 2 - rect.top));
        if (d < bestDist) { bestDist = d; best = otherUid; }
      }
      if (best !== hoverUid) {
        clearHoverHighlight();
        hoverUid = best;
        if (hoverUid) tokenNodes.current.get(hoverUid)?.classList.add("em-token--drop-target");
      }
      const tr = trashRef.current?.getBoundingClientRect();
      overTrash = Boolean(tr && ev.clientX >= tr.left && ev.clientX <= tr.right && ev.clientY >= tr.top && ev.clientY <= tr.bottom);
      trashRef.current?.classList.toggle("em-trash--armed", overTrash);
    };

    const end = (ev, cancelled) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      dragActive.current = false;
      node.classList.remove("em-token--dragging");
      node.style.translate = "";
      node.style.zIndex = "";
      clearHoverHighlight();
      trashRef.current?.classList.remove("em-trash--armed");
      if (cancelled) return;
      if (!moved) { onTapToken(uid); return; }
      if (overTrash) { onRemove(uid); return; }
      if (hoverUid) { onCombine(uid, hoverUid); return; }
      const nx = (ev.clientX - offsetX - rect.left) / rect.width;
      const ny = (ev.clientY - offsetY - rect.top) / rect.height;
      onMove(uid, Math.min(0.97, Math.max(0.03, nx)), Math.min(0.96, Math.max(0.04, ny)));
    };
    const up = (ev) => end(ev, false);
    const cancel = (ev) => end(ev, true);

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }, [containerRef, onCombine, onMove, onRemove, onTapToken]);

  const onBackgroundClick = (e) => {
    if (!picking || e.target.closest(".em-token, .em-trash")) return;
    const rect = containerRef.current.getBoundingClientRect();
    onTapCanvas(
      Math.min(0.94, Math.max(0.06, (e.clientX - rect.left) / rect.width)),
      Math.min(0.92, Math.max(0.08, (e.clientY - rect.top) / rect.height)),
    );
  };

  return (
    <div className={`em-canvas${picking ? " em-canvas--picking" : ""}`} ref={containerRef} onClick={onBackgroundClick}>
      <WorldView discovered={discovered} eras={eras} />
      {limitReached && <div className="em-canvas__limit-toast">The world is crowded — remove an element to add more.</div>}

      {tokens.map((t) => (
        <ElementToken
          key={t.uid}
          ref={(node) => setTokenNode(t.uid, node)}
          elementId={t.elementId}
          variant="workspace"
          className={`${shakeUids?.has(t.uid) ? "em-token--shake" : ""}${pickedUid === t.uid ? " em-token--picked" : ""}`}
          style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%` }}
          onPointerDown={(e) => onTokenPointerDown(t.uid, e)}
          data-uid={t.uid}
        />
      ))}

      <ReactionFX bursts={bursts} onDone={onBurstDone} quality={particles ? quality : "low"} />

      <div ref={trashRef} className="em-trash" title="Drag here to remove">
        <svg viewBox="0 0 24 24" className="em-trash__icon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
        </svg>
      </div>
    </div>
  );
});

export default WorkspaceCanvas;

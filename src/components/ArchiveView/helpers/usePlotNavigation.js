import { useEffect, useRef, useState } from 'react';
import { L, rightMargin } from '../../../helpers/plot/draw';
import { pointerTime } from '../../../helpers/plot/plotTime';

/**
 * Mouse and keyboard on the archive plot:
 *  - drag sideways, swipe sideways on a trackpad, or Shift + wheel to scroll
 *  - hover shows a time line; a click (without dragging) calls onClickAt({ x, t }); a right-click calls onContextAt({ x, t })
 *  - ← → move a quarter window (Shift: a whole window); Home / End jump to the ends
 * `ws`/`span` = visible window start and length (ms). `setStart(ms)` puts the window at a time and
 * `moveBy(ms)` shifts it (both clamped by the caller; moveBy builds on the latest position, so fast
 * wheel events add up).
 * Returns { hover, dragging, canvasProps, onKeyDown }.
 */
export function usePlotNavigation({ canvasRef, view, ws, span, setStart, moveBy, onClickAt, onContextAt }) {
  const drag = useRef(null);
  const [hover, setHover] = useState(null); // { x, t }
  const [dragging, setDragging] = useState(false);

  const plotW = () => canvasRef.current.clientWidth - L - rightMargin(canvasRef.current.clientWidth);
  const at = (e) => pointerTime(canvasRef.current, e, ws, ws + span);

  const canvasProps = {
    onPointerDown(e) {
      if (!view || e.button !== 0) return; // left button / touch only
      drag.current = { x0: e.clientX, w0: ws, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e) {
      if (!view) return;
      const d = drag.current;
      if (d) {
        const dx = e.clientX - d.x0;
        if (Math.abs(dx) > 3 && !d.moved) { d.moved = true; setDragging(true); }
        if (d.moved) { setHover(null); setStart(d.w0 - (dx / plotW()) * span); return; }
      }
      const h = at(e);
      setHover(h.inside ? h : null);
    },
    onPointerUp(e) {
      const d = drag.current;
      drag.current = null;
      setDragging(false);
      if (!d || d.moved) return;
      const h = at(e);
      if (h.inside) onClickAt(h);
    },
    onPointerLeave() { setHover(null); },
    onContextMenu(e) {
      if (!view || !onContextAt) return;
      const h = at(e);
      if (h.inside) { e.preventDefault(); onContextAt(h); }
    },
    style: { cursor: dragging ? 'grabbing' : view ? 'grab' : 'default', touchAction: 'pan-y' },
  };

  // sideways wheel / trackpad swipe (or Shift + wheel) scrolls; a plain wheel still scrolls the page.
  // Needs a non-passive listener to stop the page scrolling, so it's attached by hand.
  const onWheel = useRef(null);
  onWheel.current = (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!dx || !view) return;
    e.preventDefault();
    moveBy((dx / plotW()) * span);
  };
  useEffect(() => {
    const c = canvasRef.current, h = (e) => onWheel.current(e);
    c.addEventListener('wheel', h, { passive: false });
    return () => c.removeEventListener('wheel', h);
  }, [canvasRef]);

  function onKeyDown(e) {
    if (!view || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName)) return;
    const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (k) { e.preventDefault(); moveBy(k * span * (e.shiftKey ? 1 : 0.25)); }
    if (e.key === 'Home') { e.preventDefault(); setStart(view.start); }
    if (e.key === 'End') { e.preventDefault(); setStart(view.end); }
  }

  return { hover, dragging, canvasProps, onKeyDown };
}
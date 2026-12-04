import { useState } from 'react';

/**
 * The visible window [ws, we] inside the loaded range, and the ways to move it.
 * Every move is clamped so the window never leaves the data.
 */
export function useArchiveWindow(view, initialSpanMin) {
  const [spanMin, setSpanMin] = useState(initialSpanMin);
  const [winStart, setWinStart] = useState(0);

  const span = view ? Math.min(spanMin * 60e3, view.end - view.start) : spanMin * 60e3;
  const clamp = (t) => (view ? Math.min(Math.max(t, view.start), view.end - span) : t);
  const ws = clamp(winStart), we = ws + span;

  const setStart = (t) => setWinStart(clamp(t));                     // put the window at a time
  const moveBy = (dt) => setWinStart((w) => clamp(clamp(w) + dt));    // shift it (fast wheel events add up)
  const seek = (center) => setStart(center - span / 2);               // centre it on a time

  /** Change the window length, keeping the same moment centred. */
  function setSpan(m) {
    const center = ws + span / 2;
    setSpanMin(m);
    setWinStart(center - (m * 60e3) / 2);
  }

  /**
   * After a load: go to the link's window start ({ start }), centre on a time ({ center }),
   * put an eruption a quarter of the way in ({ eruption }), or start at the beginning.
   */
  function placeAfterLoad(v, focus) {
    if (focus?.start != null) setWinStart(focus.start);
    else if (focus?.center != null) setWinStart(focus.center - span / 2);
    else if (focus?.eruption != null) setWinStart(focus.eruption - span / 4);
    else setWinStart(v.start);
  }

  return { spanMin, setSpan, span, ws, we, setStart, moveBy, seek, placeAfterLoad };
}
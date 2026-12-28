import { useState } from 'react';
import { FEED_KEYS, DEFAULT_FEED } from './config';

/**
 * Which feeds are ticked and which one is highlighted.
 * `initialIds` = feed ids from a link (or null for the default); `initialHighlight` must be one of them.
 */
export function useFeedSelection(initialIds, initialHighlight) {
  const [shown, setShown] = useState(() =>
    Object.fromEntries(FEED_KEYS.map((k) => [k, initialIds ? initialIds.includes(k) : k === DEFAULT_FEED])));
  const [highlight, setHighlight] = useState(() => (initialIds?.includes(initialHighlight) ? initialHighlight : null));

  /** Tick or untick a feed; hiding the highlighted one clears the highlight. */
  function toggleFeed(id) {
    setShown((s) => ({ ...s, [id]: !s[id] }));
    if (highlight === id) setHighlight(null);
  }

  /** Tick a feed and highlight it (eruption search). */
  function showAndHighlight(id) {
    setShown((s) => ({ ...s, [id]: true }));
    setHighlight(id);
  }

  /** Tick a feed (no highlight), e.g. a station's default when switching to it. */
  const showFeed = (id) => setShown((s) => ({ ...s, [id]: true }));

  /** Tick exactly `ids` (others off) and highlight `hl` if it's one of them: e.g. the live tab's sources. */
  function setSelection(ids, hl) {
    setShown(Object.fromEntries(FEED_KEYS.map((k) => [k, ids.includes(k)])));
    setHighlight(hl && ids.includes(hl) ? hl : null);
  }

  const shownIds = FEED_KEYS.filter((k) => shown[k]).join(','); // for the URL (includes min checkboxes, e.g. hill.min)

  return { shown, highlight, setHighlight, toggleFeed, showAndHighlight, showFeed, setSelection, shownIds };
}
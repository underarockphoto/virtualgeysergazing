import { useState } from 'react';
import { FEEDS, DEFAULT_FEED } from './config';

/**
 * Which feeds are ticked and which one is highlighted.
 * `initialIds` = feed ids from a link (or null for the default); `initialHighlight` must be one of them.
 */
export function useFeedSelection(initialIds, initialHighlight) {
  const [shown, setShown] = useState(() =>
    Object.fromEntries(FEEDS.map((f) => [f.id, initialIds ? initialIds.includes(f.id) : f.id === DEFAULT_FEED])));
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

  const shownIds = FEEDS.filter((f) => shown[f.id]).map((f) => f.id).join(','); // for the URL

  return { shown, highlight, setHighlight, toggleFeed, showAndHighlight, shownIds };
}
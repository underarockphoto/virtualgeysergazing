import { beamF, gridForBand } from './seismo/beam';
import { FEEDS, SOUND_SPEED, feedBand } from './config';

/** What makes one feed's beam: its bearing, band and sound speed. Feeds that share all three share a result. */
const beamKey = (feed, band) => `${feed.bearing}|${band.join('-')}|${feed.speed ?? SOUND_SPEED}`;

/**
 * Aim the array at each shown feed, in that feed's own band (see FEEDS in config). Returns [{ feed, pts: [{ t, F, mPa }] }].
 * Pass a `cache` (a Map, made fresh for each new dataset) to keep results per beam,
 * so ticking a feed on and off doesn't recompute it.
 */
export function aimFeeds(view, shown, cache = null) {
  if (!view) return [];
  return FEEDS.filter((f) => shown[f.id] && f.bearing != null).map((feed) => {
    const band = feedBand(feed, shown);
    const key = beamKey(feed, band);
    if (cache?.has(key)) return { feed, pts: cache.get(key) };
    const grid = gridForBand(view, band);
    const pts = beamF(grid, feed.bearing, { speed: feed.speed ?? SOUND_SPEED }).filter((p) => p.t >= view.start && p.t <= view.end);
    cache?.set(key, pts);
    return { feed, pts };
  });
}

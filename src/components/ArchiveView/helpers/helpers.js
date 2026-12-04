// ArchiveView/helpers/helpers.js
// Archive-only constants and the settings read from the link the page was opened with.
import { FEEDS, MAX_RANGE_H } from '../../../helpers/config';
import { toMs } from '../../../helpers/time';
import { readParams, pickList } from '../../../helpers/urlState';

export const SPANS = [1, 2, 5, 10, 15, 30, 60, 120]; // window choices, minutes
export const AIMED = FEEDS.filter((f) => f.bearing != null).map((f) => f.id); // feeds that have a beam

// default range: the two whole hours before the last hour
export const HOUR = 3600e3;
export const DEFAULT_END = Math.floor(Date.now() / HOUR) * HOUR - HOUR;
export const DEFAULT_START = DEFAULT_END - 2 * HOUR;

// from the link: archive.start / .end (park time, the loaded range), .at (window start), .win, .feeds, .hl, .az, .ex
export const fromUrl = readParams('archive');
export const urlFeeds = pickList(fromUrl.feeds, AIMED);
export const urlAt = toMs(fromUrl.at);
export const urlRange = (() => {
  const s = toMs(fromUrl.start), e = toMs(fromUrl.end);
  const ok = Number.isFinite(s) && Number.isFinite(e) && e > s && e - s <= MAX_RANGE_H * HOUR && e <= Date.now();
  return ok ? { startMs: s, endMs: e } : null;
})();
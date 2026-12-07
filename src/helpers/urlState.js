import { useEffect } from 'react';

// The URL as it was when the page loaded. Read once; never re-read.
const INITIAL = new URLSearchParams(window.location.search);

// Short links: the address bar holds only `tool` (left out for the live view), `theme` (left out for dark)
// and the open tab's own settings, without a prefix and only where they differ from that tab's defaults,
// e.g. ?tool=archive&start=2026-12-03T14:00&end=1600&mk=143012,1447~Grand&feeds=grand
// Older links with prefixed keys (archive.start=…) still open.
const TAB_OF = { live: 'live', archive: 'archive', spec: 'spectro', doublet: 'doublet' };
const GLOBAL = new Set(['tool', 'theme']);
const INITIAL_TOOL = INITIAL.get('tool') ?? 'live';

// Each tab's last settings, kept for this browser tab's session (sessionStorage survives a reload but not
// closing the tab), so switching tabs or reloading doesn't lose the settings of the tabs not in the link.
const SESSION_KEY = 'ygh.tabSettings';
const saved = (() => {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)) ?? {}; } catch { return {}; }
})();
function save(prefix, values) {
  saved[prefix] = values;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved)); } catch { /* private window: just not kept */ }
}

/**
 * Settings for one tab, e.g. readParams('live') → { feeds, hl, win, rf }: from the link the page was opened
 * with when it's this tab's link, otherwise as the tab was last left in this session.
 */
export function readParams(prefix) {
  const out = {};
  if (TAB_OF[prefix] === INITIAL_TOOL) {
    for (const [k, v] of INITIAL) if (!GLOBAL.has(k) && !k.includes('.')) out[k] = v;
  } else {
    Object.assign(out, saved[prefix]);
  }
  for (const [k, v] of INITIAL) if (k.startsWith(prefix + '.')) out[k.slice(prefix.length + 1)] = v;
  return out;
}

/** A single top-level value from the load-time URL (e.g. 'tool'). */
export const readParam = (key) => INITIAL.get(key);

function replaceUrl(p) {
  // keep commas, colons and tildes readable (times like 2026-12-03T14:00 and lists like grand,castle)
  const qs = p.toString().replace(/%2C/gi, ',').replace(/%3A/gi, ':').replace(/%7E/gi, '~');
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? '?' + qs : ''}${window.location.hash}`);
}

/**
 * Write settings to the address bar.
 *  - prefix '' (the app): sets only the global keys given (tool, theme); null/'' removes one.
 *  - a tab prefix: replaces every tab setting with `values`, leaving out null/'' and anything equal to
 *    its entry in `defaults`, so a link carries only what was changed.
 */
export function writeParams(prefix, values, defaults = {}) {
  const p = new URLSearchParams(window.location.search);
  if (!prefix) {
    for (const [k, v] of Object.entries(values)) { p.delete(k); if (v != null && v !== '') p.set(k, String(v)); }
  } else {
    for (const k of [...p.keys()]) if (!GLOBAL.has(k)) p.delete(k);
    const kept = {};
    for (const [k, v] of Object.entries(values)) {
      if (v == null || v === '' || (k in defaults && String(defaults[k]) === String(v))) continue;
      p.set(k, String(v));
      kept[k] = String(v);
    }
    save(prefix, kept);
  }
  replaceUrl(p);
}

/** Remove every tab setting (for tabs that keep none in the link). */
export function clearTabParams() {
  const p = new URLSearchParams(window.location.search);
  for (const k of [...p.keys()]) if (!GLOBAL.has(k)) p.delete(k);
  replaceUrl(p);
}

/** Number from the URL if it's one of the allowed values, else the fallback. */
export const pick = (raw, allowed, fallback) => (allowed.includes(Number(raw)) ? Number(raw) : fallback);

/** Feed ids from a comma list in the URL, keeping only known ones. */
export const pickList = (raw, allowed) => (raw ? raw.split(',').filter((id) => allowed.includes(id)) : null);

/** Azimuth from the URL (0–359), else the fallback. */
export const pickAz = (raw, fallback) => {
  const a = Number(raw);
  return raw != null && Number.isInteger(a) && a >= 0 && a < 360 ? a : fallback;
};

/**
 * Keep the address bar in step with a tab's settings while that tab is open (`active`).
 * Values equal to `defaults` are left out. The app's own call uses prefix '' (tool, theme).
 * Writes are delayed slightly so dragging a plot doesn't flood the browser with history updates.
 */
export function useUrlSync(prefix, values, { active = true, defaults = {}, delayMs = 250 } = {}) {
  const key = JSON.stringify(values);
  useEffect(() => {
    if (!active) return undefined;
    const id = setTimeout(() => writeParams(prefix, values, defaults), delayMs);
    return () => clearTimeout(id);
  }, [prefix, key, active, delayMs]); // eslint-disable-line react-hooks/exhaustive-deps
}

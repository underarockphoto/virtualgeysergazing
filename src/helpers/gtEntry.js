// GeyserTimes entries from YGH Tools.
// GeyserTimes has no way for another site to submit an entry, so this opens its entry form with the
// entry in the address (after #, which never leaves the browser), and a bookmark button (the
// "bookmarklet" below) fills the form from it. You check the entry and press Submit yourself.
import { clock, shortTime, toMs } from './time';

export const GT_FORM = 'https://geysertimes.org/enterform.php';

// names exactly as GeyserTimes' geyser picker lists them
export const GT_GEYSERS = [
  'Old Faithful', 'Beehive', "Beehive's Indicator", "Beehive's South Bubbler", 'Lion', 'Giantess', 'Doublet Pool Thumps',
  'Plume', 'Aurum', 'Little Squirt', 'Plate', 'Slot', 'Castle', 'Grand', 'Turban', 'Vent', 'Rocket', 'Oblong',
  'Giant', 'Mastiff', 'Grotto', 'Daisy', 'Riverside', 'Artemisia', 'Sawmill', 'Spasmodic',
];
export const GT_OBSERVER = 'YGH Infrasound and Seismic via YGH Monitor';

const LAST_KEY = 'ygh.gtGeyser';
export function lastGeyser(fallback = 'Grand') {
  try { const g = localStorage.getItem(LAST_KEY); return GT_GEYSERS.includes(g) ? g : fallback; } catch { return fallback; }
}
function rememberGeyser(g) { try { localStorage.setItem(LAST_KEY, g); } catch { /* private window */ } }

/** 487 s → "8m07s" */
export function gtDuration(ms) {
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}h${String(m).padStart(2, '0')}m` : `${m}m`}${String(sec).padStart(2, '0')}s`;
}

/**
 * The entry for a start time `t` (ms): date and HHMM in park time, Electronic, the start to the second
 * and a link back to this view in the comment, duration when known.
 */
export function buildEntry({ geyser, t, durMs, url }) {
  return {
    g: geyser,
    d: clock(t, 'yyyy-MM-dd'),
    t: clock(t, 'HHmm'),
    ti: 'e',
    dur: Number.isFinite(durMs) && durMs > 0 ? gtDuration(durMs) : '',
    obs: GT_OBSERVER,
    c: `Start ${clock(t, 'HH:mm:ss')}. ${url}`,
  };
}

/**
 * A short link back to this archive view for an entry's comment: the current settings, with only this
 * entry's start (and end) as points, and the window starting a minute before the start.
 */
export function entryLink(t, endT) {
  const u = new URL(window.location.href);
  u.hash = '';
  u.searchParams.set('mk', [t, endT].filter(Number.isFinite).map(shortTime).join(','));
  // window a minute before the start, unless that's before the loaded range (then it opens at the range start)
  const rangeStart = toMs(u.searchParams.get('start'));
  if (t - 60e3 > rangeStart) u.searchParams.set('at', shortTime(t - 60e3)); else u.searchParams.delete('at');
  return u.toString().replace(/%2C/gi, ',').replace(/%3A/gi, ':').replace(/%7E/gi, '~');
}

/** Open the GeyserTimes form in a new tab carrying the entry; the bookmark fills it in. */
export function openEntry(entry) {
  rememberGeyser(entry.g);
  window.open(`${GT_FORM}#ygh=${encodeURIComponent(JSON.stringify(entry))}`, '_blank', 'noopener');
}

// Runs on the GeyserTimes form page (from the bookmark). Kept plain so it works as a javascript: URL.
const FILL = function () {
  var m = location.hash.match(/ygh=([^&]+)/), d;
  try { d = JSON.parse(decodeURIComponent(m[1])); } catch (e) {
    alert('No YGH entry here. In YGH Tools, right-click a point and choose the geyser and press Enter… first.'); return;
  }
  var $ = window.jQuery, missed = [];
  function fire(el) { ['input', 'change'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); }); }
  function setInput(id, v) { var el = document.getElementById(id); if (!el) { missed.push(id); return; } el.value = v; fire(el); }
  function setSelect(sel, text, custom, what) {
    if (!sel) { missed.push(what); return; }
    var o = [].filter.call(sel.options, function (x) { return x.text.trim() === text || x.value === text; })[0];
    if (!o && custom) { o = new Option(text, text); sel.add(o); }
    if (!o) { missed.push(what + ' "' + text + '"'); return; }
    sel.value = o.value;
    if ($) $(sel).val(o.value).trigger('chosen:updated').trigger('change'); else fire(sel);
  }
  var chosen = document.getElementById('geyserID_chosen');
  var geyser = document.getElementById('geyserID') || (chosen && chosen.previousElementSibling && chosen.previousElementSibling.tagName === 'SELECT' ? chosen.previousElementSibling : null);
  setSelect(geyser, d.g, false, 'geyser');
  setInput('date', d.d);
  try { if ($ && $('#date').data('DateTimePicker')) $('#date').data('DateTimePicker').date(d.d); } catch (e) { /* the text is set anyway */ }
  setSelect(document.getElementById('time'), d.t, true, 'time');
  var r = document.querySelector('input[name=timeinfo][value="' + d.ti + '"]'); if (r) r.click(); else missed.push('Electronic');
  setInput('duration', d.dur || '');
  setInput('observer', d.obs || '');
  setInput('comment', d.c || '');
  history.replaceState(null, '', location.pathname + location.search);
  alert('Filled from YGH Tools' + (missed.length ? ' (please fill in: ' + missed.join(', ') + ')' : '') + '.\nCheck the entry, then press Submit.');
};

/** The bookmark's address: drag it to the bookmarks bar once. */
export const BOOKMARKLET = `javascript:(${FILL.toString().replace(/\s+/g, ' ')})();`;

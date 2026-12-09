// Is the station's data up to date? (the station on the Live tab; YGH to start with) One shared status for the whole app: the header dots and the browser-tab icon.
//  - The live tab reports every download it makes (reportStatus).
//  - When the live tab isn't downloading (another tab is open), a small check runs every minute instead:
//    the last 2 minutes of one infrasound sensor (see useStatusProbe).
// Levels, from how far behind real time the newest data was when it arrived ("lag"):
//    ok     (green)  lag up to 30 s: EarthScope usually runs 10–25 s behind
//    slow   (yellow) lag 30–60 s: buffering / arriving late
//    down   (red)    lag over 60 s, the last check failed, or no successful check for 3 minutes
//    unknown (grey)  not checked yet, or paused while a spectrogram downloads
import { useEffect, useState } from 'react';
import * as sp from 'seisplotjs';
import { isLiveHeld } from './downloadGate';

export const OK_LAG_SEC = 30, SLOW_LAG_SEC = 60, STALE_SEC = 180, PROBE_SEC = 60;

let state = { sta: 'YGH', dataEnd: null, checkedAt: null, error: '' };
const listeners = new Set();

/** Report a check: `dataEnd` = time of the newest sample (ms), or an error message. */
export function reportStatus({ sta = state.sta, dataEnd = null, error = '' }) {
  state = error ? { ...state, sta, checkedAt: Date.now(), error } : { sta, dataEnd, checkedAt: Date.now(), error: '' };
  listeners.forEach((fn) => fn(state));
}

/** Level and wording from a report, at time `now`. */
export function statusOf(s, now = Date.now()) {
  const N = s.sta ?? 'YGH';
  if (!s.checkedAt) return { level: 'unknown', text: `Checking ${N}…` };
  if (s.error) return { level: 'down', text: `${N}: ${s.error}` };
  if (!s.dataEnd) return { level: 'down', text: `${N}: no data` };
  const lag = Math.round((s.checkedAt - s.dataEnd) / 1000);
  const age = Math.round((now - s.dataEnd) / 1000);
  if (now - s.checkedAt > STALE_SEC * 1000) return { level: 'down', text: `${N}: no update for ${Math.round((now - s.checkedAt) / 60e3)} min` };
  if (lag > SLOW_LAG_SEC) return { level: 'down', text: `${N}: ${fmt(lag)} behind`, age, lag };
  if (lag > OK_LAG_SEC) return { level: 'slow', text: `${N}: arriving slowly (${fmt(lag)} behind)`, age, lag };
  return { level: 'ok', text: `${N}: up to date (${fmt(lag)} behind)`, age, lag };
}
const fmt = (sec) => (sec < 120 ? `${sec} s` : sec < 7200 ? `${Math.round(sec / 60)} min` : `${Math.round(sec / 3600)} h`);

/** The current status, updated on each report and every 5 s. */
export function useYghStatus() {
  const [s, setS] = useState(state);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    listeners.add(setS);
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => { listeners.delete(setS); clearInterval(id); };
  }, []);
  if (isLiveHeld() && s.checkedAt) return { ...statusOf(s, now), sta: s.sta ?? 'YGH', paused: true };
  return { ...statusOf(s, now), sta: s.sta ?? 'YGH' };
}

/** While `enabled` (the live tab isn't downloading), check the newest YGH data every minute. */
export function useStatusProbe(enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false, timer = null;
    async function check() {
      if (cancelled) return;
      if (!isLiveHeld()) {
        try {
          const end = sp.luxon.DateTime.utc();
          const seis = await new sp.fdsndataselect.DataSelectQuery()
            .networkCode('WY').stationCode(state.sta).locationCode('01').channelCode('HDF')
            .startTime(end.minus({ minutes: 2 })).endTime(end).nodata(404).querySeismograms();
          if (!cancelled) {
            const last = Math.max(...seis.map((x) => x.endTime.toMillis()));
            reportStatus(Number.isFinite(last) ? { dataEnd: last } : { error: 'no data in the last 2 minutes' }); // same station as before
          }
        } catch (e) {
          if (!cancelled) reportStatus({ error: e.message || String(e) });
        }
      }
      if (!cancelled) timer = setTimeout(check, PROBE_SEC * 1000);
    }
    // the live tab reported recently? wait a minute before the first check
    const since = state.checkedAt ? Date.now() - state.checkedAt : Infinity;
    timer = setTimeout(check, since < PROBE_SEC * 1000 ? PROBE_SEC * 1000 - since : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [enabled]);
}

// ---- the browser-tab icon: the app icon with a coloured dot in the corner ----
const DOT = { ok: '#2fbf5b', slow: '#f2b824', down: '#e5484d', unknown: '#8a8f98' };
export const dotColor = (level) => DOT[level] ?? DOT.unknown;
let baseIcon = null;
export function setTabIcon(level) {
  const link = document.querySelector('link[rel="icon"]');
  if (!link) return;
  const draw = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (baseIcon?.complete && baseIcon.naturalWidth) g.drawImage(baseIcon, 0, 0, 64, 64);
    g.beginPath(); g.arc(48, 48, 15, 0, 2 * Math.PI);
    g.fillStyle = '#000'; g.fill();
    g.beginPath(); g.arc(48, 48, 11.5, 0, 2 * Math.PI);
    g.fillStyle = dotColor(level); g.fill();
    link.type = 'image/png';
    link.href = c.toDataURL('image/png');
  };
  if (!baseIcon) {
    baseIcon = new Image();
    baseIcon.onload = draw;
    baseIcon.src = `${import.meta.env.BASE_URL}favicon.png`;
  }
  draw();
}

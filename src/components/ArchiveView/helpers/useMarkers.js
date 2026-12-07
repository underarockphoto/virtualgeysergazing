import { useState } from 'react';
import { fromShort, shortTime } from '../../../helpers/time';

let nextId = 1;
const byTime = (a, b) => a.t - b.t;

/**
 * "134430~Start,1351,…" ↔ [{ id, t, label }]: times of day in the loaded range (read against its start,
 * `baseMs`; older links' full stamps still work). Labels are URL-encoded, so commas in them are safe.
 */
export function decodeMarkers(text, baseMs) {
  if (!text) return [];
  return text.split(',').map((part) => {
    const i = part.indexOf('~');
    const t = fromShort(i < 0 ? part : part.slice(0, i), baseMs);
    let label = '';
    try { label = i < 0 ? '' : decodeURIComponent(part.slice(i + 1)); } catch { /* keep it blank */ }
    return Number.isFinite(t) ? { id: nextId++, t, label } : null;
  }).filter(Boolean).sort(byTime);
}
export const encodeMarkers = (markers) =>
  markers.map((m) => `${shortTime(m.t)}${m.label ? `~${encodeURIComponent(m.label)}` : ''}`).join(',');

/**
 * Points on the archive plot. Any two can be picked to show the time between them.
 * Points start from the link (`initial` text) and are written back through `urlValue`.
 */
export function useMarkers(initial, baseMs) {
  const [markers, setMarkers] = useState(() => decodeMarkers(initial, baseMs));
  const [picked, setPicked] = useState([]); // ids, at most two

  const add = (t) => setMarkers((ms) => [...ms, { id: nextId++, t, label: '' }].sort(byTime));
  const rename = (id, label) => setMarkers((ms) => ms.map((m) => (m.id === id ? { ...m, label } : m)));
  const remove = (id) => {
    setMarkers((ms) => ms.filter((m) => m.id !== id));
    setPicked((p) => p.filter((x) => x !== id));
  };

  /** Click a point to pick it, again to drop it; picking a third drops the oldest. */
  const togglePick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));
  const clearPicks = () => setPicked([]);

  const pair = picked.map((id) => markers.find((m) => m.id === id)).filter(Boolean);
  const measure = pair.length === 2 ? { a: Math.min(pair[0].t, pair[1].t), b: Math.max(pair[0].t, pair[1].t) } : null;

  return { markers, add, rename, remove, picked, togglePick, clearPicks, measure, urlValue: encodeMarkers(markers) };
}

/** 212,000 ms → "3m 32s"; 4,000,000 → "1h 06m 40s". */
export function formatDuration(ms) {
  const s = Math.round(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (v) => String(v).padStart(2, '0');
  return `${ms < 0 ? '−' : ''}${h ? `${h}h ${pad(m)}m ${pad(sec)}s` : `${m}m ${pad(sec)}s`}`;
}
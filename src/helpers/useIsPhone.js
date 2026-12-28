import { useEffect, useState } from 'react';

// Which layout the app uses:
//  - phone: screens up to PHONE_MAX_PX wide
//  - tablet: touch screens (a finger, not a mouse: "coarse pointer") up to TABLET_MAX_PX wide, e.g. any iPad
//    either way round. Tablets use the touch layout (bottom tabs, plots first, keys under the plots) at full width.
//  - desktop: everything else, or a tablet whose user picked "Desktop layout" (kept in this browser).
// The touch layout is the same for phones and tablets; `useIsPhone()` is true for both.
export const PHONE_MAX_PX = 700;
export const TABLET_MAX_PX = 1400;
const PHONE_Q = `(max-width: ${PHONE_MAX_PX}px)`;
const TABLET_Q = `(pointer: coarse) and (max-width: ${TABLET_MAX_PX}px)`;
const PREF_KEY = 'ygh.layout'; // 'desktop' = a tablet that wants the desktop layout

const listeners = new Set();
function readPref() { try { return localStorage.getItem(PREF_KEY); } catch { return null; } }
/** A tablet's choice: 'desktop' or null (the touch layout). */
export function setLayoutPref(v) {
  try { if (v) localStorage.setItem(PREF_KEY, v); else localStorage.removeItem(PREF_KEY); } catch { /* private window */ }
  listeners.forEach((f) => f());
}

function current() {
  if (typeof window === 'undefined') return { layout: 'desktop', tabletCapable: false };
  const phone = window.matchMedia(PHONE_Q).matches;
  const tabletCapable = !phone && window.matchMedia(TABLET_Q).matches;
  const layout = phone ? 'phone' : tabletCapable && readPref() !== 'desktop' ? 'tablet' : 'desktop';
  return { layout, tabletCapable };
}

/** { layout: 'phone' | 'tablet' | 'desktop', tabletCapable } — follows rotation, resizing and the layout choice. */
export function useLayout() {
  const [s, setS] = useState(current);
  useEffect(() => {
    const on = () => setS(current());
    const qs = [window.matchMedia(PHONE_Q), window.matchMedia(TABLET_Q)];
    qs.forEach((q) => q.addEventListener('change', on));
    listeners.add(on);
    return () => { qs.forEach((q) => q.removeEventListener('change', on)); listeners.delete(on); };
  }, []);
  return s;
}

/** True when the touch layout is in use (a phone, or a tablet that hasn't picked the desktop layout). */
export function useIsPhone() {
  return useLayout().layout !== 'desktop';
}

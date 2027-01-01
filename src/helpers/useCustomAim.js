import { useState } from 'react';
import { CUSTOM_DEFAULT } from './config';

const wrap = (az) => ((Math.round(az) % 360) + 360) % 360;
const bandText = (b) => `${b[0]}-${b[1]}`;

/** A band from a link ("1-6"): two numbers, 0.5–45 Hz, low below high; else null. */
function parseBand(text) {
  const m = typeof text === 'string' && text.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lo = Number(m[1]), hi = Number(m[2]);
  return lo >= 0.5 && hi <= 45 && lo < hi ? [lo, hi] : null;
}
const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

export const AIM_URL_DEFAULTS = { ca: CUSTOM_DEFAULT.az, cb: bandText(CUSTOM_DEFAULT.band) };

/**
 * Where the custom target is aimed: { az, band } (see CUSTOM_DEFAULT in config), from a link's `ca`, `cb`
 * when present. `urlValues` is what to write back to the address bar; `urlDefaults` are left out of it.
 */
export function useCustomAim(fromUrl) {
  const [aim, setAim] = useState(() => ({
    az: num(fromUrl.ca) != null ? wrap(num(fromUrl.ca)) : CUSTOM_DEFAULT.az,
    band: parseBand(fromUrl.cb) ?? CUSTOM_DEFAULT.band,
  }));
  const setAz = (az) => Number.isFinite(az) && setAim((a) => ({ ...a, az: wrap(az) }));
  const setBand = (band) => setAim((a) => ({ ...a, band }));
  const urlValues = { ca: aim.az, cb: bandText(aim.band) };
  return { aim, setAim, setAz, setBand, urlValues, urlDefaults: AIM_URL_DEFAULTS };
}

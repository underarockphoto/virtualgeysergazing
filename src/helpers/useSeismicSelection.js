import { useState } from 'react';
import { SEIS_TRACES, DEFAULT_SEIS, DEFAULT_AZ, DEFAULT_EX_IDX, EX, SEIS_MODES } from './config';
import { pick, pickAz, pickList } from './urlState';

const IDS = SEIS_TRACES.map((t) => t.id);
// what a link leaves out (the settings a fresh page starts with)
export const SEIS_URL_DEFAULTS = { seis: IDS.filter((id) => DEFAULT_SEIS.includes(id)).join(','), az: DEFAULT_AZ, sm: 'overlay', ex: DEFAULT_EX_IDX, sb: '' };

/**
 * Seismic panel settings: ticked traces, the free bearing, overlay/stacked, exaggeration and,
 * at a site that offers it (YBB), the general traces' band (`bandId`, '' = the site's default).
 * Starts from a link's settings (`fromUrl.seis`, `.az`, `.sm`, `.ex`, `.sb`) when present.
 * `urlValues` is what to write back to the address bar; `urlDefaults` are left out of it.
 */
export function useSeismicSelection(fromUrl) {
  const [shown, setShown] = useState(() => {
    const ids = pickList(fromUrl.seis, IDS) ?? DEFAULT_SEIS;
    return Object.fromEntries(IDS.map((id) => [id, ids.includes(id)]));
  });
  const [az, setAz] = useState(() => pickAz(fromUrl.az, DEFAULT_AZ));
  const [mode, setMode] = useState(() => (fromUrl.sm in SEIS_MODES ? fromUrl.sm : 'overlay'));
  const [exIdx, setExIdx] = useState(() => pick(fromUrl.ex, EX.map((_, i) => i), DEFAULT_EX_IDX));
  const [bandId, setBandId] = useState(() => (typeof fromUrl.sb === 'string' && /^[a-z]{1,8}$/.test(fromUrl.sb) ? fromUrl.sb : ''));

  const toggle = (id) => setShown((s) => ({ ...s, [id]: !s[id] }));
  /** Tick exactly these traces, e.g. the live tab's. */
  const setShownIds = (ids) => setShown(Object.fromEntries(IDS.map((id) => [id, ids.includes(id)])));
  const count = IDS.filter((id) => shown[id]).length;
  const urlValues = { seis: IDS.filter((id) => shown[id]).join(','), az, sm: mode, ex: exIdx, sb: bandId };

  return { shown, toggle, setShownIds, count, az, setAz, mode, setMode, exIdx, setExIdx, bandId, setBandId, urlValues, urlDefaults: SEIS_URL_DEFAULTS };
}

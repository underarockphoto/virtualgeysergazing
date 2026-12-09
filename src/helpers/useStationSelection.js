import { useState } from 'react';
import { STATION_IDS, stationOf } from './config';

/**
 * Which station's infrasound array is shown, and which seismometer goes with it
 * (YNB can use its own or YNM's or YNR's). From a link: `sta` and `ss`.
 */
export function useStationSelection(fromUrl) {
  const [sta, setStaRaw] = useState(() => (STATION_IDS.includes(fromUrl.sta) ? fromUrl.sta : 'YGH'));
  const [seisSta, setSeisSta] = useState(() => {
    const s = stationOf(STATION_IDS.includes(fromUrl.sta) ? fromUrl.sta : 'YGH');
    return s.seismos.includes(fromUrl.ss) ? fromUrl.ss : s.seismos[0];
  });
  const station = stationOf(sta);
  /** Switch array; the seismometer goes back to that station's own. */
  const setSta = (id) => { setStaRaw(id); setSeisSta(stationOf(id).seismos[0]); };
  return {
    sta, setSta, seisSta, setSeisSta, station,
    urlValues: { sta, ss: seisSta },
    urlDefaults: { sta: 'YGH', ss: station.seismos[0] },
  };
}

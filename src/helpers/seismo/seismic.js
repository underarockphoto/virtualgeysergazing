import * as sp from 'seisplotjs';
import { SEISMOS } from '../config';

export const SEISMO_COUNTS_PER_MS = 3.0172e8; // YGH seismometer: digital counts per (m/s)
/** Counts per (m/s) for a station at a time (ms): an older calibration if the data predate it. */
const countsOf = (sta, ms) => {
  const s = SEISMOS[sta];
  const old = s?.countsUntil?.find((c) => ms < c.until);
  return old ? old.counts : s?.counts ?? SEISMO_COUNTS_PER_MS;
};

const CHANNELS = ['HHZ', 'HHN', 'HHE'];

/** Fetch a seismometer's three channels (vertical, north, east). Returns one Seismogram per channel. */
export async function fetchSeismic(start, end, sta = 'YGH') {
  const query = new sp.fdsndataselect.DataSelectQuery()
    .networkCode('WY')
    .stationCode(sta)
    .locationCode('01')
    .channelCode(CHANNELS.join(','))
    .startTime(start)
    .endTime(end)
    .nodata(404);
  const list = await query.querySeismograms();
  return list.filter((s) => CHANNELS.includes(s.channelCode));
}

/** Filter one channel to lowHz–highHz (zero-phase, segment by segment) and convert counts → nm/s. */
export function filterToNmS(seis, lowHz = 3, highHz = 5) {
  const segs = seis.segments.map((seg) => {
    const counts = countsOf(seis.stationCode, seg.startTime.toMillis());
    const y = Float32Array.from(seg.y);
    let mean = 0;
    for (const v of y) mean += v;
    mean /= y.length;
    for (let i = 0; i < y.length; i++) y[i] = ((y[i] - mean) / counts) * 1e9;
    sp.filter.createButterworth(4, sp.filter.BAND_PASS, lowHz, highHz, seis.samplePeriod).filterInPlace(y);
    y.reverse();
    sp.filter.createButterworth(4, sp.filter.BAND_PASS, lowHz, highHz, seis.samplePeriod).filterInPlace(y);
    y.reverse();
    return seg.cloneWithNewData(y);
  });
  return new sp.seismogram.Seismogram(segs);
}

/**
 * Put each filtered channel on a regular sample grid covering [startMs, endMs].
 * Returns { t0 (ms), fs, chans: { HHZ, HHN, HHE: Float64Array } } with NaN where data is missing.
 */
export function toChannelGrid(filtered, startMs, endMs) {
  const fs = filtered[0].sampleRate;
  const n = Math.round(((endMs - startMs) / 1000) * fs) + 1;
  const chans = {};
  for (const seis of filtered) {
    const y = new Float64Array(n).fill(NaN);
    for (const seg of seis.segments) {
      const i0 = Math.round(((seg.startTime.toMillis() - startMs) / 1000) * fs);
      for (let k = 0; k < seg.y.length; k++) if (i0 + k >= 0 && i0 + k < n) y[i0 + k] = seg.y[k];
    }
    chans[seis.channelCode] = y;
  }
  return { t0: startMs, fs, chans };
}

/**
 * Combine north and east into one horizontal trace pointing along azimuthDeg
 * (degrees clockwise from north): value = N·cos(az) + E·sin(az).
 * 0° gives the north channel, 90° the east channel; 355° and 175° give the same trace flipped.
 */
export function rotateHorizontal(north, east, azimuthDeg) {
  const r = (azimuthDeg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const out = new Float64Array(north.length);
  for (let i = 0; i < out.length; i++) out[i] = north[i] * c + east[i] * s; // NaN in either stays NaN
  return out;
}

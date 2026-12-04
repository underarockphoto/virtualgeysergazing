import { toChannelGrid, rotateHorizontal } from './seismo/seismic';
import { SEIS_RANGE, EX } from './config';

/**
 * Combine north and east into one horizontal trace along `azimuth`, trimmed to [view.start, view.end].
 * Returns { y, fs, half, label } (half = plot half-height in nm/s), or null if seismic data isn't loaded.
 */
export function seismicWave(view, azimuth, exIdx) {
  if (!view?.seisFiltered) return null;
  const grid = toChannelGrid(view.seisFiltered, view.start, view.end);
  if (!grid.chans.HHN || !grid.chans.HHE) return null;
  return {
    y: rotateHorizontal(grid.chans.HHN, grid.chans.HHE, azimuth),
    fs: grid.fs,
    half: SEIS_RANGE / EX[exIdx],
    label: `${String(azimuth).padStart(3, '0')}°`,
  };
}

import { CUSTOM_BANDS, CUSTOM_PRESETS, feedsFor } from '../../helpers/config';
import styles from './FeedTable.module.css';

const bandId = (b) => `${b[0]}-${b[1]}`;

/**
 * Where the custom target points: a bearing (typed, or toward a known feature from `station`),
 * and a band. `aim` = useCustomAim(...).
 */
export default function AimPicker({ aim, station = 'YGH', compact = false }) {
  const { az, band } = aim.aim;
  const presets = [
    ...feedsFor(station).map((f) => ({ name: f.name, az: f.bearing })),
    ...(CUSTOM_PRESETS[station] ?? []),
  ].sort((a, b) => a.az - b.az);
  const preset = presets.find((p) => p.az === az);
  const bands = CUSTOM_BANDS.some((b) => bandId(b) === bandId(band)) ? CUSTOM_BANDS : [band, ...CUSTOM_BANDS];
  return (
    <span className={`${styles.aim} ${compact ? styles.aimCompact : ''}`}>
      <select value={preset ? preset.name : ''} aria-label="Aim toward" className={styles.aimToward}
              onChange={(e) => { const p = presets.find((x) => x.name === e.target.value); if (p) aim.setAz(p.az); }}>
        <option value="">toward…</option>
        {presets.map((p) => <option key={p.name} value={p.name}>{p.az}° {p.name}</option>)}
      </select>
      <label title="Bearing, degrees clockwise from north">
        <input type="number" min={0} max={359} value={az} className={styles.deg} aria-label="Custom bearing, degrees"
               onChange={(e) => e.target.value !== '' && aim.setAz(Number(e.target.value))} />°
      </label>
      <select value={bandId(band)} aria-label="Custom band" title="Band"
              onChange={(e) => aim.setBand(bands.find((b) => bandId(b) === e.target.value))}>
        {bands.map((b) => <option key={bandId(b)} value={bandId(b)}>{b[0]}–{b[1]} Hz</option>)}
      </select>
    </span>
  );
}

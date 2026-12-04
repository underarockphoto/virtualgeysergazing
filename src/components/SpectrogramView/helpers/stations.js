// Seismometers in or beside the geyser basins (all WY network, location 01, 100 Hz HHZ/HHN/HHE),
// and the geysers offered as orientation presets for the horizontal view.

export const STATIONS = [
  { id: 'YGH', name: 'Geyser Hill',         area: 'Upper Geyser Basin', lat: 44.466353, lon: -110.83079 },
  { id: 'YFT', name: 'Old Faithful',        area: 'Upper Geyser Basin', lat: 44.45133,  lon: -110.83583 },
  { id: 'YBB', name: 'Biscuit Basin',       area: 'Upper Geyser Basin', lat: 44.485811, lon: -110.855123 },
  { id: 'YNB', name: 'Norris Geyser Basin', area: 'Norris',             lat: 44.72741,  lon: -110.71121 },
  { id: 'YNM', name: 'Norris Museum',       area: 'Norris',             lat: 44.7265,   lon: -110.7037 },
];

// Geyser positions (Wikipedia / RCN Montana State). Add more here and they become presets
// for every station within PRESET_MAX_KM.
export const GEYSERS = [
  { name: 'Old Faithful', lat: 44.4605,  lon: -110.8281 },
  { name: 'Grand',        lat: 44.46665, lon: -110.8369 },
  { name: 'Giant',        lat: 44.47077, lon: -110.84077 },
  { name: 'Artemisia',    lat: 44.47831, lon: -110.8486 },
  { name: 'Steamboat',    lat: 44.7231,  lon: -110.7036 },
];

// Bearings measured from the YGH infrasound array (sound arrival), for geysers without stored positions.
const MEASURED = {
  YGH: [
    { name: 'Beehive', bearing: 170, note: 'measured' },
    { name: 'Lion', bearing: 184, note: 'measured' },
    { name: 'Castle', bearing: 238, note: 'measured' },
  ],
};

const PRESET_MAX_KM = 3;

/** Bearing (° clockwise from north, 0–359) and distance (km) from station `s` to point `p`. */
export function bearingTo(s, p) {
  const dN = (p.lat - s.lat) * 111320;
  const dE = (p.lon - s.lon) * 111320 * Math.cos((s.lat * Math.PI) / 180);
  const bearing = Math.round(((Math.atan2(dE, dN) * 180) / Math.PI + 360) % 360);
  return { bearing, km: Math.hypot(dN, dE) / 1000 };
}

/** Orientation presets for one station: N–S, E–W, then nearby geysers by distance. */
export function presetsFor(stationId) {
  const s = STATIONS.find((x) => x.id === stationId);
  const out = [
    { id: 'ns', label: 'N–S (north channel)', bearing: 0 },
    { id: 'ew', label: 'E–W (east channel)', bearing: 90 },
  ];
  if (!s) return out;
  const near = GEYSERS.map((g) => ({ ...g, ...bearingTo(s, g) }))
    .filter((g) => g.km <= PRESET_MAX_KM)
    .sort((a, b) => a.km - b.km)
    .map((g) => ({ id: g.name, label: `toward ${g.name} (${g.km.toFixed(1)} km)`, bearing: g.bearing }));
  const measured = (MEASURED[s.id] ?? [])
    .filter((m) => !near.some((n) => n.id === m.name))
    .map((m) => ({ id: m.name, label: `toward ${m.name} (${m.note})`, bearing: m.bearing }));
  return [...out, ...near, ...measured];
}

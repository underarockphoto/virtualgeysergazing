// Settings shared by the live view and the archive.

import { CHANGELOG } from './changelog';

export const APP_VERSION = `V ${CHANGELOG[0].version}`;   // add a new entry at the top of helpers/changelog.js
export const TIME_ZONE = 'America/Denver'; // park time; every clock in the app is shown in this zone

// Infrasound targets: one beam per bearing from YGH, with a light- and dark-theme colour.
// avgDurMin = typical eruption length, used by the archive's eruption search.
// band = this feed's own frequency band [low, high] Hz (default INFRA_BAND); speed = its own sound speed (default SOUND_SPEED).
// minHz = offer a "<minHz> Hz min" checkbox that raises the band's low end (for windy days); see feedBand().
//   Old Faithful and Beehive use 8–24 Hz: most of their sound is above 12 Hz, below ~4.5 Hz a steady sound from the WSW
//   swamps them, and 8–24 Hz tells the two apart about 3× better than 3–12 Hz (Nov 2026: 19 OF, 6 Beehive eruptions).
//   Old Faithful uses 18–35 Hz: Doublet Pool's thumping is heard from the same bearing (155–165°), at 5–18 Hz,
//   so it can't be aimed away from; above 18 Hz it adds nothing, and OF is as strong there (Dec 3–4 2026).
//   Geyser Hill (Giantess to Lion, 155–185°) is the whole band the sensors record (1–45 Hz), i.e. no band filter.
export const INFRA_BAND = [3, 12];   // default infrasound band (Hz); also the band the noise bar measures
export const SOUND_SPEED = 335;      // m/s; arrivals from Old Faithful and Beehive measured 329–341
export const GT_DEFAULT_COUNT = 10;
// gt.split: a geyser with kinds of eruption. Intervals after each kind are averaged separately, and the
// last eruption's kind decides which set the card uses. Its tag reads "Post-<kind>".
//   classify: how GeyserTimes entries become kinds (see CLASSIFIERS in GeyserTimesStats/helpers/intervals.js):
//     'longShort' → long/short, 'majorMinor' → major/minor, 'series' → initial/followup/minor
//   labels: nicer words for kinds on the tag; unreported: the tag when the last eruption has no kind
//   noWindowAfter: kinds with no prediction (null = not reported); noWindowNote: added to those tags
//   seriesGapMin / betweenText: this long after the last eruption the series is over, say betweenText
//   passOver: kinds left out when measuring the other kinds' intervals (Lion's minors sit inside a series)
export const FEEDS = [
  { id: 'giant',    name: 'Giant / Mastiff / Oblong', bearing: 300, band:[5,24],avgDurMin: 65, light: '#2a78d6', dark: '#3987e5', gt:{name:'Giant', count:5, window:true} },
  { id: 'grand',    name: 'Grand',           bearing: 274, band:[8,20],avgDurMin: 13, light: '#eda100', dark: '#c98500', gt:{name:'Grand', count:15,  window:true} },
  { id: 'castle',   name: 'Castle',          bearing: 238, band:[8,24],avgDurMin: 45, light: '#e87ba4', dark: '#d55181', gt:{name:'Castle', count:15, window:true, split:{ classify:'majorMinor', noWindowAfter:['minor', null], noWindowNote:' · unpredictable', unreported:'Not reported major/minor' }}  },
  { id: 'of',       name: 'Old Faithful',    bearing: 160, band: [18, 35], avgDurMin: 5,  light: '#008300', dark: '#008300', gt:{name:'Old Faithful', count:40, maxIntervalMin:140, window:true, split:{ classify:'longShort', unreported:'Not reported long/short' }}  },
  { id: 'hill',     name: 'Geyser Hill',     bearing: 170, band: [1, 45], minHz: 5, light: '#eb6834', dark: '#d95926' },
  { id: 'beehive',  name: 'Beehive',         bearing: 170, band: [10, 30], avgDurMin: 6,  light: '#1baf7a', dark: '#199e70', gt:{name:'Beehive', count:20,  window:true}  },
  { id: 'lion',     name: 'Lion',            bearing: 184, band: [10, 20], avgDurMin: 3,  light: '#6250d6', dark: '#9085e9', gt:{name:'Lion', count:5, maxIntervalMin:120, window:true,
    split:{ classify:'series', labels:{ followup:'follow-up' }, noWindowAfter:['minor'], passOver:['minor'], seriesGapMin:120, betweenText:'In between series' }}  },
    { id: 'oblong',  name: 'Oblong',         bearing: 294, band: [10, 30], avgDurMin: 6,  light: '#1baf7a', dark: '#199e70', gt:{name:'Oblong', count:20,  window:true}  },

  // YBB, Biscuit Basin (north end of the Upper Geyser Basin). Three sensors about 27 m apart.
  //   Black Diamond Pool: a steady 6–10 Hz source at 96–108° all of Dec 8 2026, and the Jun 13 2026 explosion came from 96–102°.
  //   Upper Basin: Giant and Grand openings arrive at 146° (OF 142°, Artemisia 148°); above ~6.75 Hz this array aliases.
  //   Jewel Geyser (220°, 120 m): from its position only; not picked out in the Dec 8 data.
  { id: 'bdp',      station: 'YBB', name: 'Black Diamond Pool', bearing: 100, band: [3, 10], light: '#2a78d6', dark: '#3987e5' },
  { id: 'ugb',      station: 'YBB', name: 'Upper Basin (Giant, Grand, OF)', bearing: 146, band: [1, 6], light: '#eda100', dark: '#c98500' },
  { id: 'jewel',    station: 'YBB', name: 'Jewel Geyser',     bearing: 220, band: [3, 10], light: '#e87ba4', dark: '#d55181' },
  // YNB, Norris (west of Porcelain Basin). Three sensors about 27 m apart, so 1–6 Hz (it aliases above ~6 Hz).
  //   Bearings from feature positions (Montana State Univ. thermal inventory): Ledge 88°, Africa 81°,
  //   Steamboat 123°, Cistern 130°, Echinus 130°. Dec 8 2026 was quiet apart from a few sounds from ~235°.
  { id: 'porcelain', station: 'YNB', name: 'Porcelain Basin (Ledge)', bearing: 85, band: [1, 6], light: '#2a78d6', dark: '#3987e5' },
  { id: 'backbasin', station: 'YNB', name: 'Back Basin (Steamboat, Echinus)', bearing: 126, band: [1, 6], light: '#eb6834', dark: '#d95926' },
];
export const DEFAULT_FEED = 'giant'; // shown when nothing else is chosen

// ---- the custom target: aimed wherever you like, at whichever station is shown ----
// az = bearing (° clockwise from north), band = [low, high] Hz. 1–6 Hz by default, which every array can beam
// without aliasing (YBB and YNB alias above ~6 Hz), and which carries furthest.
export const CUSTOM_ID = 'custom';
export const CUSTOM_DEFAULT = { az: 0, band: [1, 6] };
export const CUSTOM_BANDS = [[1, 6], [3, 12], [5, 24], [8, 24], [1, 45]];
const CUSTOM_LOOK = { id: CUSTOM_ID, name: 'Custom bearing', light: '#5f5f5f', dark: '#cfcfcf' };
/** The custom target as a feed, aimed per `aim` ({ az, band }). */
export const customFeed = (aim) => ({ ...CUSTOM_LOOK, custom: true, bearing: aim.az, band: aim.band });
// Bearings offered for the custom target besides the station's own targets (from map positions, or measured: m).
export const CUSTOM_PRESETS = {
  YGH: [{ name: 'Artemisia (1.9 km)', az: 313 }, { name: 'Biscuit Basin (2.9 km)', az: 318 }],
  YBB: [{ name: 'Riverside (1.9 km)', az: 136 }, { name: 'Old Faithful (3.6 km, m)', az: 142 },
        { name: 'Artemisia (1.0 km)', az: 148 }, { name: 'Daisy (1.9 km)', az: 152 }],
};
export const aimText = (aim) => `${aim.az}° · ${aim.band[0]}–${aim.band[1]} Hz`;

// ---- stations: each has an infrasound array and one or more seismometers to pick from ----
// sensors: position and sensitivity (digital counts per pascal), from the EarthScope station service.
export const STATIONS = [
  { id: 'YGH', name: 'YGH · Geyser Hill', defaultFeed: 'giant', seismos: ['YGH'],
    sensors: { '01': { lat: 44.4664, lon: -110.83074, sens: 11000 }, '02': { lat: 44.46622, lon: -110.83088, sens: 11000 },
               '03': { lat: 44.46653, lon: -110.83084, sens: 12000 }, '04': { lat: 44.46631, lon: -110.83044, sens: 12120 } } },
  { id: 'YBB', name: 'YBB · Biscuit Basin', defaultFeed: 'bdp', seismos: ['YBB'],
    sensors: { '01': { lat: 44.48579, lon: -110.85508, sens: 12080 }, '02': { lat: 44.48603, lon: -110.85505, sens: 12080 },
               '03': { lat: 44.48593, lon: -110.85541, sens: 12000 } } },
  { id: 'YNB', name: 'YNB · Norris', defaultFeed: 'porcelain', seismos: ['YNB', 'YNM', 'YNR'],
    sensors: { '01': { lat: 44.727525, lon: -110.711382, sens: 18.7687 }, '02': { lat: 44.727466, lon: -110.711046, sens: 18.7687 },
               '03': { lat: 44.727303, lon: -110.711105, sens: 18.7687 } } },
];
export const STATION_IDS = STATIONS.map((s) => s.id);
export const stationOf = (id) => STATIONS.find((s) => s.id === id) ?? STATIONS[0];
// Seismometers (location 01, HHZ/HHN/HHE): digital counts per (m/s), from the EarthScope station service.
// `countsUntil`: older calibrations, [{ until: ms, counts }] oldest first; data before `until` uses that value.
// `bands`: a site where the general traces (the ones without `only`) offer a choice of band, each with its
// own range multiplier (`scale`); `defaultBand` is the one a fresh page starts with.
export const SEISMOS = {
  YGH: { name: 'YGH · Geyser Hill', counts: 3.0172e8 },
  // YBB sits in a steady 3–10 Hz tremor (~30× YGH there) but is quiet below 3 Hz, so it offers bands
  YBB: { name: 'YBB · Biscuit Basin', counts: 3.0172e8, defaultBand: 'low', bands: [
    { id: 'low',   band: [0.5, 3],  scale: 1,  label: '0.5–3 Hz (below the tremor)' },
    { id: 'std',   band: [0.5, 10], scale: 10, label: '0.5–10 Hz' },
    { id: 'broad', band: [0.5, 25], scale: 12, label: '0.5–25 Hz (broad)' },
  ] },
  YNB: { name: 'YNB · Norris (with the infrasound)', counts: 3.0172e8 },
  YNM: { name: 'YNM · Norris Museum', counts: 3.0172e8, countsUntil: [{ until: Date.UTC(2026, 7, 31), counts: 4.756e8 }] }, // recalibrated Aug 31, 2026
  YNR: { name: 'YNR · Norris (southeast)', counts: 4.804e8 },
};
/** For links: only the ticked feeds (and min boxes) and seismic traces that belong to the current station. */
export const linkFeeds = (shown, sta) => FEED_KEYS.filter((k) => shown[k] && (k === CUSTOM_ID || feedsFor(sta).some((f) => k === f.id || k === `${f.id}.min`))).join(',');
export const linkTraces = (shownTraces, seismo) => SEIS_TRACES.filter((t) => shownTraces[t.id] && (!t.only || t.only === seismo)).map((t) => t.id).join(',');
/** The infrasound targets aimed from a station's array; with `aim`, the custom target last. */
export const feedsFor = (sta, aim = null) => {
  const own = FEEDS.filter((f) => f.bearing != null && (f.station ?? 'YGH') === sta);
  return aim ? [...own, customFeed(aim)] : own;
};

// A feed's "<minHz> Hz min" checkbox is kept with the ticked feeds under this key (e.g. 'hill.min', also in links).
export const minKey = (feed) => `${feed.id}.min`;
// Everything that can be ticked in the targets table: the aimed feeds and their min checkboxes.
export const FEED_KEYS = [...FEEDS.filter((f) => f.bearing != null)
  .flatMap((f) => (f.minHz ? [f.id, minKey(f)] : [f.id])), CUSTOM_ID];
/** The band a feed is beamed in, with its min checkbox (`shown[minKey]`) applied. */
export const feedBand = (feed, shown = {}) => {
  const band = feed.band ?? INFRA_BAND;
  return feed.minHz && shown[minKey(feed)] ? [Math.max(band[0], feed.minHz), band[1]] : band;
};
export const colorOf = (feed, dark) => (dark ? feed.dark : feed.light);

// Horizontal directions offered for the seismic trace (degrees clockwise from north).
// On Oct 10, Oblong's 3–5 Hz shaking was strongest along 355°/175° and weakest along the WNW line.
export const SEIS_DIRS = [
  { az: 355, label: '355° best (≈N–S)' },
  { az: 22,  label: '022° across WNW' },
  { az: 292, label: '292° along WNW' },
  { az: 0,   label: '000° north' },
  { az: 90,  label: '090° east' },
];
export const DEFAULT_AZ = 292;       // starting bearing of the "any bearing" trace (along the WNW line)
export const OBLONG_AZ = 355;        // the Oblong trace's fixed bearing
export const ARTEMISIA_AZ = 176;     // the Artemisia trace's fixed bearing on YBB: its 1.65–2.1 Hz shaking runs nearly north–south (84 eruptions, Jul 2025–Oct 2026)

// Seismic traces that can be ticked: which motion (`comp`), filter band (Hz) and the scale at ×1 (`range`, nm/s).
// comp: 'z' vertical, 'n' north, 'e' east, 'h' horizontal along `az` (or the free bearing), '3d' all three combined, 'hum' a hum's level (below).
// `mirrored`: a size (always ≥ 0), drawn as ± so it reads like the waveforms.
// `line`: a level (always ≥ 0), drawn as one line up from the bottom of its lane (0 to its range), with a dashed
// guide at `guide` nm/s.
// comp 'hum': horizontal along `az`, then a steady hum's level above the loaded range's quiet floor (see humLevel in seismicTraces.js; settings in `hum`).
const BROAD = [0.5, 10];             // the most sensitive band for picking things up
export const SEIS_TRACES = [
  { id: 'oblong',  name: 'Oblong',              detail: 'horizontal 355°, 3–5 Hz', comp: 'h', az: OBLONG_AZ, band: [3, 5], range: 170, only: 'YGH',
    short: 'Oblong', light: '#c53434', dark: '#ff4545' },
  { id: 'artemisia', name: 'Artemisia',        detail: 'horizontal 176°, 1.65–2.1 Hz, level above background', comp: 'hum', az: ARTEMISIA_AZ, band: [1.65, 2.1],
    hum: { blockSec: 10, medSec: 190, bgPct: 20 }, range: 16, only: 'YBB', line: true,
    guide: 8, // Dec 26–30 2026: only the five eruptions (two logged, three found) passed 8 nm/s
    short: 'Artemisia', light: '#b5487a', dark: '#e6729f' },
  // Whether the hum is Artemisia's, in σ: the 1.65–2.1 Hz north–south hum against the pitches either side
  // (1.2–1.6, 2.15–2.6 Hz), east–west shaking and vertical shaking in the same band, averaged over 24 min (an
  // eruption's length) and against the surrounding ±3 h. Noise that lifts every pitch and direction cancels out.
  // Tuned on Dec 18–30 2026: the 12 known eruptions scored 4.0–7.2 (middle of the eruption); only one other
  // stretch passed 4.5. Needs 6 h or more loaded for its baseline. Its scale stays fixed (no exaggeration).
  { id: 'artscore', name: 'Artemisia score', detail: 'hum vs. nearby pitches, east–west and vertical; 24-min mean, σ', comp: 'artscore',
    az: ARTEMISIA_AZ, band: BROAD, score: { winSec: 20.48, inband: [1.65, 2.1], lo: [1.2, 1.6], hi: [2.15, 2.6], meanMin: 24, bgHours: 3,
      med: -0.0327, sd: 0.2133 }, range: 9, lo: -3, fixed: true, only: 'YBB', line: true, guide: 4.5,
    short: 'Art. score', light: '#0f7c8c', dark: '#35b5c6' },
  { id: 'doublet', name: 'Doublet',             detail: 'vertical, 0.5–10 Hz',     comp: 'z', band: BROAD, range: 600, only: 'YGH',
    short: 'Doublet', light: '#4a8a3a', dark: '#8fb87a' },
  { id: 'z',       name: 'Vertical',            detail: '0.5–10 Hz', comp: 'z',  band: BROAD, range: 600, short: 'Z',   light: '#6250d6', dark: '#9085e9' },
  { id: 'ns',      name: 'North–south',         detail: '0.5–10 Hz', comp: 'n',  band: BROAD, range: 600, short: 'N–S', light: '#2a78d6', dark: '#3987e5' },
  { id: 'ew',      name: 'East–west',           detail: '0.5–10 Hz', comp: 'e',  band: BROAD, range: 600, short: 'E–W', light: '#c98500', dark: '#eda100' },
  { id: 'bearing', name: 'Horizontal, bearing', detail: '0.5–10 Hz', comp: 'h',  band: BROAD, range: 600, short: null,  light: '#199e70', dark: '#1baf7a' },
  { id: '3d',      name: '3-axis combined',     detail: '0.5–10 Hz', comp: '3d', band: BROAD, range: 600, short: '3-axis',
    light: '#555555', dark: '#d0d0d0', mirrored: true },
];
export const DEFAULT_SEIS = ['oblong'];
// traces with `only` are tuned to one seismometer (Oblong and Doublet: YGH's directions and bands; Artemisia: YBB's)
/** A site's chosen band for its general traces ({ id, band, scale, label }), or null where there's no choice. */
export const seisBandOf = (seismo, bandId) => {
  const bands = SEISMOS[seismo]?.bands;
  if (!bands) return null;
  return bands.find((b) => b.id === bandId) ?? bands.find((b) => b.id === SEISMOS[seismo].defaultBand) ?? bands[0];
};
const hz = ([lo, hi]) => `${lo}–${hi} Hz`;
/** The traces for a seismometer: its own tuned ones plus the general ones, in the site's chosen band. */
export const seisTracesFor = (seismo, bandId) => {
  const b = seisBandOf(seismo, bandId);
  return SEIS_TRACES.filter((t) => !t.only || t.only === seismo).map((t) => (!b || t.only ? t
    : { ...t, band: b.band, range: t.range * b.scale, detail: t.detail.replace(hz(BROAD), hz(b.band)) }));
};
export const SEIS_MODES = { overlay: 'Overlay', stacked: 'Stacked', spectro: 'Spectrogram' }; // spectrogram: the archive only
export const LANE_H = 110;           // seismic lane height when stacked (px)

// Data processing
export const WARMUP_SEC = 30;        // extra infrasound fetched before the window so the filter settles
export const SEIS_WARMUP_SEC = 120;  // the seismic filters (down to 0.5 Hz) need longer to settle
export const THRESHOLD = 5;          // F at which we call it "sound from this bearing"

// Noise bar under the infrasound plot: incoherent (wind) noise per sensor, 3–12 Hz, on a log scale.
// 0 % at NOISE_QUIET_MPA, 100 % at NOISE_LOUD_MPA. Set from Sep–Oct 2026 data: nights sit near 2.5 mPa,
// afternoons 4–5 mPa, gusty spells 10–40 mPa.
export const NOISE_QUIET_MPA = 2.5;
export const NOISE_LOUD_MPA = 25;
export const NOISE_AMBER = 33;       // % at which the bar turns amber
export const NOISE_RED = 66;         // % at which it turns red
export const NOISE_BAR_H = 6;        // bar height (px)

// Plot
export const DIM = 0.5;              // opacity of the raw infrasound lines
export const AVG_SEC = 15;           // infrasound running-average width (s)
export const ENV_SEC = 10;           // seismic running-RMS width (s)
export const EX = [0.5, 1, 2, 4, 8]; // seismic exaggeration steps
export const DEFAULT_EX_IDX = 1;     // ×1
export const TOP_H = 360;            // infrasound panel height (px)
export const BOTTOM_H = 200;         // seismic panel height (px)
export const SEIS_BAR_H = 34;        // minimum height of the strip holding the seismic controls (px)

// Oblong & Giant tab: Oblong's intervals with Giant's eruptions marked, from this park-time date to now
export const HISTORY_FROM = '2026-10-05';
export const GT_REFRESH_WAIT_SEC = 60; // GeyserTimes asks for no more than one request per URL per minute

// Doublet tab: Doublet Pool's thumping since HISTORY_FROM, with Beehive (and what leads into it) and nearby geysers.
// `gt` = the GeyserTimes name (or numeric id) of each feature. Colours: [light theme, dark theme].
export const DOUBLET = {
  gt: 'Doublet Pool Thumps',
  maxIntervalMin: 45,                  // a longer start-to-start gap is a hole in the record: no interval or quiet period
  spansH: [3, 6, 12, 24, 72, 168],     // span menu (hours)
  avgEpisodes: [1, 5, 7, 11, 21],      // running-average lengths (episodes); 1 = off
  quiet: { dot: ['#c0641b', '#e8954f'], avg: ['#7a3b05', '#ffd08a'] },
  thump: { dot: ['#7b3fb0', '#c792ea'], avg: ['#4f1f80', '#e6c6ff'] },
  span: ['#a61e4d', '#f783ac'],
  beehive: { gt: 'Beehive', name: 'Beehive', color: ['#1f6fd1', '#4aa8ff'] },
  // Beehive's lead-up, listed top to bottom under Beehive
  indicators: [
    { gt: "Beehive's Indicator", name: "Beehive's Indicator" },
    { gt: "Beehive's Close to Cone Indicator", name: 'Close-to-Cone Ind.' },
    { gt: "Beehive's West Bubbler", name: 'West Bubbler' },
    { gt: "Beehive's South Bubbler", name: 'South Bubbler' },
  ],
  neighbours: [
    { gt: 'Plate', name: 'Plate', color: ['#138a7a', '#7fdbca'] },
    { gt: 'Slot', name: 'Slot', color: ['#b07d00', '#f2c14e'] },
    { gt: 'Aurum', name: 'Aurum', color: ['#c2185b', '#ff8fa3'] },
    { gt: 'Lion', name: 'Lion', color: ['#6250d6', '#9085e9'] },
    { gt: 'Little Squirt', name: 'Little Squirt', color: ['#4c8a1e', '#a3d977'] },
  ],
};

// Archive
// Suggested marker labels (any text can be typed instead).
export const MARKER_LABELS = ['Start', 'Peak', 'Drop', 'Cutout', 'End', 'Pause', 'Restart', 'Burst', 'Thump'];
export const JUMP_PAD_MIN = 30;      // clicking the live plot loads this many minutes either side in the archive
export const MAX_RANGE_H = 6;        // longest range one load may cover (memory grows with length)
export const PRE_ERUPTION_MIN = 30;  // eruption search: start this long before the eruption
export const DEFAULT_DUR_MIN = 330;  // eruption search: duration used when a feature has no avgDurMin
// Eruption search entries besides a station's infrasound targets, found on its seismometer instead.
// preMin / postMin: the range loaded around the time (Artemisia: ±3 h, so the score has its 6-h baseline);
// seis: the seismic traces ticked. avgDurMin from GeyserTimes Dec 18–31 2026 (21–34 min).
export const FIND_EXTRAS = {
  YBB: [{ id: 'artemisia', name: 'Artemisia (seismic)', avgDurMin: 26, preMin: 180, postMin: 180, seis: ['artemisia', 'artscore'] }],
};

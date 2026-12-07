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
  
];
export const DEFAULT_FEED = 'giant'; // shown when nothing else is chosen

// A feed's "<minHz> Hz min" checkbox is kept with the ticked feeds under this key (e.g. 'hill.min', also in links).
export const minKey = (feed) => `${feed.id}.min`;
// Everything that can be ticked in the targets table: the aimed feeds and their min checkboxes.
export const FEED_KEYS = FEEDS.filter((f) => f.bearing != null)
  .flatMap((f) => (f.minHz ? [f.id, minKey(f)] : [f.id]));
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

// Seismic traces that can be ticked: which motion (`comp`), filter band (Hz) and the scale at ×1 (`range`, nm/s).
// comp: 'z' vertical, 'n' north, 'e' east, 'h' horizontal along `az` (or the free bearing), '3d' all three combined.
// `mirrored`: a size (always ≥ 0), drawn as ± so it reads like the waveforms.
const BROAD = [0.5, 10];             // the most sensitive band for picking things up
export const SEIS_TRACES = [
  { id: 'oblong',  name: 'Oblong',              detail: 'horizontal 355°, 3–5 Hz', comp: 'h', az: OBLONG_AZ, band: [3, 5], range: 170,
    short: 'Oblong', light: '#c53434', dark: '#ff4545' },
  { id: 'doublet', name: 'Doublet',             detail: 'vertical, 0.5–10 Hz',     comp: 'z', band: BROAD, range: 600,
    short: 'Doublet', light: '#4a8a3a', dark: '#8fb87a' },
  { id: 'z',       name: 'Vertical',            detail: '0.5–10 Hz', comp: 'z',  band: BROAD, range: 600, short: 'Z',   light: '#6250d6', dark: '#9085e9' },
  { id: 'ns',      name: 'North–south',         detail: '0.5–10 Hz', comp: 'n',  band: BROAD, range: 600, short: 'N–S', light: '#2a78d6', dark: '#3987e5' },
  { id: 'ew',      name: 'East–west',           detail: '0.5–10 Hz', comp: 'e',  band: BROAD, range: 600, short: 'E–W', light: '#c98500', dark: '#eda100' },
  { id: 'bearing', name: 'Horizontal, bearing', detail: '0.5–10 Hz', comp: 'h',  band: BROAD, range: 600, short: null,  light: '#199e70', dark: '#1baf7a' },
  { id: '3d',      name: '3-axis combined',     detail: '0.5–10 Hz', comp: '3d', band: BROAD, range: 600, short: '3-axis',
    light: '#555555', dark: '#d0d0d0', mirrored: true },
];
export const DEFAULT_SEIS = ['oblong'];
export const SEIS_MODES = { overlay: 'Overlay', stacked: 'Stacked' };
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

// What changed in each version, newest first. The newest entry's version is the one shown in the title bar.
// Versions are YYYY.MM.DD.A: the park-time date of the release, then A, B, C… for releases on the same day.
// Add a new entry at the top for each release (and keep package.json's "version" roughly in step:
// npm needs plain numbers there, e.g. 2026.12.4).
// Entries before December 2026 were written afterwards; their dates are approximate.
export const CHANGELOG = [
  {
    version: '2026.12.31.A',
    changes: [
      'Infrasound Archive: a Spectrogram layout for the Seismic Viewer, beside Overlay and Stacked. One strip per ticked seismic trace, 0.5–25 Hz on a log scale: colour = how hard the ground shakes at that pitch, × its quiet level over the loaded range (the 20th percentile), white above the scale’s top (1–10× to start; the slider sets it). Each strip is the trace’s own motion (vertical, north–south, east–west, horizontal along its bearing, or all three), over every pitch; the trace’s band is marked in its colour on the left edge. Worked out over the loaded range after loading (a progress note shows meanwhile). In the link as sm=spectro and ssx.',
      'Infrasound targets: a Custom bearing row at every station. Type a bearing or pick “toward…” (the station’s own targets, and from YBB Riverside, Old Faithful, Giant/Grand, Artemisia and Daisy; from YGH Artemisia and Biscuit Basin), and choose a band: 1–6 Hz by default, which YBB and YNB can beam without aliasing, up to 1–45 Hz. In the link as ca and cb.',
      'Find An Eruption lists only the current station’s targets.',
      'New YBB seismic trace, Artemisia score (σ), in its own lane under the Artemisia level line (which is unchanged, for timing durations). It compares the 1.65–2.1 Hz north–south hum with the pitches either side (1.2–1.6 and 2.15–2.6 Hz), with east–west and with vertical shaking in the same band, averaged over 24 minutes and measured against the rest of the loaded range, so noise that lifts every pitch and direction cancels out. Dashed guide at 4.5. On Dec 18–30 2026 the 12 known eruptions scored 4.0–7.2 and only one other stretch passed 4.5. It peaks mid-eruption (it is a 24-min average), so take starts and ends from the level line. Needs several hours loaded; the Artemisia preset loads 6 h.',
      'Find An Eruption on YBB: Artemisia (seismic). Loads 3 h either side of the time you enter (the 6-h limit) and shows the Artemisia level and score, stacked.',
      'The Artemisia seismic trace (YBB) is now a level line up from zero instead of a ± shape: the same filter (horizontal 176°, 1.65–2.1 Hz, 10-s blocks, 190-s running median, above the loaded range’s quiet floor), 0–16 nm/s at ×1, with a dashed guide at 8 nm/s. From Dec 26 to 30, only eruptions went past the guide. It reads best with an hour or more loaded, since the quiet floor comes from the loaded range.',
    ],
  },
  {
    version: '2026.12.30.A',
    changes: [
      'New Artemisia seismic trace, offered with YBB’s seismometer. Artemisia’s eruptions show there as a steady side-to-side hum near 1.8 Hz, along 176° (nearly north–south), from the start of the eruption to its end. The thumps before an eruption don’t show.',
      'The trace is the hum’s level above background in nm/s, not a waveform: 1.65–2.1 Hz power, a 3-minute running median so short bursts and spikes drop out, minus the quietest fifth of the loaded range. Load about an hour or more so it can find the quiet floor.',
      'Checked against 84 in-person starts, Jul 2025–Oct 2026: during eruptions the level sits around 5–6 nm/s above background, against about 0.3 before them; in 79 of the 84 it sits higher than 95% of the 15 minutes before.',
      'YBB’s seismic traces were one solid block: YBB sits in a steady 3–10 Hz tremor, about 30× YGH there, but is quiet below 3 Hz. With YBB’s seismometer, a Band menu above the traces now picks the band for the general traces: 0.5–3 Hz (below the tremor, the default), 0.5–10 Hz (10× the usual range) or 0.5–25 Hz (broad, 12×). In the link as sb=low, std or broad.',
      'YNM (Norris Museum) was recalibrated on Aug 31, 2026. Data from before then now uses the old calibration, so it no longer plots about 1.6× too strong.',
      'Infrasound Archive: changing the station no longer starts a download. The old station’s data comes off the plot and the range stays filled in, so you can change the dates first and then press Load. Taking data off the plot (here, or before a live-plot click loads a new range) now clears the picture too instead of leaving the old one behind.',
    ],
  },
  {
    version: '2026.12.28.A',
    changes: [
      'Infrasound Archive: a Levels / Spectrogram switch on the Infrasound Viewer. Spectrogram shows a strip per plotted target, 1–45 Hz, aimed at its bearing, with its level as a blue line on top. Colour is × that pitch’s quiet level over the loaded range (log scale; a slider sets the top, 3× to 200×, white above it). In the link as vw=spec.',
      'Spectrogram direction weighting (on by default): each pitch counts only as much as it arrives from the target’s direction rather than another (scanned every 3°), so Old Faithful no longer shows on Castle’s strip and two geysers at once keep their own sound.',
      'Spectrum panel beside the strips (under them on phones and tablets): each target’s spectrum at the pointer (10 s around it), or between two picked points (A → B). Shows each target’s peak pitch and 5–24 Hz level.',
      '“Compare with” draws a past fingerprint on the spectrum: the median of many eruptions of Giant, Mastiff, Grand (single and multi burst), Beehive, Lion, Old Faithful or Castle (water and steam phases). “Pin this spectrum” keeps a spectrum on the chart (up to four).',
      'Touch layout on tablets: touch screens up to 1400 px wide (every iPad, either way round) now get the touch layout with the bottom tabs. “Desktop layout” under More switches back; on a tablet in the desktop layout, LAYOUT: TOUCH returns to it.',
      'On touch screens the spectrum reads the middle of the window (a dashed line): swipe the plot to move the data under it.',
      'A note over the plot while a range downloads (what, and for how long), and one over the strips while the spectrograms are worked out (with how far along).',
      'Clicking the live plot: if that time is already loaded in the archive, it just switches tabs and moves there. Otherwise it asks “Have you saved what you need from here?” (with “Don’t ask me again”), clears the plots and downloads the new time.',
      'Clicking the live plot now carries the live tab’s targets, highlight and seismic traces to the archive.',
      'Fixed: the first click on the live plot after opening the app could load the archive’s previous range instead of the clicked time.',
    ],
  },
  {
    version: '2026.12.09.A',
    changes: [
      'Live and Archive are now “Infrasound Live” and “Infrasound Archive”, each with a station picker: YGH (Geyser Hill), YBB (Biscuit Basin) and YNB (Norris). The choice goes in the link.',
      'YBB targets: Black Diamond Pool (100°, 3–10 Hz, the steady source there and the direction of the June 13 2026 explosion), the Upper Basin to the south (Giant, Grand, Old Faithful; 146°, 1–6 Hz) and Jewel Geyser (220°).',
      'YNB targets: Porcelain Basin with Ledge (85°) and the Back Basin with Steamboat and Echinus (126°), both 1–6 Hz.',
      'YNB can use its own seismometer or YNM’s (Norris Museum) or YNR’s. The Oblong and Doublet traces are only offered with YGH’s seismometer.',
      'Switching station in the Archive reloads the same time range from the new station. A click on the live plot opens the Archive at the same station.',
      'The status dot follows the station on the Live tab.',
    ],
  },
  {
    version: '2026.12.06.D',
    changes: [
      'Phones: the plot keys list every source and seismic trace, and are where you choose them. Tap one that’s off to plot it, tap a plotted infrasound source to highlight it (again to clear), hold to take it off the plot. Geyser Hill’s “5 Hz min” and the bearing picker sit beside their entries.',
      'Phones: the separate sources and seismic trace lists are gone from the Live and Archive tabs.',
    ],
  },
  {
    version: '2026.12.06.C',
    changes: [
      'Phones: a key under each plot naming its lines, the text tinted to match each line. Tap an infrasound name to highlight that line (tap again to clear); the live tab shows each one’s level.',
      'Phones: the Archive tab’s “Find An Eruption” and “Get Data From” are at the top, above the plots.',
    ],
  },
  {
    version: '2026.12.06.B',
    changes: [
      'YGH status dot in the title bar and on the browser tab: green when the data is up to date, yellow when it’s arriving slowly (30–60 s behind), red when it’s over a minute behind or EarthScope is failing. Other tabs check once a minute.',
      'Phone layout (screens up to 700 px wide): a header with the status, Share and light/dark, and tabs along the bottom (Live, Archive, Spectra, Geysers, More).',
      'Phone Live tab: geysers as thin lines (tap one for its details), window and refresh on one line, the plots, then the infrasound sources and seismic traces as lines with the unticked ones folded under “More”.',
      'Phone Archive tab: the plots come first; tap a point to open its panel (name, levels, remove, GeyserTimes entry) at the bottom of the screen.',
      'Share menu on phones: save the plots as an image (the phone’s share menu), copy them, or copy the link.',
      'On narrow screens the plots use the full width; the line names are in the lists under them.',
    ],
  },
  {
    version: '2026.12.06.A',
    changes: [
      'Old Faithful feed now listens at 18–35 Hz (was 10–30 Hz), above Doublet Pool’s thumping, which comes from the same direction.',
      'The Giantess feed is now “Geyser Hill”: aimed at the middle of Geyser Hill (170°) with no frequency filter (1–45 Hz).',
      'Geyser Hill has a “5 Hz min” checkbox for windy days, which leaves out the sound below 5 Hz (kept in the link).',
    ],
  },
  {
    version: '2026.12.04.B',
    changes: [
      'Click the version number to see what changed in each update.',
    ],
  },
  {
    version: '2026.12.04.A',
    changes: [
      'Shorter archive links: only the start keeps its date. The end, the window position and the points are times of day (e.g. end=1830, mk=180413~Grand,180637).',
      'The window position is left out of the link when the window is at the start of the range.',
      'Older links with full dates still open.',
    ],
  },
  {
    version: '2026.12.03.F',
    changes: [
      'Each tab’s settings are kept while the browser tab is open, so switching tabs or reloading no longer loses them.',
      'A remembered archive range downloads only when the Archive tab is opened, so it doesn’t compete with the live feed.',
      'Points outside the loaded range are no longer kept in the link.',
      'GeyserTimes comment links carry only that entry’s start and end points.',
    ],
  },
  {
    version: '2026.12.03.E',
    changes: [
      'GeyserTimes entries from the archive: right-click a point, choose the geyser and press Enter… to open the GeyserTimes form.',
      'A “Fill GT entry” bookmark fills in the geyser, date, time, Electronic, duration, observer and a comment with the start to the second and a link back.',
      'With two points picked, the time between them goes in as the duration.',
    ],
  },
  {
    version: '2026.12.03.D',
    changes: [
      'COPY link button in the toolbar.',
      'Shorter links: only the open tab’s settings that differ from its defaults, without prefixes.',
    ],
  },
  {
    version: '2026.12.03.C',
    changes: [
      'Geyser cards, Oblong & Giant and Doublet Thumping now count in-eruption (IE) and near-start (NS) times, not just exact ones.',
      'Several reports of the same eruption are combined, using the best time (exact, then electronic, then the rest).',
    ],
  },
  {
    version: '2026.12.03.B',
    changes: [
      'Fixed the EarthScope “503 / too many requests” errors: the live feed waits for each download to finish before starting the next.',
      'After an error the live feed waits longer each time (30 s up to 5 min) and says when it will try again.',
    ],
  },
  {
    version: '2026.12.03.A',
    changes: [
      'YGH Tools is its own app: its own page, icons and install as an app (PWA).',
      'The version number comes from one place.',
    ],
  },
  {
    version: '2026.12.01.A',
    changes: [
      'New Spectrograms tab: the geyser-basin seismometers (YGH, YFT, YBB, YNB, YNM), vertical or horizontal motion at any orientation, 0.5–15 Hz.',
      'Spans from 6 hours to 30 days, colour range ±2, 4 or 8 dB against each station’s typical level.',
      'Spectrograms download only when you press Load, and the live feed pauses while they do.',
    ],
  },
  {
    version: '2026.11.20.A',
    changes: [
      'New Doublet Thumping tab: quiet periods and thumping durations with running averages, Beehive and nearby geysers, and stats for a marked span.',
    ],
  },
  {
    version: '2026.11.10.A',
    changes: [
      'New Oblong & Giant tab.',
      'New Grand Checker tab.',
      'Seismic traces (vertical, horizontal at any bearing, 3-axis) alongside the infrasound.',
    ],
  },
  {
    version: '2026.11.01.A',
    changes: [
      'Live monitor and archive viewer for YGH infrasound, with a beam for each geyser.',
      'Geyser cards with intervals and prediction windows from GeyserTimes.',
      'Points on the archive plot, with the levels there and the time between two points.',
    ],
  },
];

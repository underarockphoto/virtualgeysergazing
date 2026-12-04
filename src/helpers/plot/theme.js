/**
 * Plot colours for the canvas, read from the CSS variables in App.css (--plot-*),
 * so the plots follow the app's light/dark switch. `dark` picks each feed's colour variant.
 */
export function plotTheme(el) {
  const cs = getComputedStyle(el);
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    dark: el.closest('[data-theme]')?.dataset.theme === 'dark',
    ink: v('--plot-ink', '#6b6a67'),   // axis labels, noise line
    text: v('--plot-text', '#0b0b0b'), // line labels
    grid: v('--plot-grid', '#e6e5e1'),
    warn: v('--plot-warn', '#b4570f'), // detection line, clipping marks
    gap: v('--plot-gap', 'rgba(120,118,110,0.16)'), // no-data shading
    noiseOk: v('--plot-noise-ok', '#2e9d4f'),     // noise bar: green / amber / red
    noiseMid: v('--plot-noise-mid', '#e0a019'),
    noiseBad: v('--plot-noise-bad', '#c53434'),
  };
}

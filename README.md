# YGH Tools

Live and archived infrasound and seismic data from the YGH array and nearby stations in
Yellowstone's geyser basins, as a standalone React app (Vite). It installs as an app (PWA).

## Run and build

```
npm install
npm run dev       # local development at http://localhost:5173
npm run build     # production files in dist/
npm run preview   # serve dist/ locally to check the build (and the install prompt)
```

Host the contents of `dist/` on any static web host (S3 + CloudFront, Amplify, Netlify, GitHub Pages…).
No server code is needed: the app talks to EarthScope and GeyserTimes directly from the browser.

## Before the first deploy

- **Logos:** `src/assets/icons/logo-img-lines-white.svg` and `logo-text-white.svg` are blank placeholders.
  Copy your two logo files over them (same names).
- **Path:** `vite.config.js` uses `base: './'`, which works at a domain root or in a subfolder.
- **Install (PWA):** needs HTTPS. Icons are in `public/icons/`, and the app name, colours and icons
  are set in `vite.config.js` (`manifest`). A new deploy updates installed copies automatically.

## Layout

- `index.html`, `src/main.jsx`, `src/index.css`: the page shell.
- `src/App.jsx`, `src/App.css`: the app, its tabs and theme colours.
- `src/components/`: one folder per tab or part (LiveView, ArchiveView, GrandCheck, OblongGiant,
  DoubletView, SpectrogramView, …).
- `src/helpers/config.js`: feeds, bearings, bands, colours and other settings.
- `src/helpers/downloadGate.js`: lets the Spectrograms tab pause live polling while it downloads.

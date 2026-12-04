// Lets a big download (e.g. the Spectrograms tab) pause the live feed's polling while it runs,
// so the app doesn't flood EarthScope with requests at once. Any number of holders can hold it.
const listeners = new Set();
let holds = 0;

const notify = () => listeners.forEach((fn) => fn(holds > 0));

/** Pause live polling until the returned function is called (call it exactly once). */
export function holdLive() {
  holds++; notify();
  let released = false;
  return () => { if (!released) { released = true; holds = Math.max(0, holds - 1); notify(); } };
}

/** True while something is holding the live feed. */
export const isLiveHeld = () => holds > 0;

/** Subscribe to hold changes; returns an unsubscribe function. */
export function onLiveHold(fn) { listeners.add(fn); return () => listeners.delete(fn); }

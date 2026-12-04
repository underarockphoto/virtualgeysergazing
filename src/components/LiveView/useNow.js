import { useEffect, useState } from 'react';

/** The current time (ms), refreshed every `everyMs` so countdowns tick on screen. */
export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

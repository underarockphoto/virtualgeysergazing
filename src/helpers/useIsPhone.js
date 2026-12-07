import { useEffect, useState } from 'react';

// Screens up to this width get the phone layout (bottom tabs, plots first, lists instead of tables).
export const PHONE_MAX_PX = 700;
const QUERY = `(max-width: ${PHONE_MAX_PX}px)`;

/** True on a phone-width screen; follows rotation and window resizing. */
export function useIsPhone() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

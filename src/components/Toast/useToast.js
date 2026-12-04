import { useCallback, useEffect, useRef, useState } from 'react';

/** [message, show]: show(text) displays a toast for `ms`; a new one replaces any still showing. */
export function useToast(ms = 2000) {
  const [message, setMessage] = useState('');
  const timer = useRef(null);
  const show = useCallback((text) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), ms);
  }, [ms]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [message, show];
}

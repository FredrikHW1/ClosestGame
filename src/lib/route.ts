import { useEffect, useState } from 'react';

const isDailyHash = () => location.hash.toLowerCase() === '#daily';

/** open / close the solo Daily 5 (lives at #daily so it can be linked) */
export function openDaily(open: boolean) {
  try {
    history.replaceState(null, '', location.pathname + location.search + (open ? '#daily' : ''));
  } catch {
    /* file:// */
  }
  window.dispatchEvent(new Event('closest:daily'));
}

export function useDailyOpen() {
  const [open, setOpen] = useState(isDailyHash);
  useEffect(() => {
    const sync = () => setOpen(isDailyHash());
    window.addEventListener('hashchange', sync);
    window.addEventListener('closest:daily', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('closest:daily', sync);
    };
  }, []);
  return open;
}

import { useEffect, useRef } from 'react';
import { useServerNow } from '../lib/hooks';
import { sfx } from '../lib/sound';

interface Props {
  endsAt: number;
  totalSeconds: number;
  locked: boolean;
}

export function Countdown({ endsAt, totalSeconds, locked }: Props) {
  const now = useServerNow(100);
  const msLeft = Math.max(0, endsAt - now);
  const secs = Math.ceil(msLeft / 1000);
  const lastSec = useRef(secs);

  useEffect(() => {
    if (secs !== lastSec.current) {
      lastSec.current = secs;
      if (secs === 0) sfx.timeUp();
      else if (secs <= 5 && !locked) sfx.tickUrgent();
      else if (secs <= 10 && !locked) sfx.tick();
    }
  }, [secs, locked]);

  const level = secs <= 5 ? 'hot' : secs <= 10 ? 'warm' : 'cool';
  // long timers share blocks, so the bar never outgrows a phone screen
  const segs = Math.min(totalSeconds, 30);
  const lit = Math.ceil((secs / totalSeconds) * segs);
  return (
    <div className={`countdown ${level}`} role="timer" aria-label={`${secs} seconds left`}>
      <div className={'cd-num pixel' + (secs <= 5 && secs > 0 ? ' shake' : '')} key={secs}>
        {secs}
      </div>
      <div className="cd-bar" aria-hidden>
        {Array.from({ length: segs }, (_, i) => (
          <i key={i} className={i < lit ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}

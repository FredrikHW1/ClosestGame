import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { sfx } from '../lib/sound';
import { Icon } from '../pixel/Icon';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  /** drawn after the number, e.g. "s" or "%" */
  unit?: string;
  disabled: boolean;
  onChange: (value: number) => void;
}

/**
 * An exact number: arrow keys, typing, or the two buttons (hold to run).
 * Steps are collected for a moment before they are sent, because every settings
 * change goes out to all players.
 */
export function Stepper({ label, value, min, max, unit, disabled, onChange }: Props) {
  const [cur, setCur] = useState(value);
  /** what's in the box while typing; null = show the number */
  const [typed, setTyped] = useState<string | null>(null);
  const curRef = useRef(value);
  const sendTimer = useRef(0);
  const holdTimer = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const send = useRef(onChange);
  send.current = onChange;

  // follow the room, unless a newer choice is still on its way out
  useEffect(() => {
    if (sendTimer.current) return;
    curRef.current = value;
    setCur(value);
  }, [value]);

  const flush = () => {
    if (!sendTimer.current) return;
    clearTimeout(sendTimer.current);
    sendTimer.current = 0;
    send.current(curRef.current);
  };
  const stopHold = () => clearTimeout(holdTimer.current);
  const release = () => {
    stopHold();
    flush();
  };
  useEffect(
    () => () => {
      release();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const choose = (v: number) => {
    const next = Math.max(min, Math.min(max, v));
    if (next === curRef.current) return false;
    curRef.current = next;
    setCur(next);
    clearTimeout(sendTimer.current);
    sendTimer.current = window.setTimeout(flush, 200);
    return true;
  };
  const step = (by: number) => {
    setTyped(null);
    const moved = choose(curRef.current + by);
    if (moved) sfx.click();
    return moved;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (by) {
      e.preventDefault();
      step(e.shiftKey ? by * 10 : by);
    } else if (e.key === 'Enter') inputRef.current?.blur();
  };

  const onType = (raw: string) => {
    const text = raw.replace(/\D/g, '').slice(0, 3);
    setTyped(text);
    // half-typed numbers (the 1 in 15) wait until they make sense
    const n = Number(text);
    if (text && n >= min && n <= max) choose(n);
  };
  const onBlur = () => {
    if (typed) choose(Number(typed));
    setTyped(null);
    flush();
  };

  const hold = (by: number) => (e: PointerEvent) => {
    if (e.button !== 0) return;
    // a mouse click moves on to the number, so the arrow keys work right after it
    // (not on touch, where that would open the keyboard)
    if (e.pointerType === 'mouse') inputRef.current?.focus({ preventScroll: true });
    step(by);
    const run = () => {
      if (step(by)) holdTimer.current = window.setTimeout(run, 70);
    };
    stopHold();
    holdTimer.current = window.setTimeout(run, 400);
  };
  const button = (by: number, name: string) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`${label}: ${name}`}
      disabled={disabled || (by < 0 ? cur <= min : cur >= max)}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={hold(by)}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      // screen readers and scripts click without a pointer
      onClick={(e) => e.detail === 0 && step(by)}
    >
      <Icon name={by < 0 ? 'chevLeft' : 'chevRight'} px={2} />
    </button>
  );

  return (
    <div className={'stepper' + (disabled ? ' off' : '')}>
      {!disabled && button(-1, 'less')}
      <label className="stepper-value">
        <input
          ref={inputRef}
          role="spinbutton"
          aria-label={label}
          aria-valuenow={cur}
          aria-valuemin={min}
          aria-valuemax={max}
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          value={typed ?? String(cur)}
          style={{ width: `${Math.max(1, (typed ?? String(cur)).length)}ch` }}
          onChange={(e) => onType(e.target.value)}
          onFocus={(e) => e.target.select()}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
        />
        {unit && <span>{unit}</span>}
      </label>
      {!disabled && button(1, 'more')}
    </div>
  );
}

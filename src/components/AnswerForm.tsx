import { useEffect, useRef, useState } from 'react';
import { formatNumber, parseGuess } from '../lib/format';
import { sfx } from '../lib/sound';

interface Props {
  unit: string;
  year: boolean;
  /** called with a valid number; resolve when it has been handled */
  onSubmit: (value: number) => Promise<void> | void;
  /** what's typed so far: used as the guess if the timer runs out */
  onDraft?: (value: number | null) => void;
}

const SUFFIXES = ['thousand', 'million', 'billion'];

/** number input with phone-friendly helpers: minus, thousand / million / billion */
export function AnswerForm({ unit, year, onSubmit, onDraft }: Props) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = parseGuess(text);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const draftFn = useRef(onDraft);
  draftFn.current = onDraft;
  useEffect(() => {
    const t = setTimeout(() => draftFn.current?.(parsed), 120);
    return () => clearTimeout(t);
  }, [parsed]);

  /* phone number pads have no minus key and no letters, so offer buttons for both */
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();
  const toggleSign = () => {
    const t = text.trim();
    setText(t.startsWith('-') ? t.slice(1) : '-' + t);
    inputRef.current?.focus();
  };
  const current = SUFFIXES.find((w) => new RegExp(`\\s${w}$`, 'i').test(text.trim()));
  const setSuffix = (word: string) => {
    const base = text.trim().replace(/\s*(thousand|million|billion|[kmbt]n?)$/i, '');
    setText(current === word ? base : `${base || '1'} ${word}`);
    inputRef.current?.focus();
  };

  const submit = async () => {
    if (parsed === null || sending) {
      if (parsed === null && text.trim()) {
        sfx.error();
        inputRef.current?.classList.remove('nope');
        void inputRef.current?.offsetWidth;
        inputRef.current?.classList.add('nope');
      }
      return;
    }
    setSending(true);
    try {
      await onSubmit(parsed);
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      className="answer-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="answer-input box">
        <input
          ref={inputRef}
          className="answer-field"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          placeholder={year ? 'e.g. 1850' : 'your guess'}
          aria-label="Your guess"
          value={text}
          maxLength={40}
          onChange={(e) => setText(e.target.value)}
        />
        {unit && <span className="answer-unit">{unit}</span>}
      </div>
      <button className="btn big lockin" disabled={parsed === null || sending}>
        LOCK IN
      </button>
      <div className="num-tools" role="group" aria-label="Number helpers">
        <button type="button" className="tool sign" onPointerDown={keepFocus} onClick={toggleSign} aria-label="Make negative or positive">
          <span className="pixel">-/+</span>
        </button>
        {!year &&
          SUFFIXES.map((w) => (
            <button
              key={w}
              type="button"
              className={'tool' + (current === w ? ' on' : '')}
              onPointerDown={keepFocus}
              onClick={() => setSuffix(w)}
              aria-pressed={current === w}
            >
              {w}
            </button>
          ))}
      </div>
      <div className="parse-hint small">
        {text.trim() === '' ? (
          <span className="muted">Type a number. Use the buttons for minus or millions.</span>
        ) : parsed === null ? (
          <span className="bad">That doesn't look like a number</span>
        ) : (
          <span>
            = <b>{formatNumber(parsed, year)}</b>
            <span className="muted"> · counts even if time runs out</span>
          </span>
        )}
      </div>
    </form>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { RoomState } from '../game/types';
import { Countdown } from '../components/Countdown';
import { NumberLine } from '../components/NumberLine';
import { PlayerList } from '../components/PlayerList';
import { Standings } from '../components/Standings';
import { TopBar } from '../components/TopBar';
import { actions, notify } from '../net';
import { formatNumber, parseGuess, withUnit } from '../lib/format';
import { categoryLabel } from '../lib/hooks';
import { cutCount } from '../game/constants';
import { Hearts } from '../components/Hearts';
import { sfx } from '../lib/sound';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';

function Intro({ room }: { room: RoomState }) {
  const final = room.aliveCount === 2;
  return (
    <div className="intro">
      <div className="intro-round pixel">{final ? 'FINAL DUEL' : `ROUND ${room.round}`}</div>
      <div className="intro-of muted">
        {room.aliveCount} survivors left · {cutCount(room.settings.cut, room.aliveCount)} will lose a heart
      </div>
      {room.question && <div className="cat-chip big">{categoryLabel(room.question.category)}</div>}
      <div className="intro-bar" aria-hidden>
        <i />
      </div>
    </div>
  );
}

function Question({ room }: { room: RoomState }) {
  const q = room.question!;
  const me = room.players.find((p) => p.id === room.you);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const locked = room.yourGuess !== null;
  const parsed = parseGuess(text);
  const waitingOn = room.players.filter((p) => p.connected && !p.answered && p.alive);
  const ghost = !!me && !me.alive;

  useEffect(() => {
    if (!locked) inputRef.current?.focus();
  }, [locked]);

  const submit = async () => {
    if (parsed === null || locked || sending) {
      if (parsed === null && text.trim()) {
        sfx.error();
        inputRef.current?.classList.remove('nope');
        void inputRef.current?.offsetWidth;
        inputRef.current?.classList.add('nope');
      }
      return;
    }
    setSending(true);
    const res = await actions.guess(parsed);
    setSending(false);
    if (res.ok) sfx.lock();
    else notify(res.error, 'error');
  };

  return (
    <div className="question">
      <div className="q-meta">
        <span className="cat-chip">{categoryLabel(q.category)}</span>
      </div>
      <h1 className="q-text">{q.text}</h1>
      <Countdown endsAt={room.phaseEndsAt} totalSeconds={room.settings.seconds} locked={locked} />

      {ghost && !locked && (
        <div className="ghost-banner">
          <Icon name="ghost" px={2} />
          {me?.late ? 'You joined mid-game: guess for fun, you play properly next game.' : "You're out, but ghosts can still guess for fun."}
        </div>
      )}
      {me && me.alive && !locked && (
        <div className="my-hearts">
          <Hearts hearts={me.hearts} max={room.settings.hearts} px={3} />
          {me.hearts === 1 && <span className="last-heart pixel">LAST HEART!</span>}
        </div>
      )}
      {!locked ? (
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
              placeholder={q.year ? 'e.g. 1850' : 'your guess'}
              aria-label="Your guess"
              value={text}
              maxLength={40}
              onChange={(e) => setText(e.target.value)}
            />
            {q.unit && <span className="answer-unit">{q.unit}</span>}
          </div>
          <button className="btn big lockin" disabled={parsed === null || sending}>
            LOCK IN
          </button>
          <div className="parse-hint small">
            {text.trim() === '' ? (
              <span className="muted">Tip: you can type 2.5k, 3 million, 1,200…</span>
            ) : parsed === null ? (
              <span className="bad">That doesn't look like a number</span>
            ) : (
              <span>
                = <b>{formatNumber(parsed, q.year)}</b>
              </span>
            )}
          </div>
        </form>
      ) : (
        <div className="box locked-card pop-in">
          <div className="locked-head">
            <span className="lock-check">
              <Icon name="check" px={4} />
            </span>
            <div>
              <div className="label pixel">{ghost ? 'GHOST GUESS' : 'LOCKED IN'}</div>
              <div className="locked-value pixel">{withUnit(room.yourGuess!, q.unit, q.year)}</div>
            </div>
          </div>
          {waitingOn.length > 0 ? (
            <div className="waiting-on">
              <span className="small muted">Still thinking:</span>
              <span className="waiting-avatars">
                {waitingOn.slice(0, 12).map((p) => (
                  <Avatar key={p.id} spec={p.avatar} size={22} className="bob" title={p.name} />
                ))}
                {waitingOn.length > 12 && <span className="small muted">+{waitingOn.length - 12}</span>}
              </span>
            </div>
          ) : (
            <div className="small muted">Everyone's in! Revealing…</div>
          )}
        </div>
      )}
    </div>
  );
}

export function Game({ room }: { room: RoomState }) {
  return (
    <div className="screen game">
      <TopBar room={room} />
      <div className="game-grid">
        <PlayerList room={room} />
        <main className="stage box" key={room.phase + room.round}>
          {room.phase === 'intro' && <Intro room={room} />}
          {room.phase === 'question' && room.question && <Question room={room} />}
          {room.phase === 'reveal' && room.reveal && room.question && (
            <div className="reveal-wrap">
              <div className="q-small">{room.question.text}</div>
              <NumberLine reveal={room.reveal} players={room.players} you={room.you} startedAt={room.phaseStartedAt} round={room.round} />
            </div>
          )}
          {room.phase === 'standings' && (
            <Standings
              players={room.players}
              you={room.you}
              round={room.round}
              maxHearts={room.settings.hearts}
              cut={room.settings.cut}
              reveal={room.reveal}
            />
          )}
        </main>
      </div>
    </div>
  );
}

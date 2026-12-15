import type { RoomState } from '../game/types';
import { Countdown } from '../components/Countdown';
import { NumberLine } from '../components/NumberLine';
import { PlayerList } from '../components/PlayerList';
import { Standings } from '../components/Standings';
import { TopBar } from '../components/TopBar';
import { actions, notify } from '../net';
import { withUnit } from '../lib/format';
import { AnswerForm } from '../components/AnswerForm';
import { CatChip } from '../components/CatChip';
import { cutCount, INTRO_MS, speedFactor } from '../game/constants';
import { BullseyeMeter, Hearts } from '../components/Hearts';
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
      {room.question && <CatChip id={room.question.category} label={room.question.label} big blurb />}
      <div className="intro-bar" aria-hidden>
        <i style={{ animationDuration: `${INTRO_MS * speedFactor(room.settings.speed) - 100}ms` }} />
      </div>
    </div>
  );
}

function Question({ room }: { room: RoomState }) {
  const q = room.question!;
  const me = room.players.find((p) => p.id === room.you);
  const locked = room.yourGuess !== null;
  const waitingOn = room.players.filter((p) => p.connected && !p.answered && p.alive);
  const ghost = !!me && !me.alive;

  const submit = async (value: number) => {
    if (locked) return;
    const res = await actions.guess(value);
    if (res.ok) sfx.lock();
    else notify(res.error, 'error');
  };

  return (
    <div className="question">
      <div className="q-meta">
        <CatChip id={q.category} label={q.label} />
      </div>
      <h1 className="q-text">{q.text}</h1>
      <Countdown endsAt={room.phaseEndsAt} totalSeconds={room.settings.seconds} locked={locked} />

      {ghost && !locked && (
        <div className="ghost-banner">
          <Icon name="ghost" px={2} />
          {me?.late ? 'You joined mid-game: guess for fun (only you see it), you play properly next game.' : "You're out, but you can still guess for fun. Only you can see it."}
        </div>
      )}
      {me && me.alive && !locked && (
        <div className="my-hearts">
          <Hearts hearts={me.hearts} max={room.settings.hearts} px={3} />
          {me.hearts === 1 && <span className="last-heart pixel">LAST HEART!</span>}
          {room.settings.bonus && (
            <span className={'bonus-hint' + (me.charge > 0 ? ' hot' : '')}>
              <BullseyeMeter charge={me.charge} px={2} />
              {me.charge > 0 ? 'One more bullseye = +1 heart!' : '2 bullseyes = +1 heart'}
            </span>
          )}
        </div>
      )}
      {!locked ? (
        <AnswerForm unit={q.unit} year={q.year} onSubmit={submit} onDraft={(v) => actions.draft(v)} />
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
              <NumberLine reveal={room.reveal} players={room.players} you={room.you} startedAt={room.phaseStartedAt} round={room.round} speed={room.settings.speed} />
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

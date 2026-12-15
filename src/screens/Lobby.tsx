import { useEffect, useRef, useState } from 'react';
import {
  breakSeconds,
  categoryInfo,
  CUT_COUNT_RANGE,
  CUT_PERCENT_RANGE,
  estimateRounds,
  HEART_RANGE,
  MAX_PLAYERS,
  MIN_PLAYERS,
  SECONDS_RANGE,
  SPEEDS,
} from '../game/constants';
import type { RoomState } from '../game/types';
import { AvatarEditor } from '../components/AvatarEditor';
import { Stepper } from '../components/Stepper';
import { TopBar } from '../components/TopBar';
import { actions, notify } from '../net';
import { loadProfile, saveProfile, type Profile } from '../lib/profile';
import { copyRoomLink, roomLink } from '../lib/share';
import { sfx } from '../lib/sound';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';
import { useBeaconStatus } from '../p2p/lobbies';
import { CategoryEditor } from '../components/CategoryEditor';
import type { IconName } from '../pixel/sprites';

function Seg<T extends string>({
  name,
  options,
  value,
  onPick,
  disabled,
}: {
  name: string;
  options: readonly T[];
  value: T | undefined;
  onPick: (v: T) => void;
  disabled: boolean;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button
          key={o}
          role="radio"
          aria-checked={o === value}
          className={o === value ? 'on' : ''}
          disabled={disabled}
          onClick={() => (sfx.click(), onPick(o))}
        >
          {o.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function Lobby({ room }: { room: RoomState }) {
  const isHost = room.hostId === room.you;
  const host = room.players.find((p) => p.isHost);
  const live = room.players.filter((p) => p.connected).length;
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [starting, setStarting] = useState(false);
  const listing = useBeaconStatus();
  const s = room.settings;
  const [editingCats, setEditingCats] = useState(false);
  const catalog = room.catalog ?? [];
  const mine = catalog.filter((c) => c.custom);
  const inPlay = catalog.filter((c) => s.categories.includes(c.id)).reduce((n, c) => n + c.count, 0);
  const link = roomLink(room.code);
  const players = [...room.players].sort((a, b) => Number(b.id === room.you) - Number(a.id === room.you));

  // quick taps: build on the last choice, not on a room update that hasn't arrived yet
  const catsRef = useRef(s.categories);
  useEffect(() => {
    catsRef.current = s.categories;
  }, [s.categories]);
  // switching between "2 players" and "25%" brings back the last number used for each
  const lastCut = useRef({ players: 1, percent: 25 });
  if (s.cut < 0) lastCut.current.percent = -s.cut;
  else lastCut.current.players = s.cut;
  const rounds = estimateRounds(room.players.length, s.hearts, s.cut);
  const cutMode = s.cut < 0 ? 'percent' : 'players';

  const toggleCat = (id: string) => {
    const cur = catsRef.current;
    const next = cur.includes(id) ? cur.filter((c) => c !== id) : [...cur, id];
    if (next.length === 0) return notify('Keep at least one category.', 'error');
    sfx.click();
    catsRef.current = next;
    actions.settings({ categories: next });
  };

  const start = async () => {
    setStarting(true);
    const res = await actions.start();
    setStarting(false);
    if (!res.ok) notify(res.error, 'error');
  };

  return (
    <div className="screen lobby">
      <TopBar room={room} />
      <div className="lobby-grid">
        <div className="lobby-side">
          <section className="box panel invite">
            <h2 className="panel-title pixel">ROOM CODE</h2>
            <div className="code-tiles big">
              {room.code.split('').map((ch, i) => (
                <span key={i} className="pixel" style={{ animationDelay: `${i * 80}ms` }}>
                  {ch}
                </span>
              ))}
            </div>
            {link ? (
              <button className="invite-link" onClick={() => copyRoomLink(room.code)} title="Copy link">
                <span>{link.replace(/^https?:\/\//, '')}</span>
                <Icon name="copy" px={2} />
              </button>
            ) : null}
            <p className="small muted">
              {link
                ? 'Friends open the link, or type the code on the home screen.'
                : 'Friends open CLOSEST on their own device and type this code.'}
            </p>
            {isHost && (
              <p className="server-note small">
                <Icon name="bolt" px={2} /> Your browser is running this game. Keep this tab open until the game is over.
              </p>
            )}
          </section>

          <section className="box panel settings">
            <h2 className="panel-title pixel">
              SETTINGS
              {!isHost && <span className="small muted"> (host only)</span>}
            </h2>
            <div className="set-row">
              <span className="set-label">
                <Icon name="heart" px={2} /> Hearts each
              </span>
              <Stepper label="Hearts each" value={s.hearts} {...HEART_RANGE} disabled={!isHost} onChange={(v) => actions.settings({ hearts: v })} />
            </div>
            <div className="set-row">
              <span className="set-label">
                <Icon name="heartBroken" px={2} /> Lose a heart
              </span>
              <div className="cut-pick">
                <div className="seg" role="radiogroup" aria-label="Count players or percent">
                  {(['players', 'percent'] as const).map((m) => (
                    <button
                      key={m}
                      role="radio"
                      aria-checked={cutMode === m}
                      aria-label={m}
                      title={m === 'players' ? 'A fixed number of players' : 'A share of the players still in'}
                      className={cutMode === m ? 'on' : ''}
                      disabled={!isHost}
                      onClick={() => cutMode !== m && (sfx.click(), actions.settings({ cut: m === 'players' ? lastCut.current.players : -lastCut.current.percent }))}
                    >
                      {m === 'players' ? <Icon name="user" px={2} /> : '%'}
                    </button>
                  ))}
                </div>
                <Stepper
                  key={cutMode}
                  label="Players losing a heart"
                  value={Math.abs(s.cut)}
                  {...(s.cut < 0 ? CUT_PERCENT_RANGE : CUT_COUNT_RANGE)}
                  unit={s.cut < 0 ? '%' : undefined}
                  disabled={!isHost}
                  onChange={(v) => actions.settings({ cut: cutMode === 'percent' ? -v : v })}
                />
              </div>
            </div>
            <div className="set-row">
              <span className="set-label">
                <Icon name="target" px={1} /> Bonus heart
              </span>
              <div className="seg" role="radiogroup" aria-label="Bonus heart">
                {[true, false].map((v) => (
                  <button
                    key={String(v)}
                    role="radio"
                    aria-checked={s.bonus === v}
                    className={s.bonus === v ? 'on' : ''}
                    disabled={!isHost}
                    onClick={() => (sfx.click(), actions.settings({ bonus: v }))}
                  >
                    {v ? 'ON' : 'OFF'}
                  </button>
                ))}
              </div>
            </div>
            <p className="set-help small muted">
              Each round the {s.cut < 0 ? `worst ${-s.cut}% of guesses` : s.cut === 1 ? 'worst guess' : `${s.cut} worst guesses`} lose a heart.
              No answer also costs a heart. Last one standing wins.
              {s.bonus && ' Two bullseyes (within 1% of the answer) earn a bonus heart.'}
              {room.players.length >= 2 && ` About ${rounds} round${rounds === 1 ? '' : 's'} with ${room.players.length} players.`}
            </p>
            <div className="set-row">
              <span className="set-label">
                <Icon name="clock" px={2} className="ic-plain" /> Time to guess
              </span>
              <Stepper label="Seconds to guess" value={s.seconds} {...SECONDS_RANGE} unit="sec" disabled={!isHost} onChange={(v) => actions.settings({ seconds: v })} />
            </div>
            <div className="set-row">
              <span className="set-label">
                <Icon name="bolt" px={2} className="ic-plain" /> Speed
              </span>
              <Seg name="Game speed" options={SPEEDS} value={s.speed} disabled={!isHost} onPick={(v) => actions.settings({ speed: v })} />
            </div>
            <p className="set-help small muted">
              {s.speed && `Speed is the wait between questions: about ${breakSeconds(live, s.speed)} seconds.`}
              {isHost &&
                (matchMedia('(pointer: coarse)').matches
                  ? ' Tap a number to type it, or hold the arrows next to it.'
                  : ' Click any number, then use your arrow keys or type it.')}
            </p>
            <div className="set-row cat-head">
              <span className="set-label">Categories</span>
              <span className="small muted">{inPlay} questions in play</span>
            </div>
            <div className="chips cat-chips">
              {catalog.map((c) => {
                const info = categoryInfo(c.id, c.label);
                const on = s.categories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    className={'chip cat-pick' + (on ? ' on' : '') + (c.custom ? ' mine' : '')}
                    style={{ '--cat': info.color } as {}}
                    disabled={!isHost}
                    aria-pressed={on}
                    title={c.custom ? `${c.count} questions made by the host` : info.blurb}
                    onClick={() => toggleCat(c.id)}
                  >
                    <Icon name={info.icon as IconName} px={2} />
                    {c.label}
                  </button>
                );
              })}
            </div>
            {isHost && (
              <div className="cat-tools">
                <button className="btn ghost small" onClick={() => setEditingCats(true)}>
                  <Icon name="pencil" px={2} /> {mine.length ? 'EDIT MY CATEGORIES' : 'MAKE YOUR OWN'}
                </button>
                {mine.length > 0 && (
                  <button className="btn ghost small" onClick={() => (sfx.click(), (catsRef.current = mine.map((c) => c.id)), actions.settings({ categories: catsRef.current }))}>
                    ONLY MINE
                  </button>
                )}
                <button className="btn ghost small" onClick={() => (sfx.click(), (catsRef.current = catalog.map((c) => c.id)), actions.settings({ categories: catsRef.current }))}>
                  ALL
                </button>
              </div>
            )}
            {editingCats && <CategoryEditor onClose={() => setEditingCats(false)} />}
            <div className="set-row">
              <span className="set-label">
                <Icon name={s.locked ? 'lock' : 'unlock'} px={2} /> {s.locked ? 'Locked: no new players' : 'Open to anyone with the code'}
              </span>
              {isHost && (
                <button className="btn ghost small" onClick={() => (sfx.click(), actions.settings({ locked: !s.locked }))}>
                  {s.locked ? 'UNLOCK' : 'LOCK'}
                </button>
              )}
            </div>
            <div className="set-row">
              <span className="set-label">
                <Icon name="user" px={2} className="ic-plain" /> {s.public ? 'Public room' : 'Private room'}
              </span>
              <div className="seg" role="radiogroup" aria-label="Room visibility">
                {[false, true].map((v) => (
                  <button
                    key={String(v)}
                    role="radio"
                    aria-checked={s.public === v}
                    className={s.public === v ? 'on' : ''}
                    disabled={!isHost}
                    onClick={() => (sfx.click(), actions.settings({ public: v }))}
                  >
                    {v ? 'PUBLIC' : 'PRIVATE'}
                  </button>
                ))}
              </div>
            </div>
            <p className={'set-help small ' + (isHost && s.public && (listing === 'off' || listing === 'error') ? 'warn' : 'muted')}>
              {!s.public
                ? 'Only people with the code or link can join.'
                : !isHost
                  ? 'Listed on the start screen: anyone can find and join this room.'
                  : listing === 'locked'
                    ? 'Hidden from the public list while the room is locked.'
                    : listing === 'listed'
                      ? 'Listed on the start screen: anyone can find and join this room.'
                      : listing === 'off'
                        ? "Public rooms aren't switched on for this website yet (see SCHOOL-WIFI.md). Share the code instead."
                        : listing === 'error'
                          ? "Couldn't reach the public list. Trying again…"
                          : 'Adding your room to the public list…'}
            </p>
          </section>
        </div>

        <section className="box panel lobby-players">
          <div className="lp-head">
            <h2 className="panel-title pixel">
              PLAYERS <span className="count">{room.players.length}</span>
              <span className="muted small">/{MAX_PLAYERS}</span>
            </h2>
            <button className="btn ghost small" onClick={() => setEditing(true)}>
              <Icon name="pencil" px={2} /> EDIT ME
            </button>
          </div>
          <div className="ptiles">
            {players.map((p, i) => (
              <div
                key={p.id}
                className={'ptile' + (p.id === room.you ? ' me' : '') + (!p.connected ? ' gone' : '')}
                style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
              >
                {p.isHost && <Icon name="crown" px={2} className="tile-crown" title="Host" />}
                <Avatar spec={p.avatar} size={52} className="bob" />
                <span className="tile-name">{p.name}</span>
                {p.id === room.you && <span className="you-tag">YOU</span>}
                {!p.connected && <span className="small muted">reconnecting…</span>}
                {isHost && p.id !== room.you && (
                  <button className="kick" onClick={() => actions.kick(p.id)} aria-label={`Remove ${p.name}`} title="Remove player">
                    <Icon name="close" px={1} />
                  </button>
                )}
              </div>
            ))}
            {room.players.length < 4 &&
              Array.from({ length: 4 - room.players.length }, (_, i) => (
                <div key={'empty' + i} className="ptile empty">
                  <span className="pixel">?</span>
                  <span className="small muted">waiting…</span>
                </div>
              ))}
          </div>

          <div className="lobby-cta">
            {isHost ? (
              <>
                <button className="btn big" disabled={live < MIN_PLAYERS || starting} onClick={start}>
                  <Icon name="play" px={3} /> START GAME
                </button>
                <span className="small muted">
                  {live < MIN_PLAYERS ? `Need ${MIN_PLAYERS - live} more player${MIN_PLAYERS - live > 1 ? 's' : ''} to start` : `${s.hearts} heart${s.hearts > 1 ? 's' : ''} each · ${s.seconds}s per question`}
                </span>
              </>
            ) : (
              <div className="waiting">
                <span className="thinking big">
                  <i />
                  <i />
                  <i />
                </span>
                <span>
                  Waiting for <b>{host?.name ?? 'the host'}</b> to start
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      {editing && (
        <div className="modal-back" onClick={() => setEditing(false)}>
          <div className="box panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Edit your player">
            <h2 className="panel-title pixel">EDIT YOUR PLAYER</h2>
            <AvatarEditor
              profile={profile}
              onChange={(p) => {
                setProfile(p);
                saveProfile(p);
              }}
            />
            <div className="modal-actions">
              <button
                className="btn"
                onClick={() => {
                  const p = { ...profile, name: profile.name.trim() || 'Player' };
                  saveProfile(p);
                  actions.updateProfile(p);
                  setEditing(false);
                }}
              >
                SAVE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { PublicPlayer, RevealView } from '../game/types';
import { cutCount } from '../game/constants';
import { sfx } from '../lib/sound';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';
import { BullseyeMeter, Hearts } from './Hearts';

interface Props {
  players: PublicPlayer[];
  you: string;
  round: number;
  maxHearts: number;
  cut: number;
  reveal: RevealView | null;
}

/** Between rounds: who survived, who just got knocked out, and how many hearts everyone has left. */
export function Standings({ players, you, round, maxHearts, cut, reveal }: Props) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShow(true), 350);
    if (players.some((p) => p.eliminatedRound === round)) setTimeout(() => sfx.leave(), 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alive = players.filter((p) => p.alive).sort((a, b) => b.hearts - a.hearts || a.name.localeCompare(b.name));
  const outNow = players.filter((p) => p.eliminatedRound === round);
  const gainedNow = new Set(reveal?.results.filter((r) => r.gainedHeart).map((r) => r.playerId) ?? []);
  const me = players.find((p) => p.id === you);
  const nextCut = cutCount(cut, alive.length);
  const lastHeart = alive.filter((p) => p.hearts === 1).length;

  return (
    <div className="survivors">
      <h2 className="title pixel">
        {alive.length} SURVIVOR{alive.length === 1 ? '' : 'S'}
        <span className="muted small"> after round {round}</span>
      </h2>
      {reveal?.voided && <p className="void-note">Everybody was in danger, so nobody lost a heart this round!</p>}

      {outNow.length > 0 && (
        <div className="knocked">
          <span className="knocked-label pixel">KNOCKED OUT</span>
          {outNow.map((p) => (
            <span key={p.id} className="knocked-p pop-in">
              <Avatar spec={p.avatar} size={30} className="ghosted" />
              <span>{p.name}</span>
              <Icon name="skull" px={2} />
            </span>
          ))}
        </div>
      )}

      {gainedNow.size > 0 && (
        <div className="bonus-banner pop-in">
          <Icon name="heart" px={3} />
          <span className="pixel">BONUS HEART</span>
          <span>
            {alive
              .filter((p) => gainedNow.has(p.id))
              .map((p) => p.name)
              .join(', ')}{' '}
            hit two bullseyes!
          </span>
        </div>
      )}

      <div className={'sv-grid' + (alive.length > 16 ? ' dense' : '')}>
        {alive.map((p, i) => {
          const lost = Math.max(0, p.prevHearts - p.hearts);
          const gained = gainedNow.has(p.id) ? 1 : 0;
          return (
            <div
              key={p.id}
              className={
                'sv-tile' + (p.id === you ? ' me' : '') + (lost ? ' hit' : '') + (gained ? ' gain' : '') + (p.hearts === 1 ? ' danger' : '')
              }
              style={{ animationDelay: `${Math.min(i, 20) * 35}ms` }}
            >
              <Avatar spec={p.avatar} size={alive.length > 16 ? 28 : 38} className="bob" />
              <span className="sv-name">{p.name}</span>
              <Hearts
                hearts={p.hearts}
                max={maxHearts}
                breaking={show ? 0 : lost}
                gained={gained}
                px={alive.length > 16 ? 1 : 2}
              />
              {p.charge > 0 && <BullseyeMeter charge={p.charge} px={1} />}
            </div>
          );
        })}
      </div>

      <p className="sv-foot muted">
        {me && !me.alive
          ? "You're a ghost now. Keep guessing for fun: ghost guesses show up faded on the number line."
          : `Next round: the ${nextCut === 1 ? 'worst guess loses' : `${nextCut} worst guesses lose`} a heart.${
              lastHeart > 0 ? ` ${lastHeart} player${lastHeart === 1 ? ' is' : 's are'} on their last heart!` : ''
            }`}
      </p>
    </div>
  );
}

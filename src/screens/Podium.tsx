import { useEffect } from 'react';
import type { Award, PublicPlayer, RoomState } from '../game/types';
import { TopBar } from '../components/TopBar';
import { actions } from '../net';
import { formatNumber, withUnit } from '../lib/format';
import { sfx } from '../lib/sound';
import { Avatar } from '../pixel/Avatar';
import { Confetti } from '../pixel/Confetti';
import { Icon } from '../pixel/Icon';
import type { IconName } from '../pixel/sprites';
import { Hearts } from '../components/Hearts';

function fate(p: PublicPlayer) {
  return p.alive ? 'Last one standing' : p.late ? 'Joined late' : `Out in round ${p.eliminatedRound}`;
}

const AWARD_META: Record<Award['id'], { title: string; icon: IconName }> = {
  sharpshooter: { title: 'SHARPSHOOTER', icon: 'star' },
  bullseye: { title: 'BULLSEYE', icon: 'target' },
  speedy: { title: 'SPEED DEMON', icon: 'bolt' },
  wildcard: { title: 'WILDEST GUESS', icon: 'dice' },
};

function awardText(a: Award) {
  switch (a.id) {
    case 'sharpshooter':
      return `Closest guess in ${a.value} round${a.value === 1 ? '' : 's'}`;
    case 'bullseye':
      return `${a.value} near-perfect guess${a.value === 1 ? '' : 'es'}`;
    case 'speedy':
      return `Locked in after ${a.value}s on average`;
    case 'wildcard':
      return `Guessed ${withUnit(a.guess!, a.unit ?? '', a.year)} for "${a.question}" (answer: ${formatNumber(a.answer!, a.year)})`;
  }
}

function Step({ p, place, you, max }: { p: PublicPlayer | undefined; place: 1 | 2 | 3; you: string; max: number }) {
  return (
    <div className={`pod pod-${place}` + (p ? '' : ' none')}>
      {p ? (
        <div className="pod-player">
          {place === 1 && <Icon name="crown" px={4} className="pod-crown" />}
          <Avatar spec={p.avatar} size={place === 1 ? 84 : 66} className="pod-avatar" />
          <div className="pod-name">
            {p.name}
            {p.id === you && <span className="you-tag">YOU</span>}
          </div>
          <div className="pod-fate">{p.alive ? <Hearts hearts={p.hearts} max={max} px={2} /> : fate(p)}</div>
        </div>
      ) : (
        <div className="pod-player empty" aria-hidden />
      )}
      <div className="pod-block">
        <span className="pixel">{place}</span>
      </div>
    </div>
  );
}

export function Podium({ room }: { room: RoomState }) {
  const isHost = room.hostId === room.you;
  const ranked = [...room.players].sort((a, b) => a.rank - b.rank);
  const max = room.settings.hearts;
  const byPlace = (n: number) => ranked[n - 1];
  const me = ranked.find((p) => p.id === room.you);
  const champ = ranked[0];

  useEffect(() => {
    const id = setTimeout(() => sfx.fanfare(), 1900);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="screen podium-screen">
      <TopBar room={room} />
      <Confetti bursts={4} />
      <div className="podium-grid">
        <section className="podium-main">
          <div className="champ">
            <Icon name="trophy" px={4} className="champ-trophy" />
            <h1 className="pixel champ-title">
              {`${champ?.name ?? '???'} SURVIVES!`}
            </h1>
            {me && (
              <p className="muted">
                You finished <b className="lime">#{me.rank}</b> of {ranked.length}. {me.alive ? 'Champion!' : fate(me) + '.'}
              </p>
            )}
          </div>
          <div className="podium">
            <Step p={byPlace(2)} place={2} you={room.you} max={max} />
            <Step p={byPlace(1)} place={1} you={room.you} max={max} />
            <Step p={byPlace(3)} place={3} you={room.you} max={max} />
          </div>
          <div className="podium-actions">
            {isHost ? (
              <>
                <button className="btn big" onClick={() => (sfx.blip(), actions.playAgain())}>
                  <Icon name="replay" px={3} /> PLAY AGAIN
                </button>
                <button className="btn ghost" onClick={() => actions.end()}>
                  CHANGE SETTINGS
                </button>
              </>
            ) : (
              <span className="waiting small">
                <span className="thinking">
                  <i />
                  <i />
                  <i />
                </span>
                Waiting for the host to start a rematch
              </span>
            )}
            <button className="btn ghost" onClick={() => actions.leave()}>
              LEAVE
            </button>
          </div>
        </section>

        <aside className="podium-side">
          {room.awards && room.awards.length > 0 && (
            <section className="awards">
              {room.awards.map((a, i) => {
                const p = room.players.find((x) => x.id === a.playerId);
                const meta = AWARD_META[a.id];
                return (
                  <div key={a.id} className="box award pop-in" style={{ animationDelay: `${2400 + i * 250}ms` }}>
                    <Icon name={meta.icon} px={3} className="award-icon" />
                    <div className="award-body">
                      <div className="award-title pixel">{meta.title}</div>
                      <div className="award-who">
                        {p && <Avatar spec={p.avatar} size={20} />} {p?.name ?? 'Someone'}
                      </div>
                      <div className="small muted">{awardText(a)}</div>
                    </div>
                  </div>
                );
              })}
            </section>
          )}
          <section className="box panel final-list">
            <h2 className="panel-title pixel">FINAL STANDINGS</h2>
            <ol>
              {ranked.map((p) => (
                <li key={p.id} className={p.id === room.you ? 'me' : ''}>
                  <span className={'prank pixel r' + Math.min(p.rank, 4)}>{p.rank}</span>
                  <Avatar spec={p.avatar} size={24} />
                  <span className="pname">{p.name}</span>
                  <span className="pscore small">{p.alive ? 'Winner' : p.late ? '–' : `R${p.eliminatedRound}`}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

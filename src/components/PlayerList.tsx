import type { PublicPlayer, RoomState } from '../game/types';
import { revealTimeline } from '../game/constants';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';
import { useServerNow } from '../lib/hooks';
import { BullseyeMeter, Hearts } from './Hearts';

function Status({ p, room }: { p: PublicPlayer; room: RoomState }) {
  if (!p.connected) return <Icon name="plug" px={2} className="st-off" title="Disconnected" />;
  // whether a ghost is guessing is nobody else's business
  if (room.phase === 'question' && (p.alive || p.id === room.you)) {
    return p.answered ? (
      <span className="st-check" title="Locked in">
        <Icon name="check" px={2} />
      </span>
    ) : (
      <span className="thinking" title="Thinking">
        <i />
        <i />
        <i />
      </span>
    );
  }
  return null;
}

export function PlayerList({ room }: { room: RoomState }) {
  const now = useServerNow(250, room.phase === 'reveal');
  const shown = room.reveal?.results.filter((r) => r.value !== null).length ?? 0;
  // during the reveal, hearts only break once the answer has landed
  const settled = room.phase !== 'reveal' || now - room.phaseStartedAt > revealTimeline(shown, room.settings.speed).pointsAt;
  const prevCharge = (p: PublicPlayer) => {
    const r = room.reveal?.results.find((x) => x.playerId === p.id);
    if (!r || r.ghost || !r.bullseye) return p.charge;
    return r.gainedHeart ? 1 : Math.max(0, p.charge - 1);
  };
  const view = (p: PublicPlayer) =>
    settled ? p : { ...p, hearts: p.prevHearts, alive: p.prevHearts > 0 && !p.late, charge: prevCharge(p) };
  const players = room.players.map(view).sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.alive) return b.hearts - a.hearts || a.name.localeCompare(b.name);
    return (b.eliminatedRound ?? 0) - (a.eliminatedRound ?? 0) || a.name.localeCompare(b.name);
  });
  const alive = players.filter((p) => p.alive);
  const answered = room.players.filter((p) => p.answered && p.alive).length;
  const dense = players.length > 14;
  const max = room.settings.hearts;

  return (
    <aside className={'sidebar box' + (dense ? ' dense' : '')} aria-label="Players">
      <div className="sidebar-head">
        <span className="pixel">{room.phase === 'lobby' ? 'PLAYERS' : 'SURVIVORS'}</span>
        <span className="muted small">
          {room.phase === 'question'
            ? `${answered}/${room.players.filter((p) => p.connected && p.alive).length} in`
            : `${alive.length} of ${players.length} alive`}
        </span>
      </div>
      <ol className="plist">
        {players.map((p, i) => {
          const firstGhost = !p.alive && (i === 0 || players[i - 1].alive);
          return (
            <li key={p.id} className={'prow-wrap' + (firstGhost ? ' ghost-start' : '')}>
              {firstGhost && <div className="ghost-divider small">ghosts</div>}
              <div
                className={
                  'prow' +
                  (p.id === room.you ? ' me' : '') +
                  (!p.connected ? ' gone' : '') +
                  (!p.alive ? ' out' : '') +
                  (room.phase === 'question' && p.answered ? ' done' : '')
                }
              >
                <Avatar spec={p.avatar} size={dense ? 22 : 30} className={p.alive ? '' : 'ghosted'} />
                <span className="pname">
                  {p.name}
                  {p.isHost && <Icon name="crown" px={1} className="host-crown" title="Host" />}
                </span>
                <span className="phearts">
                  {p.alive ? (
                    <>
                      {room.settings.bonus && p.charge > 0 && <BullseyeMeter charge={p.charge} px={1} />}
                      <Hearts hearts={p.hearts} max={max} px={dense ? 1 : 2} />
                    </>
                  ) : (
                    <span className="out-tag">
                      <Icon name="skull" px={dense ? 1 : 2} />
                      {p.late ? 'next game' : `R${p.eliminatedRound ?? '?'}`}
                    </span>
                  )}
                </span>
                <span className="pstatus">
                  <Status p={p} room={room} />
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

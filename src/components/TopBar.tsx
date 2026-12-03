import { useEffect, useState } from 'react';
import type { RoomState } from '../game/types';
import { actions } from '../net';
import { isMuted, onMuteChange, setMuted, sfx } from '../lib/sound';
import { Icon } from '../pixel/Icon';
import { copyRoomLink } from '../lib/share';

export function MuteButton() {
  const [m, setM] = useState(isMuted());
  useEffect(() => {
    const off = onMuteChange(() => setM(isMuted()));
    return () => {
      off();
    };
  }, []);
  return (
    <button
      className="btn ghost square small"
      onClick={() => setMuted(!m)}
      aria-label={m ? 'Turn sound on' : 'Mute'}
      title={m ? 'Sound off' : 'Sound on'}
    >
      <Icon name={m ? 'soundOff' : 'soundOn'} px={2} />
    </button>
  );
}

export function Logo({ small }: { small?: boolean }) {
  return (
    <div
      className={'logo pixel' + (small ? ' small' : '')}
      role="button"
      tabIndex={0}
      title="Reload"
      aria-label="CLOSEST: reload the page"
      onClick={() => location.reload()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && location.reload()}
    >
      CL<span className="logo-o">O</span>SEST
    </div>
  );
}

export function TopBar({ room }: { room: RoomState }) {
  const isHost = room.hostId === room.you;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const inGame = room.phase !== 'lobby' && room.phase !== 'podium';

  return (
    <header className="topbar">
      <Logo small />
      {inGame && (
        <div className="round-pill pixel">
          ROUND <b>{room.round}</b>
          <span className="alive-pill">
            <Icon name="heart" px={2} /> {room.aliveCount} LEFT
          </span>
        </div>
      )}
      <div className="topbar-right">
        {isHost && <span className="server-chip small" title="Your tab runs the game. Keep it open!">YOU'RE THE SERVER</span>}
        <button className="code-chip" onClick={() => copyRoomLink(room.code)} title="Copy invite link">
          <span className="muted small">ROOM</span> <span className="pixel">{room.code}</span>
          <Icon name="copy" px={2} />
        </button>
        {isHost && inGame && (
          <>
            <button className="btn ghost small" onClick={() => (sfx.click(), actions.skip())} title="Skip to the next step">
              <Icon name="skip" px={2} /> <span>SKIP</span>
            </button>
            <button className="btn ghost small" onClick={() => actions.end()} title="Stop the game and return to the lobby">
              END
            </button>
          </>
        )}
        <MuteButton />
        {confirmLeave ? (
          <span className="confirm">
            <span className="small">Leave?</span>
            <button className="btn danger small" onClick={() => actions.leave()}>
              YES
            </button>
            <button className="btn ghost small" onClick={() => setConfirmLeave(false)}>
              NO
            </button>
          </span>
        ) : (
          <button className="btn ghost square small" onClick={() => setConfirmLeave(true)} aria-label="Leave room" title="Leave room">
            <Icon name="back" px={2} />
          </button>
        )}
      </div>
    </header>
  );
}

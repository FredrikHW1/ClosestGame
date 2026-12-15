import { useEffect, useRef } from 'react';
import { openDaily, useDailyOpen } from './lib/route';
import type { RoomState } from './game/types';
import { useStore } from './net';
import { useScrollTop } from './lib/hooks';
import { sfx, unlockAudio } from './lib/sound';
import { Home } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { Game } from './screens/Game';
import { Podium } from './screens/Podium';
import { Daily } from './screens/Daily';

/** sound cues that depend on state changes rather than a single component */
function useStateSounds(room: RoomState | null) {
  const prev = useRef<RoomState | null>(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = room;
    if (!room || !before || before.code !== room.code) return;
    if (room.phase === 'intro' && (before.phase !== 'intro' || before.round !== room.round)) sfx.roundIntro();
    if (room.phase === 'lobby' || room.phase === 'podium') {
      if (room.players.length > before.players.length) sfx.join();
      if (room.players.length < before.players.length) sfx.leave();
    }
    if (room.phase === 'question' && before.phase === 'question') {
      const was = before.players.filter((p) => p.answered && p.id !== room.you).length;
      const now = room.players.filter((p) => p.answered && p.id !== room.you).length;
      if (now > was) sfx.otherLocked();
    }
  }, [room]);
}

export function App() {
  const { room, connected, booting, notices, isHost } = useStore();
  const daily = useDailyOpen();
  useStateSounds(room);

  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }, []);

  const name =
    booting && !room ? 'boot' : !room && daily ? 'daily' : !room ? 'home' : room.phase === 'lobby' || room.phase === 'podium' ? room.phase : 'game';
  let screen;
  if (name === 'boot') screen = <div className="boot pixel">LOADING…</div>;
  else if (name === 'daily') screen = <Daily onExit={() => openDaily(false)} />;
  else if (!room) screen = <Home />;
  else if (name === 'lobby') screen = <Lobby room={room} />;
  else if (name === 'podium') screen = <Podium room={room} key={room.gameId} />;
  else screen = <Game room={room} />;

  // the readable info section in app.html shows only under the start screen
  useEffect(() => {
    document.body.dataset.screen = name;
  }, [name]);

  // every new screen (and every rematch) starts at the top, not where the last one was scrolled to
  useScrollTop(`${name} ${room?.gameId ?? ''}`);

  return (
    <>
      {screen}
      {!connected && !booting && room && (
        <div className="reconnect box" role="status">
          <span className="thinking">
            <i />
            <i />
            <i />
          </span>
          {isHost ? 'Matchmaking offline: new players cannot join right now' : 'Reconnecting to the host… your seat is saved'}
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {notices.map((n) => (
          <div key={n.id} className={'toast box ' + n.kind}>
            {n.text}
          </div>
        ))}
      </div>
    </>
  );
}

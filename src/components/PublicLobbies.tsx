import { useEffect, useState } from 'react';
import { fetchLobbies, type LobbyList } from '../p2p/lobbies';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';

/** start-screen list of rooms whose hosts made them public */
export function PublicLobbies({ onJoin, busy }: { onJoin: (code: string) => void; busy: boolean }) {
  const [list, setList] = useState<LobbyList | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    const l = await fetchLobbies();
    setRefreshing(false);
    setList(l);
  };

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 8000);
    return () => clearInterval(t);
  }, []);

  const lobbies = list?.state === 'ok' ? list.lobbies : [];

  return (
    <section className="box panel public-panel">
      <div className="pub-head">
        <h2 className="panel-title pixel">
          PUBLIC ROOMS {list?.state === 'ok' && <span className="count">{lobbies.length}</span>}
        </h2>
        {list?.state !== 'off' && (
          <button className="btn ghost square small" onClick={() => void load()} aria-label="Refresh the list" title="Refresh" disabled={refreshing}>
            <Icon name="replay" px={2} />
          </button>
        )}
      </div>
      {list === null ? (
        <p className="small muted pub-empty">
          <span className="thinking">
            <i />
            <i />
            <i />
          </span>{' '}
          Looking for rooms…
        </p>
      ) : list.state === 'off' ? (
        <p className="small muted pub-empty">
          Public rooms aren't switched on for this website yet. The site owner can turn them on with the free Cloudflare helper (SCHOOL-WIFI.md).
        </p>
      ) : list.state === 'error' ? (
        <p className="small muted pub-empty">Couldn't load the list right now. Trying again…</p>
      ) : lobbies.length === 0 ? (
        <p className="small muted pub-empty">
          No public rooms right now. Host one and switch it to <b>Public</b> in the room settings!
        </p>
      ) : (
        <ul className="pub-list">
          {lobbies.map((l) => {
            const full = l.players >= l.max;
            return (
              <li key={l.code} className="pub-row">
                <Avatar spec={l.avatar} size={36} />
                <span className="pub-info">
                  <b className="pub-name">{l.host}'s room</b>
                  <span className="small muted">
                    {l.phase === 'lobby' ? 'Waiting to start' : l.phase === 'podium' ? 'Just finished' : `Playing · round ${l.round}`} ·{' '}
                    {l.hearts} <Icon name="heart" px={1} /> · {l.seconds}s
                  </span>
                </span>
                <span className="pub-count pixel" title="Players">
                  {l.players}
                  <span className="muted">/{l.max}</span>
                </span>
                <button className="btn small" disabled={busy || full} onClick={() => onJoin(l.code)}>
                  {full ? 'FULL' : l.phase === 'game' ? 'WATCH' : 'JOIN'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

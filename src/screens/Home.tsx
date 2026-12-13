import { useState } from 'react';
import { AvatarEditor } from '../components/AvatarEditor';
import { Logo, MuteButton } from '../components/TopBar';
import { actions, notify, useStore } from '../net';
import { loadProfile, randomName, saveProfile, type Profile } from '../lib/profile';
import { sfx } from '../lib/sound';
import { Icon } from '../pixel/Icon';
import { Avatar } from '../pixel/Avatar';
import { NetworkCheck } from '../components/NetworkCheck';
import { DailyCard } from '../components/DailyCard';
import { CategoryEditor } from '../components/CategoryEditor';
import { useCustom } from '../lib/custom';
import { PublicLobbies } from '../components/PublicLobbies';
import { openDaily } from '../lib/route';

function codeFromUrl() {
  const m = location.hash.match(/^#([a-z]{4})$/i) ?? location.search.match(/[?&]room=([a-z]{4})/i);
  return m ? m[1].toUpperCase() : '';
}

const DEMO = [
  { kind: 0, color: 0, hat: 0 },
  { kind: 11, color: 4, hat: 7 },
  { kind: 1, color: 1, hat: 2 },
  { kind: 21, color: 11, hat: 0 },
  { kind: 14, color: 2, hat: 9 },
  { kind: 3, color: 2, hat: 4 },
  { kind: 17, color: 15, hat: 15 },
];

export function Home() {
  useStore();
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const urlCode = codeFromUrl();
  const [code, setCode] = useState(urlCode);
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [checking, setChecking] = useState(false);
  const [editingCats, setEditingCats] = useState(false);
  const myCats = useCustom();
  const myQuestions = myCats.reduce((n, c) => n + c.questions.length, 0);

  const update = (p: Profile) => {
    setProfile(p);
    saveProfile(p);
  };

  const ready = (): Profile => {
    const name = profile.name.trim() || randomName();
    const p = { ...profile, name };
    update(p);
    return p;
  };

  const create = async () => {
    setBusy('create');
    const res = await actions.create(ready());
    setBusy(null);
    if (!res.ok) notify(res.error, 'error');
    else sfx.join();
  };

  const join = async (picked?: string) => {
    const c = (picked ?? code).trim().toUpperCase();
    if (c.length !== 4) {
      notify('Room codes are 4 letters.', 'error');
      return;
    }
    setBusy('join');
    const res = await actions.join(c, ready());
    setBusy(null);
    if (!res.ok) notify(res.error, 'error');
    else sfx.join();
  };

  return (
    <div className={'home' + (urlCode ? ' invited' : '')}>
      <div className="home-top">
        <nav className="home-nav" aria-label="Site">
          <a href="/how-to-play/">How to play</a>
          <a href="/fun-facts/">Fun facts</a>
          <a href="/about/">About</a>
          <a href="/contact/">Contact</a>
          <a href="/privacy/">Privacy</a>
        </nav>
        <MuteButton />
      </div>
      <div className="hero">
        <Logo />
        <h1 className="tagline">Guess the number. Get the closest. Win the room.</h1>
        <div className="hero-parade" aria-hidden>
          {DEMO.map((a, i) => (
            <Avatar key={i} spec={a} size={34} className="parade" />
          ))}
        </div>
      </div>

      <div className="home-grid">
        <section className="box panel player-panel">
          <h2 className="panel-title pixel">YOUR PLAYER</h2>
          <AvatarEditor profile={profile} onChange={update} autoFocusName={!urlCode} />
        </section>

        <section className="box panel play-panel">
          {urlCode ? (
            <>
              <h2 className="panel-title pixel">YOU'RE INVITED</h2>
              <p className="muted">Join room</p>
              <div className="code-tiles big" aria-label={`Room ${urlCode}`}>
                {urlCode.split('').map((ch, i) => (
                  <span key={i} className="pixel">
                    {ch}
                  </span>
                ))}
              </div>
              <button className="btn big" disabled={!!busy} onClick={() => void join()}>
                {busy === 'join' ? 'CONNECTING…' : 'JOIN GAME'}
              </button>
              <button
                className="linkish"
                onClick={() => {
                  history.replaceState(null, '', location.pathname + location.search);
                  location.reload();
                }}
              >
                or start your own room
              </button>
            </>
          ) : (
            <>
              <h2 className="panel-title pixel">PLAY</h2>
              <button className="btn big" disabled={!!busy} onClick={create}>
                <Icon name="play" px={3} /> {busy === 'create' ? 'OPENING ROOM…' : 'HOST A ROOM'}
              </button>
              <p className="small muted host-hint">Your browser becomes the game server. No sign-up, nothing to pay.</p>
              <button className="btn ghost my-cats-btn" onClick={() => setEditingCats(true)}>
                <Icon name="pencil" px={2} />
                {myCats.length === 0 ? 'MAKE YOUR OWN CATEGORIES' : `MY CATEGORIES · ${myCats.length}`}
                {myCats.length > 0 && <span className="my-cats-sub">{myQuestions} questions</span>}
              </button>
              <div className="or">
                <span>or join a friend</span>
              </div>
              <form
                className="join-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void join();
                }}
              >
                <input
                  className="field code-field pixel"
                  placeholder="CODE"
                  aria-label="Room code"
                  maxLength={4}
                  autoComplete="off"
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                />
                <button className="btn" disabled={!!busy || code.length !== 4}>
                  {busy === 'join' ? '…' : 'JOIN'}
                </button>
              </form>
            </>
          )}
          {busy === 'join' && <p className="small muted center">Finding the host's browser. This can take a few seconds…</p>}

          <ol className="howto">
            <li>
              <span className="howto-n pixel">1</span>
              <span>A weird question appears. Every answer is a number.</span>
            </li>
            <li>
              <span className="howto-n pixel">2</span>
              <span>Lock in your best guess before the timer runs out.</span>
            </li>
            <li>
              <span className="howto-n pixel">3</span>
              <span>The worst guesses lose a heart. Lose them all and you're out. Last one standing wins!</span>
            </li>
            <li>
              <span className="howto-n pixel">+</span>
              <span>Nail two answers (within 1%) and you earn a bonus heart.</span>
            </li>
          </ol>
        </section>

        <div className="home-side">
          <DailyCard onOpen={() => openDaily(true)} />
          <PublicLobbies busy={!!busy} onJoin={(c) => void join(c)} />
        </div>
      </div>
      <footer className="foot small muted">
        2 to 40 players · no accounts · free ·{' '}
        <button className="linkish" onClick={() => setChecking(true)}>
          network check
        </button>
      </footer>
      {checking && <NetworkCheck onClose={() => setChecking(false)} />}
      {editingCats && <CategoryEditor onClose={() => setEditingCats(false)} />}
    </div>
  );
}

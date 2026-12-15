import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DAILY_COUNT,
  DAILY_SECONDS,
  MAX_SCORE,
  dailyNumber,
  dailyQuestions,
  liveStreak,
  loadProgress,
  loadStats,
  msUntilNextDaily,
  recordResult,
  saveProgress,
  scoreBar,
  scoreGuess,
  shareText,
  type DailyProgress,
} from '../game/daily';
import type { Question } from '../game/questions';
import { AnswerForm } from '../components/AnswerForm';
import { Countdown } from '../components/Countdown';
import { useScrollTop } from '../lib/hooks';
import { Logo, MuteButton } from '../components/TopBar';
import { CatChip } from '../components/CatChip';
import { formatNumber, withUnit } from '../lib/format';
import { copyText } from '../lib/share';
import { sfx } from '../lib/sound';
import { notify, serverNow } from '../net';
import { loadProfile } from '../lib/profile';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';

const QUESTION_MS = DAILY_SECONDS * 1000;

export function nextDailyIn(ms = msUntilNextDaily()) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
}

function siteLink() {
  return /^https?:$/.test(location.protocol) ? `${location.origin}${location.pathname}#daily` : null;
}

function scoreClass(score: number) {
  return score >= 100 ? 'bull' : score >= 70 ? 'hot' : score >= 45 ? 'warm' : 'cold';
}

/** counts up to the score once */
function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Progress({ n, guesses, questions }: { n: number; guesses: (number | null)[]; questions: Question[] }) {
  return (
    <div className="daily-steps" aria-label={`Question ${Math.min(n + 1, DAILY_COUNT)} of ${DAILY_COUNT}`}>
      {questions.map((q, i) => {
        const done = i < guesses.length;
        const s = done ? scoreGuess(q, guesses[i]).score : 0;
        return <i key={i} className={done ? 'done ' + scoreClass(s) : i === n ? 'now' : ''} />;
      })}
    </div>
  );
}

function Ask({ q, shownAt, onAnswer }: { q: Question; shownAt: number; onAnswer: (v: number | null) => void }) {
  const endsAt = shownAt + QUESTION_MS + (serverNow() - Date.now());
  const answered = useRef(false);
  const draft = useRef<number | null>(null);
  const answer = (v: number | null) => {
    if (answered.current) return;
    answered.current = true;
    onAnswer(v);
  };
  useEffect(() => {
    const t = setTimeout(() => answer(draft.current), Math.max(0, shownAt + QUESTION_MS - Date.now()));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownAt]);
  return (
    <div className="question">
      <div className="q-meta">
        <CatChip id={q.category} />
      </div>
      <h1 className="q-text">{q.text}</h1>
      <Countdown endsAt={endsAt} totalSeconds={DAILY_SECONDS} locked={false} />
      <AnswerForm
        unit={q.unit}
        year={!!q.year}
        onDraft={(v) => (draft.current = v)}
        onSubmit={(v) => {
          sfx.lock();
          answer(v);
        }}
      />
    </div>
  );
}

function Reveal({ q, guess, last, onNext }: { q: Question; guess: number | null; last: boolean; onNext: () => void }) {
  const r = scoreGuess(q, guess);
  const pts = useCountUp(r.score);
  const profile = useMemo(loadProfile, []);
  useEffect(() => {
    sfx.reveal();
    const t = setTimeout(() => (r.bullseye ? sfx.bonus() : r.score >= 70 ? sfx.coin() : sfx.blip()), 650);
    return () => clearTimeout(t);
  }, [r.bullseye, r.score]);
  const pos = 50 + r.offset * 46;
  return (
    <div className="daily-reveal">
      <div className="q-small">{q.text}</div>
      <div className="dr-answer">
        <span className="label pixel">ANSWER</span>
        <span className="dr-num pixel">{withUnit(q.answer, q.unit, q.year)}</span>
      </div>
      <div className="dr-track" aria-hidden>
        <span className="dr-edge left pixel">TOO LOW</span>
        <span className="dr-edge right pixel">TOO HIGH</span>
        <span className="dr-zone" />
        <span className="dr-target">
          <Icon name="target" px={2} />
        </span>
        {guess !== null && (
          <span className={'dr-you ' + scoreClass(r.score)} style={{ left: `${pos}%` }}>
            <Avatar spec={profile.avatar} size={34} />
          </span>
        )}
      </div>
      <div className={'dr-score ' + scoreClass(r.score)}>
        <span className="dr-pts pixel">+{pts}</span>
        <span className="dr-label pixel">{r.label}</span>
      </div>
      <p className="dr-guess">
        {guess === null ? (
          <span className="muted">Time ran out with nothing typed.</span>
        ) : (
          <>
            You said <b>{withUnit(guess, q.unit, q.year)}</b>
          </>
        )}
      </p>
      <p className="dr-fact">{q.fact}</p>
      <button className="btn big" onClick={onNext} autoFocus>
        {last ? 'SEE MY SCORE' : 'NEXT QUESTION'} <Icon name="chevRight" px={2} />
      </button>
    </div>
  );
}

function Results({ day, questions, guesses }: { day: number; questions: Question[]; guesses: (number | null)[] }) {
  const scores = questions.map((q, i) => scoreGuess(q, guesses[i] ?? null).score);
  const total = scores.reduce((a, b) => a + b, 0);
  const shown = useCountUp(total, 1400);
  const stats = useMemo(() => recordResult(day, total), [day, total]);
  const streak = liveStreak(stats, day);
  const [, tick] = useState(0);
  useEffect(() => {
    sfx.fanfare();
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const share = async () => {
    const text = shareText(day, scores, siteLink());
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* cancelled: fall back to copying */
      }
    }
    notify((await copyText(text)) ? 'Result copied! Paste it to your friends.' : 'Could not copy the result.');
  };

  return (
    <div className="daily-results">
      <div className="label pixel">DAILY #{day} DONE</div>
      <div className="dres-total pixel">
        {shown}
        <span className="muted">/{DAILY_COUNT * MAX_SCORE}</span>
      </div>
      <ol className="dres-list">
        {questions.map((q, i) => (
          <li key={q.id}>
            <span className={'dres-pts pixel ' + scoreClass(scores[i])}>{scores[i]}</span>
            <span className="dres-q">
              <span className="dres-text">{q.text}</span>
              <span className="small muted">
                You: {guesses[i] === null || guesses[i] === undefined ? 'no answer' : withUnit(guesses[i]!, q.unit, q.year)} · Answer:{' '}
                {withUnit(q.answer, q.unit, q.year)}
              </span>
            </span>
            <span className="dres-bar pixel" aria-hidden>
              {scoreBar(scores[i])}
            </span>
          </li>
        ))}
      </ol>
      <div className="dres-stats">
        <div>
          <b className="pixel">{stats.played}</b>
          <span className="small muted">played</span>
        </div>
        <div>
          <b className="pixel">{stats.played ? formatNumber(Math.round(stats.total / stats.played)) : 0}</b>
          <span className="small muted">average</span>
        </div>
        <div>
          <b className="pixel">{stats.best}</b>
          <span className="small muted">best</span>
        </div>
        <div>
          <b className="pixel">{streak}</b>
          <span className="small muted">day streak</span>
        </div>
      </div>
      <button className="btn big" onClick={share}>
        <Icon name="copy" px={2} /> SHARE RESULT
      </button>
      <p className="small muted center">Same 5 questions for everyone today. New ones in {nextDailyIn()}.</p>
    </div>
  );
}

export function Daily({ onExit }: { onExit: () => void }) {
  const day = useMemo(() => dailyNumber(), []);
  const questions = useMemo(() => dailyQuestions(day), [day]);
  const [prog, setProg] = useState<DailyProgress>(() => loadProgress(day));
  const [started, setStarted] = useState(() => prog.guesses.length > 0 || prog.shownAt !== null);
  const [revealing, setRevealing] = useState(() => prog.shownAt === null && prog.guesses.length > 0 && prog.guesses.length < DAILY_COUNT);
  const n = prog.guesses.length;
  const done = n >= DAILY_COUNT && !revealing;

  const update = (p: DailyProgress) => {
    setProg(p);
    saveProgress(p);
  };
  const show = () => {
    sfx.roundIntro();
    update({ ...prog, shownAt: Date.now() });
  };
  const answer = (v: number | null) => {
    update({ ...prog, guesses: [...prog.guesses, v], shownAt: null });
    setRevealing(true);
  };

  /* a refresh while a question was up: carry on with the time that was left */
  useEffect(() => {
    if (prog.shownAt !== null && Date.now() - prog.shownAt >= QUESTION_MS) answer(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useScrollTop(done ? 'done' : !started ? 'intro' : `${revealing ? 'reveal' : 'ask'} ${n}`);

  const stats = loadStats();
  const streak = liveStreak(stats, day);
  const profile = loadProfile();

  let body;
  if (done) body = <Results day={day} questions={questions} guesses={prog.guesses} />;
  else if (!started)
    body = (
      <div className="daily-intro">
        <div className="daily-title pixel">DAILY #{day}</div>
        <Avatar spec={profile.avatar} size={64} className="bob" />
        <p className="tagline">5 questions. 20 seconds each. Same for everyone today.</p>
        <ul className="daily-rules">
          <li>
            <Icon name="target" px={2} />
            <span>
              Closer guesses score more, up to <b>100</b> per question.
            </span>
          </li>
          <li>
            <Icon name="clock" px={2} />
            <span>One try per day: no do-overs, even if you refresh.</span>
          </li>
          <li>
            <Icon name="star" px={2} />
            <span>Come back tomorrow to keep your streak{streak > 0 ? ` (now ${streak})` : ''}.</span>
          </li>
        </ul>
        <button
          className="btn big"
          onClick={() => {
            setStarted(true);
            show();
          }}
        >
          <Icon name="play" px={3} /> START
        </button>
      </div>
    );
  else if (revealing)
    body = (
      <Reveal
        key={n}
        q={questions[n - 1]}
        guess={prog.guesses[n - 1]}
        last={n >= DAILY_COUNT}
        onNext={() => {
          setRevealing(false);
          if (n < DAILY_COUNT) show();
        }}
      />
    );
  else if (prog.shownAt !== null) body = <Ask key={n} q={questions[n]} shownAt={prog.shownAt} onAnswer={answer} />;
  else body = null;

  return (
    <div className="screen daily">
      <header className="topbar daily-top">
        <button className="btn ghost small" onClick={onExit}>
          <Icon name="back" px={2} /> HOME
        </button>
        <Logo small />
        <div className="daily-top-right">
          {started && !done && <Progress n={revealing ? n - 1 : n} guesses={prog.guesses} questions={questions} />}
          <MuteButton />
        </div>
      </header>
      <main className="stage box daily-stage">{body}</main>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { DAILY_COUNT, MAX_SCORE, dailyNumber, dailyQuestions, liveStreak, loadProgress, loadStats, scoreGuess } from '../game/daily';
import { nextDailyIn } from '../screens/Daily';
import { Icon } from '../pixel/Icon';

/** start-screen card for the single-player Daily 5 */
export function DailyCard({ onOpen }: { onOpen: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const day = dailyNumber();
  const prog = loadProgress(day);
  const streak = liveStreak(loadStats(), day);
  const done = prog.guesses.length >= DAILY_COUNT;
  const started = prog.guesses.length > 0 || prog.shownAt !== null;
  const total = done ? dailyQuestions(day).reduce((sum, q, i) => sum + scoreGuess(q, prog.guesses[i]).score, 0) : 0;

  return (
    <section className="box panel daily-card">
      <h2 className="panel-title pixel">
        DAILY 5 <span className="daily-no">#{day}</span>
      </h2>
      {done ? (
        <>
          <div className="dc-score pixel">
            {total}
            <span className="muted">/{DAILY_COUNT * MAX_SCORE}</span>
          </div>
          <p className="small muted">Done for today. New questions in {nextDailyIn()}.</p>
          <button className="btn ghost" onClick={onOpen}>
            SEE MY RESULT
          </button>
        </>
      ) : (
        <>
          <p className="small">
            Solo mode: 5 questions, the same for everyone today. Score up to 500 and share it.
          </p>
          <button className="btn" onClick={onOpen}>
            <Icon name="star" px={2} /> {started ? `CONTINUE (${prog.guesses.length}/${DAILY_COUNT})` : "PLAY TODAY'S 5"}
          </button>
        </>
      )}
      {streak > 0 && (
        <p className="dc-streak small">
          <Icon name="bolt" px={2} /> {streak} day streak
        </p>
      )}
    </section>
  );
}

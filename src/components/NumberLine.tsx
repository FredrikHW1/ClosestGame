import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { revealTimeline, type Speed } from '../game/constants';
import type { PublicPlayer, RevealView } from '../game/types';
import { compactNumber, formatNumber, withUnit } from '../lib/format';
import { hashUnit, useServerNow } from '../lib/hooks';
import { sfx } from '../lib/sound';
import { serverNow } from '../net';
import { Avatar } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';

interface Props {
  reveal: RevealView;
  players: PublicPlayer[];
  you: string;
  startedAt: number;
  round: number;
  speed: Speed | undefined;
}

function niceStep(raw: number) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * pow;
}

function names(ids: string[], byId: Map<string, PublicPlayer>, max = 4) {
  const list = ids.map((id) => byId.get(id)?.name ?? '?');
  return list.length > max ? `${list.slice(0, max).join(', ')} +${list.length - max} more` : list.join(', ');
}

export function NumberLine({ reveal, players, you, startedAt, round, speed }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const plotted = useMemo(() => reveal.results.filter((r) => r.value !== null), [reveal]);
  const crowd = plotted.length;
  const AV = crowd > 20 ? 26 : crowd > 10 ? 30 : 34;
  const MARGIN = width < 520 ? 30 : 64;
  const tl = revealTimeline(crowd, speed);
  const [mountElapsed] = useState(() => serverNow() - startedAt);
  const now = useServerNow(80);
  const elapsed = now - startedAt;
  const stage = elapsed >= tl.pointsAt ? 3 : elapsed >= tl.answerAt ? 2 : elapsed >= tl.dropEnd ? 1 : 0;

  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const losers = reveal.results.filter((r) => r.lostHeart);
  const knocked = losers.filter((r) => r.eliminated);
  const gainers = reveal.results.filter((r) => r.gainedHeart);

  useEffect(() => {
    const at = (ms: number, fn: () => void) => {
      const d = ms - (serverNow() - startedAt);
      return d >= -50 ? window.setTimeout(fn, Math.max(0, d)) : 0;
    };
    const ids = [
      ...plotted.map((_, i) => at(tl.dropStart + i * tl.stagger + 330, () => sfx.drop(i))),
      at(tl.dropEnd, () => sfx.drumroll(tl.answerAt - tl.dropEnd)),
      at(tl.answerAt, () => sfx.reveal()),
      at(tl.pointsAt, () => (losers.some((r) => r.playerId === you) ? sfx.leave() : sfx.coin())),
      at(tl.pointsAt + 500, () => gainers.length > 0 && sfx.bonus()),
    ];
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt]);

  const layout = useMemo(() => {
    const all = plotted.map((r) => r.value as number).concat(reveal.answer);
    const logOk = !reveal.year && Math.min(...all) > 0 && Math.max(...all) / Math.min(...all) > 40;
    // one silly guess (3 million for a year question) would squash everyone else on a
    // linear line, so far-off guesses are pinned to the edge with an arrow instead
    let cutoff = Infinity;
    if (!logOk && plotted.length >= 3) {
      const d = plotted.map((r) => r.distance).sort((p, q) => p - q);
      const med = d[Math.floor((d.length - 1) / 2)];
      cutoff = Math.max(med * 6, Math.abs(reveal.answer) * 0.5, 1e-9);
    }
    const isOff = (v: number) => Math.abs(v - reveal.answer) > cutoff;
    const values = plotted
      .map((r) => r.value as number)
      .filter((v) => !isOff(v))
      .concat(reveal.answer);
    const t = (v: number) => (logOk ? Math.log10(v) : v);
    let a = t(Math.min(...values));
    let b = t(Math.max(...values));
    if (a === b) {
      const pad = logOk ? 0.5 : Math.abs(a) * 0.2 || 1;
      a -= pad;
      b += pad;
    }
    const pad = (b - a) * 0.06;
    a -= pad;
    b += pad;
    const inner = Math.max(100, width - MARGIN * 2);
    const x = (v: number) => {
      if (isOff(v)) return v < reveal.answer ? MARGIN - 26 : MARGIN + inner + 26;
      return MARGIN + ((t(v) - a) / (b - a)) * inner;
    };

    const ticks: number[] = [];
    if (logOk) {
      for (let e = Math.ceil(a); e <= Math.floor(b); e++) ticks.push(Math.pow(10, e));
    } else {
      const step = niceStep((b - a) / Math.max(3, Math.floor(inner / 130)));
      for (let v = Math.ceil(a / step) * step; v <= b; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v);
    }

    // survivors in front lanes, ghosts behind
    const order = [...plotted].sort((p, q) => Number(p.ghost) - Number(q.ghost) || x(p.value!) - x(q.value!));
    const laneEnds: number[] = [];
    const pos = new Map<string, { x: number; lane: number }>();
    const maxLanes = crowd > 10 ? 6 : 5;
    for (const r of order.sort((p, q) => x(p.value!) - x(q.value!))) {
      const px = x(r.value!);
      let lane = laneEnds.findIndex((end) => px - end >= AV * 0.95);
      if (lane === -1) lane = laneEnds.length < maxLanes ? laneEnds.length : laneEnds.indexOf(Math.min(...laneEnds));
      laneEnds[lane] = px;
      pos.set(r.playerId, { x: px, lane });
    }
    const dropOrder = [...plotted].sort((p, q) => hashUnit(p.playerId + round) - hashUnit(q.playerId + round)).map((r) => r.playerId);
    return { x, isOff, ticks, pos, dropOrder, useLog: logOk, lanes: Math.max(1, laneEnds.length) };
  }, [plotted, reveal, width, round, AV, MARGIN, crowd]);

  const winners = reveal.results.filter((r) => r.place === 1);
  const mine = reveal.results.find((r) => r.playerId === you);
  const meP = byId.get(you);
  const answerX = layout.x(reveal.answer);
  const laneH = AV * 1.25 + 2;
  const height = Math.max(170, 74 + layout.lanes * laneH + 60);
  const axisY = height - 46;
  const delay = (ms: number) => `${ms - mountElapsed}ms`;
  const fewPlayers = crowd <= 8;
  const distUnit = reveal.year ? 'years' : reveal.unit.replace(/ ago$/, '');
  const winner = winners[0] ? byId.get(winners[0].playerId) : undefined;

  let myLine: ReactNode;
  if (!mine) myLine = <span className="small muted">You'll join in the next game.</span>;
  else if (mine.ghost)
    myLine = (
      <>
        <Icon name="ghost" px={2} /> <span className="small muted">Ghost guess:</span> <b>{withUnit(mine.value!, reveal.unit, reveal.year)}</b>
      </>
    );
  else if (mine.value === null) myLine = <span className="bad-text">No answer: you lost a heart.</span>;
  else
    myLine = (
      <>
        <span className="small muted">You:</span> <b>{withUnit(mine.value, reveal.unit, reveal.year)}</b>{' '}
        <span className="small muted">{mine.place === 1 ? '(closest!)' : `(#${mine.place})`}</span>
        {stage >= 3 && (
          <span
            className={
              'verdict pixel ' + (mine.gainedHeart ? 'gain' : mine.eliminated ? 'out' : mine.lostHeart ? 'hit' : mine.bullseye ? 'bull' : 'safe')
            }
          >
            {mine.gainedHeart
              ? '+1 HEART!'
              : mine.eliminated
                ? 'OUT!'
                : mine.lostHeart
                  ? '-1 HEART'
                  : mine.bullseye && mine.charge > 0
                    ? `BULLSEYE ${mine.charge}/2`
                    : 'SAFE'}
          </span>
        )}
      </>
    );

  return (
    <div className="reveal">
      <div ref={wrapRef} className={'nline' + (stage >= 2 ? ' landed' : '')} style={{ height }}>
        <div className="axis" style={{ top: axisY, left: MARGIN - 12, right: MARGIN - 12, animationDelay: delay(0) }} />
        {layout.ticks.map((v) => (
          <div key={v} className="tick" style={{ left: layout.x(v), top: axisY, animationDelay: delay(200) }}>
            <span>{compactNumber(v, reveal.year)}</span>
          </div>
        ))}
        {layout.useLog && <div className="log-note small muted">log scale</div>}

        {stage >= 2 &&
          winners.slice(0, 1).map((w) => {
            const wx = layout.x(w.value!);
            return <div key="bracket" className="bracket" style={{ left: Math.min(wx, answerX), width: Math.max(2, Math.abs(wx - answerX)), top: axisY + 8 }} />;
          })}

        {plotted.map((r) => {
          const p = byId.get(r.playerId);
          const pos = layout.pos.get(r.playerId)!;
          const i = layout.dropOrder.indexOf(r.playerId);
          const isWinner = r.place === 1;
          const isMe = r.playerId === you;
          const top = axisY - AV * 1.25 - 4 - pos.lane * laneH;
          const cls =
            'guess' +
            (r.ghost ? ' ghost' : '') +
            (isMe ? ' me' : '') +
            (stage >= 3 && isWinner ? ' winner' : '') +
            (stage >= 3 && r.lostHeart ? ' hit' : '') +
            (stage >= 3 && r.eliminated ? ' out' : '');
          return (
            <div
              key={r.playerId}
              className={cls}
              style={{ left: pos.x - AV / 2, top, width: AV, zIndex: isMe ? 30 : r.ghost ? 5 : 10 + pos.lane, animationDelay: delay(tl.dropStart + i * tl.stagger) }}
              title={`${p?.name ?? '?'}${r.ghost ? ' (ghost)' : ''}: ${formatNumber(r.value!, reveal.year)}`}
            >
              {stage >= 3 && isWinner && <Icon name="crown" px={2} className="guess-crown" />}
              {p && <Avatar spec={p.avatar} size={AV} />}
              <div className="pin" />
              {layout.isOff(r.value!) && (
                <div className={'off-chart ' + (r.value! < reveal.answer ? 'left' : 'right')} aria-hidden>
                  <Icon name={r.value! < reveal.answer ? 'chevLeft' : 'chevRight'} px={2} />
                </div>
              )}
              {stage >= 3 && r.gainedHeart ? (
                <div className="gain-mark">
                  <Icon name="heart" px={2} />
                  <b>+1</b>
                </div>
              ) : stage >= 3 && r.lostHeart ? (
                <div className="hit-mark">
                  <Icon name={r.eliminated ? 'skull' : 'heartBroken'} px={2} />
                </div>
              ) : stage >= 3 && r.bullseye && !r.ghost ? (
                <div className="bull-mark">
                  <Icon name="target" px={1} />
                </div>
              ) : (
                (fewPlayers || isMe) && stage < 3 && <div className="guess-label">{isMe ? 'YOU' : p?.name}</div>
              )}
            </div>
          );
        })}

        {stage === 1 && (
          <div className="mystery pixel" style={{ left: '50%' }}>
            ?
          </div>
        )}
        {stage >= 2 && (
          <div className="answer-flag" style={{ left: answerX, top: 6, height: axisY - 6 }}>
            <div className="answer-tag pixel">{withUnit(reveal.answer, reveal.unit, reveal.year)}</div>
            <div className="answer-pole" />
            <div className="answer-burst" aria-hidden>
              {Array.from({ length: 8 }, (_, k) => (
                <i key={k} style={{ ['--a' as string]: `${k * 45}deg` }} />
              ))}
            </div>
          </div>
        )}
        {plotted.length === 0 && stage < 2 && <div className="nobody muted">Nobody guessed this round…</div>}
      </div>

      <div className="reveal-info">
        {stage < 2 ? (
          <div className="drum pixel">{stage === 1 ? 'AND THE ANSWER IS…' : 'HERE COME THE GUESSES…'}</div>
        ) : (
          <div className="reveal-cards">
            <div className="box answer-card pop-in">
              <div className="label pixel">ANSWER</div>
              <div className="answer-big pixel">{withUnit(reveal.answer, reveal.unit, reveal.year)}</div>
              <p className="fact">{reveal.fact}</p>
            </div>
            <div className="box result-card pop-in" style={{ animationDelay: '250ms' }}>
              {winner && winners[0] ? (
                <div className="closest-row">
                  <Avatar spec={winner.avatar} size={36} />
                  <div>
                    <div className="label pixel gold">{winners.length > 1 ? 'TIED FOR CLOSEST' : 'CLOSEST'}</div>
                    <div className="who">{names(winners.map((w) => w.playerId), byId, 3)}</div>
                    <div className="small muted">
                      {winners[0].distance === 0 ? 'Exactly right!' : `off by ${withUnit(winners[0].distance, distUnit)}`}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="muted">No survivor guessed this round.</div>
              )}
              {stage >= 3 && (
                <div className="damage">
                  {reveal.voided ? (
                    <div className="small">Everyone was in danger, so nobody loses a heart!</div>
                  ) : (
                    <>
                      {losers.filter((r) => !r.eliminated).length > 0 && (
                        <div className="dmg-row hit">
                          <Icon name="heartBroken" px={2} />
                          <span>
                            <b>-1 HEART:</b> {names(losers.filter((r) => !r.eliminated).map((r) => r.playerId), byId)}
                          </span>
                        </div>
                      )}
                      {gainers.length > 0 && (
                        <div className="dmg-row gain">
                          <Icon name="heart" px={2} />
                          <span>
                            <b>BONUS HEART:</b> {names(gainers.map((r) => r.playerId), byId)}
                          </span>
                        </div>
                      )}
                      {knocked.length > 0 && (
                        <div className="dmg-row out">
                          <Icon name="skull" px={2} />
                          <span>
                            <b>OUT:</b> {names(knocked.map((r) => r.playerId), byId)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              <div className="mine">{meP?.late && !mine ? <span className="small muted">You'll join in the next game.</span> : myLine}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

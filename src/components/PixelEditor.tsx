import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState } from 'react';

interface PtrEvent {
  clientX: number;
  clientY: number;
  pointerId: number;
  currentTarget: EventTarget;
  preventDefault(): void;
}
import { AVATAR_COLORS } from '../game/constants';
import type { AvatarSpec } from '../game/types';
import { sfx } from '../lib/sound';
import { Avatar } from '../pixel/Avatar';
import { EMPTY, PAINT_KEYS, SIZE, blankGrid, decodeGrid, encodeGrid, isBlank, paintColor, type Grid } from '../pixel/drawing';
import { Icon } from '../pixel/Icon';
import { AVATAR_SPRITES, gridToPaths, shade, type IconName } from '../pixel/sprites';

type Tool = 'pencil' | 'eraser' | 'bucket' | 'picker';
const TOOLS: [Tool, IconName, string, string][] = [
  ['pencil', 'pencil', 'Pencil', 'P'],
  ['eraser', 'eraser', 'Eraser', 'E'],
  ['bucket', 'bucket', 'Fill', 'F'],
  ['picker', 'picker', 'Colour picker', 'I'],
];

const setCell = (g: Grid, x: number, y: number, key: string): Grid => {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || g[y][x] === key) return g;
  const next = g.slice();
  next[y] = g[y].slice(0, x) + key + g[y].slice(x + 1);
  return next;
};

function flood(g: Grid, x: number, y: number, key: string): Grid {
  const from = g[y][x];
  if (from === key) return g;
  const rows = g.map((r) => r.split(''));
  const stack = [[x, y]];
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    if (cx < 0 || cy < 0 || cx >= SIZE || cy >= SIZE || rows[cy][cx] !== from) continue;
    rows[cy][cx] = key;
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return rows.map((r) => r.join(''));
}

/** every cell on a straight line, so fast strokes don't leave gaps */
function line(x0: number, y0: number, x1: number, y1: number) {
  const pts: [number, number][] = [];
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return pts;
}

const shift = (g: Grid, dx: number, dy: number): Grid =>
  Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => {
      const sx = x - dx,
        sy = y - dy;
      return sx >= 0 && sy >= 0 && sx < SIZE && sy < SIZE ? g[sy][sx] : EMPTY;
    }).join(''),
  );

interface Props {
  /** avatar the preview uses for colour and hat */
  avatar: AvatarSpec;
  initial?: { name: string; code: string } | null;
  onSave: (name: string, code: string) => void;
  onClose: () => void;
}

export function PixelEditor({ avatar, initial, onSave, onClose }: Props) {
  const [history, setHistory] = useState<Grid[]>(() => [(initial && decodeGrid(initial.code)) || blankGrid()]);
  const [at, setAt] = useState(0);
  const grid = history[at];
  const [tool, setTool] = useState<Tool>('pencil');
  const [color, setColor] = useState('b');
  const [mirror, setMirror] = useState(true);
  const [name, setName] = useState(initial?.name ?? 'My character');
  const [showGrid, setShowGrid] = useState(true);
  const stroke = useRef<{ last: [number, number]; grid: Grid } | null>(null);
  const [live, setLive] = useState<Grid | null>(null); // grid while a stroke is in progress
  const board = useRef<SVGSVGElement>(null);
  const shown = live ?? grid;

  const body = AVATAR_COLORS[avatar.color] ?? AVATAR_COLORS[0];
  const dark = shade(body, -0.3);
  const light = shade(body, 0.5);
  const colorOf = useMemo(() => (k: string) => paintColor(k, body, dark, light), [body, dark, light]);
  const paths = useMemo(() => gridToPaths(shown, colorOf), [shown, colorOf]);
  const code = encodeGrid(shown);

  const commit = (g: Grid) => {
    if (g === grid) return;
    setHistory((h) => [...h.slice(0, at + 1), g].slice(-80));
    setAt((a) => Math.min(a + 1, 79));
  };
  const undo = () => at > 0 && (setAt(at - 1), sfx.click());
  const redo = () => at < history.length - 1 && (setAt(at + 1), sfx.click());

  const paint = (g: Grid, x: number, y: number) => {
    const key = tool === 'eraser' ? EMPTY : color;
    g = setCell(g, x, y, key);
    if (mirror) g = setCell(g, SIZE - 1 - x, y, key);
    return g;
  };

  const cellAt = (e: { clientX: number; clientY: number }): [number, number] | null => {
    const r = board.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * SIZE);
    const y = Math.floor(((e.clientY - r.top) / r.height) * SIZE);
    return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? null : [x, y];
  };

  const down = (e: PtrEvent) => {
    const c = cellAt(e);
    if (!c) return;
    e.preventDefault();
    const [x, y] = c;
    if (tool === 'picker') {
      const k = grid[y][x];
      if (k !== EMPTY) {
        setColor(k);
        setTool('pencil');
        sfx.blip();
      }
      return;
    }
    if (tool === 'bucket') {
      let g = flood(grid, x, y, color);
      if (mirror) g = flood(g, SIZE - 1 - x, y, color);
      commit(g);
      sfx.click();
      return;
    }
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const g = paint(grid, x, y);
    stroke.current = { last: c, grid: g };
    setLive(g);
  };
  const move = (e: PtrEvent) => {
    const s = stroke.current;
    if (!s) return;
    const c = cellAt(e);
    if (!c || (c[0] === s.last[0] && c[1] === s.last[1])) return;
    let g = s.grid;
    for (const [x, y] of line(s.last[0], s.last[1], c[0], c[1])) g = paint(g, x, y);
    stroke.current = { last: c, grid: g };
    setLive(g);
  };
  const up = () => {
    const s = stroke.current;
    stroke.current = null;
    setLive(null);
    if (s) commit(s.grid);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (!mod) {
        const t = TOOLS.find((x) => x[3].toLowerCase() === e.key.toLowerCase());
        if (t) setTool(t[0]);
        else if (e.key.toLowerCase() === 'm') setMirror((m) => !m);
        else if (e.key === 'Escape') onClose();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const empty = isBlank(grid);
  const preview: AvatarSpec = { ...avatar, px: empty ? undefined : code };

  return createPortal(
    <div className="modal-back pe-back" onClick={onClose}>
      <div className="box panel modal pixel-editor" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Pixel editor">
        <div className="ce-head">
          <h2 className="panel-title pixel">DRAW YOUR CHARACTER</h2>
          <button className="btn ghost square small" onClick={onClose} aria-label="Close">
            <Icon name="close" px={2} />
          </button>
        </div>

        <div className="pe-body">
          <div className="pe-left">
            <div className="pe-tools" role="toolbar" aria-label="Tools">
              {TOOLS.map(([t, icon, label, k]) => (
                <button key={t} className={'pe-tool' + (tool === t ? ' on' : '')} aria-pressed={tool === t} title={`${label} (${k})`} aria-label={label} onClick={() => (sfx.click(), setTool(t))}>
                  <Icon name={icon} px={3} />
                </button>
              ))}
              <span className="pe-sep" />
              <button className={'pe-tool' + (mirror ? ' on' : '')} aria-pressed={mirror} title="Mirror: paint both sides at once (M)" aria-label="Mirror" onClick={() => (sfx.click(), setMirror(!mirror))}>
                <Icon name="mirror" px={3} />
              </button>
              <button className="pe-tool" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={at === 0} onClick={undo}>
                <Icon name="undo" px={3} />
              </button>
              <button className="pe-tool" title="Redo" aria-label="Redo" disabled={at >= history.length - 1} onClick={redo}>
                <Icon name="redo" px={3} />
              </button>
            </div>

            <div className="pe-board-wrap">
              <svg
                ref={board}
                className={'pe-board tool-' + tool + (showGrid ? ' gridded' : '')}
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                shapeRendering="crispEdges"
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={up}
                aria-label="Drawing board, 16 by 16 pixels"
              >
                {paths.map((p, i) => (
                  <path key={i} d={p.d} fill={p.fill} />
                ))}
                {showGrid &&
                  Array.from({ length: SIZE - 1 }, (_, i) => (
                    <g key={i}>
                      <line x1={i + 1} y1={0} x2={i + 1} y2={SIZE} className={i + 1 === SIZE / 2 && mirror ? 'mid' : ''} />
                      <line x1={0} y1={i + 1} x2={SIZE} y2={i + 1} />
                    </g>
                  ))}
              </svg>
            </div>

            <div className="pe-actions">
              {(
                [
                  ['arrowUp', 'Move up', 0, -1],
                  ['arrowDown', 'Move down', 0, 1],
                  ['chevLeft', 'Move left', -1, 0],
                  ['chevRight', 'Move right', 1, 0],
                ] as [IconName, string, number, number][]
              ).map(([icon, label, dx, dy]) => (
                <button key={label} className="pe-tool small" title={label} aria-label={label} onClick={() => commit(shift(grid, dx, dy))}>
                  <Icon name={icon} px={2} />
                </button>
              ))}
              <button className="pe-tool small" title="Flip left/right" aria-label="Flip" onClick={() => commit(grid.map((r) => r.split('').reverse().join('')))}>
                <Icon name="flip" px={2} />
              </button>
              <button className={'pe-tool small' + (showGrid ? ' on' : '')} title="Show grid" aria-label="Show grid" onClick={() => setShowGrid(!showGrid)}>
                #
              </button>
              <button className="pe-tool small" title="Clear everything" aria-label="Clear" disabled={empty} onClick={() => (commit(blankGrid()), sfx.blip())}>
                <Icon name="trash" px={2} />
              </button>
            </div>
          </div>

          <div className="pe-right">
            <div className="field-label">Colour</div>
            <div className="pe-palette" role="radiogroup" aria-label="Paint colour">
              {PAINT_KEYS.map((k, i) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={color === k}
                  aria-label={i < 3 ? ['Your colour, light', 'Your colour', 'Your colour, dark'][i] : `Colour ${k}`}
                  className={'pe-swatch' + (color === k ? ' on' : '') + (i < 3 ? ' yours' : '')}
                  style={{ background: colorOf(k) ?? undefined }}
                  onClick={() => {
                    setColor(k);
                    if (tool === 'eraser' || tool === 'picker') setTool('pencil');
                  }}
                />
              ))}
            </div>
            <p className="small muted pe-tip">The first three follow the colour you pick for your player, so you can recolour your drawing later.</p>

            <div className="pe-preview">
              <div className="pe-preview-big">
                <Avatar spec={preview} size={96} />
              </div>
              <div className="pe-preview-small">
                <Avatar spec={preview} size={34} />
                <Avatar spec={preview} size={22} />
                <span className="small muted">in the game</span>
              </div>
            </div>

            <div className="pe-start">
              <span className="field-label">Start from</span>
              <div className="pe-templates">
                <button className="chip" onClick={() => commit(blankGrid())}>
                  Blank
                </button>
                <button className="chip" onClick={() => commit(AVATAR_SPRITES[avatar.kind]?.grid.slice() ?? blankGrid())}>
                  My {AVATAR_SPRITES[avatar.kind]?.name ?? 'character'}
                </button>
                {[0, 5, 9, 14].map((k) => (
                  <button key={k} className="chip" onClick={() => commit(AVATAR_SPRITES[k].grid.slice())}>
                    {AVATAR_SPRITES[k].name}
                  </button>
                ))}
              </div>
            </div>

            <label className="field-label" htmlFor="pe-name">
              Name
            </label>
            <input id="pe-name" className="field" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />

            <div className="pe-save">
              <button className="btn ghost" onClick={onClose}>
                CANCEL
              </button>
              <button
                className="btn"
                disabled={empty}
                onClick={() => {
                  sfx.lock();
                  onSave(name.trim() || 'My character', encodeGrid(grid));
                }}
              >
                SAVE &amp; USE
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

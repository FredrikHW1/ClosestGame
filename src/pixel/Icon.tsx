import { memo } from 'react';
import { FIXED_COLORS, gridToPaths, ICONS, type IconName } from './sprites';

interface Props {
  name: IconName;
  /** size of one pixel in CSS px */
  px?: number;
  className?: string;
  title?: string;
}

const cache = new Map<string, { d: string; fill: string }[]>();

export const Icon = memo(function Icon({ name, px = 3, className, title }: Props) {
  const grid = ICONS[name];
  let paths = cache.get(name);
  if (!paths) {
    paths = gridToPaths(grid, (k) => (k === '#' ? 'currentColor' : FIXED_COLORS[k] ?? null));
    cache.set(name, paths);
  }
  const w = grid[0].length;
  const h = grid.length;
  return (
    <svg
      className={'icon ' + (className ?? '')}
      viewBox={`0 0 ${w} ${h}`}
      width={w * px}
      height={h * px}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {paths.map((p) => (
        <path key={p.fill} d={p.d} fill={p.fill} />
      ))}
    </svg>
  );
});

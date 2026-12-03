import { memo } from 'react';
import { AVATAR_COLORS } from '../game/constants';
import type { AvatarSpec } from '../game/types';
import { AVATAR_SPRITES, FIXED_COLORS, gridToPaths, HAT_SPRITES, shade } from './sprites';
import { decodeGrid, paintColor, topRow } from './drawing';

const cache = new Map<string, { d: string; fill: string }[]>();

function build(spec: AvatarSpec) {
  const key = `${spec.kind}-${spec.color}-${spec.hat}-${spec.px ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 400) cache.clear();
  const drawn = spec.px ? decodeGrid(spec.px) : null;
  const sprite = drawn ? { grid: drawn, headTop: topRow(drawn) } : (AVATAR_SPRITES[spec.kind] ?? AVATAR_SPRITES[0]);
  const body = AVATAR_COLORS[spec.color] ?? AVATAR_COLORS[0];
  const dark = shade(body, -0.3);
  const light = shade(body, 0.5);
  const colorOf = (k: string) => paintColor(k, body, dark, light);
  let paths = gridToPaths(sprite.grid, colorOf, 0, 4);
  const hat = HAT_SPRITES[spec.hat];
  if (hat && hat.grid.length) {
    // hat's bottom row lands one row below the top of the head
    paths = paths.concat(gridToPaths(hat.grid, (k) => FIXED_COLORS[k] ?? null, 0, sprite.headTop - 1));
  }
  cache.set(key, paths);
  return paths;
}

interface Props {
  spec: AvatarSpec;
  /** width in CSS px; height is 1.25x */
  size?: number;
  className?: string;
  title?: string;
}

export const Avatar = memo(function Avatar({ spec, size = 48, className, title }: Props) {
  const paths = build(spec);
  return (
    <svg
      className={'avatar ' + (className ?? '')}
      viewBox="0 0 16 20"
      width={size}
      height={size * 1.25}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {paths.map((p, i) => (
        <path key={i} d={p.d} fill={p.fill} />
      ))}
    </svg>
  );
});

export const avatarNames = AVATAR_SPRITES.map((s) => s.name);
export const hatNames = HAT_SPRITES.map((h) => h.name);

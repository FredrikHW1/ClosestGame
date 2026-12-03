import { categoryInfo } from '../game/constants';
import { Icon } from '../pixel/Icon';
import type { IconName } from '../pixel/sprites';

/** category badge with its own colour and pixel icon */
export function CatChip({ id, label, big, blurb }: { id: string; label?: string; big?: boolean; blurb?: boolean }) {
  const info = categoryInfo(id, label);
  return (
    <span className={'cat-badge' + (big ? ' big' : '')} style={{ '--cat': info.color } as {}}>
      <span className="cat-badge-main">
        <Icon name={info.icon as IconName} px={big ? 3 : 2} />
        {label ?? info.label}
      </span>
      {blurb && <span className="cat-blurb">{info.blurb}</span>}
    </span>
  );
}

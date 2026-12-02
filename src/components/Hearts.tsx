import { BULLSEYES_FOR_HEART } from '../game/constants';
import { Icon } from '../pixel/Icon';

interface Props {
  hearts: number;
  /** starting hearts: empty slots are drawn up to this number */
  max: number;
  /** hearts lost this round, drawn breaking */
  breaking?: number;
  /** hearts gained this round, drawn popping in */
  gained?: number;
  px?: number;
  className?: string;
}

/** a row of pixel hearts; bonus hearts above the starting number glow green */
export function Hearts({ hearts, max, breaking = 0, gained = 0, px = 2, className }: Props) {
  const label = `${hearts} heart${hearts === 1 ? '' : 's'}`;
  const slots = Math.max(max, hearts + breaking);
  if (slots > 6) {
    return (
      <span className={'hearts compact ' + (className ?? '')} title={label} aria-label={label}>
        <Icon name="heart" px={px} /> <b>×{hearts}</b>
        {gained > 0 && <b className="gain-tag">+{gained}</b>}
      </span>
    );
  }
  return (
    <span className={'hearts ' + (className ?? '')} title={label} aria-label={label}>
      {Array.from({ length: slots }, (_, i) => {
        if (i < hearts) {
          const cls = (i >= max ? 'bonus ' : '') + (i >= hearts - gained ? 'gained' : '');
          return <Icon key={i} name="heart" px={px} className={cls} />;
        }
        if (i < hearts + breaking) return <Icon key={i} name="heartBroken" px={px} className="breaking" />;
        return <Icon key={i} name="heartEmpty" px={px} className="lost" />;
      })}
    </span>
  );
}

/** bullseyes collected toward the next bonus heart */
export function BullseyeMeter({ charge, px = 2, label = false }: { charge: number; px?: number; label?: boolean }) {
  const title = `${charge} of ${BULLSEYES_FOR_HEART} bullseyes toward a bonus heart`;
  return (
    <span className={'meter' + (charge > 0 ? ' charged' : '')} title={title} aria-label={title}>
      <Icon name="target" px={px} />
      <span className="pips">
        {Array.from({ length: BULLSEYES_FOR_HEART }, (_, i) => (
          <i key={i} className={i < charge ? 'on' : ''} />
        ))}
      </span>
      {label && <span className="meter-label">{charge}/{BULLSEYES_FOR_HEART}</span>}
    </span>
  );
}

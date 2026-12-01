import { Icon } from '../pixel/Icon';

interface Props {
  hearts: number;
  max: number;
  /** hearts lost this round, drawn breaking */
  breaking?: number;
  px?: number;
  className?: string;
}

/** a row of pixel hearts; big totals collapse to "heart × n" */
export function Hearts({ hearts, max, breaking = 0, px = 2, className }: Props) {
  const label = `${hearts} of ${max} hearts`;
  if (max > 5) {
    return (
      <span className={'hearts compact ' + (className ?? '')} title={label} aria-label={label}>
        <Icon name="heart" px={px} /> <b>×{hearts}</b>
      </span>
    );
  }
  return (
    <span className={'hearts ' + (className ?? '')} title={label} aria-label={label}>
      {Array.from({ length: max }, (_, i) => {
        if (i < hearts) return <Icon key={i} name="heart" px={px} />;
        if (i < hearts + breaking) return <Icon key={i} name="heartBroken" px={px} className="breaking" />;
        return <Icon key={i} name="heartEmpty" px={px} className="lost" />;
      })}
    </span>
  );
}

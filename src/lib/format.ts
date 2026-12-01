const MULTIPLIERS: Record<string, number> = {
  '': 1,
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mn: 1e6,
  mill: 1e6,
  million: 1e6,
  millions: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
  billions: 1e9,
  t: 1e12,
  tn: 1e12,
  trillion: 1e12,
  quadrillion: 1e15,
  quintillion: 1e18,
};

/**
 * Forgiving number parser for guesses:
 *   "1,500"  "1 500"  "1.5k"  "2 million"  "3bn"  "-89,2"  "4.3e19"  "1.000.000"
 */
export function parseGuess(input: string): number | null {
  let s = input.trim().toLowerCase().replace(/[\s_']/g, '').replace(/[−–]/g, '-');
  if (!s) return null;
  if (s.startsWith('+')) s = s.slice(1);
  if (/^-?\d+(\.\d+)?e[+-]?\d+$/.test(s)) {
    const v = Number(s);
    return Number.isFinite(v) ? v : null;
  }
  const m = s.match(/^(-?[\d.,]+)([a-z]*)$/);
  if (!m || !(m[2] in MULTIPLIERS)) return null;
  let num = m[1];
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(num)) num = num.replace(/,/g, ''); // 1,500,000.5
  else if (/^-?\d{1,3}(\.\d{3}){2,}(,\d+)?$/.test(num)) num = num.replace(/\./g, '').replace(',', '.'); // 1.500.000,5
  else if (/^-?\d*,\d+$/.test(num)) num = num.replace(',', '.'); // decimal comma: 89,2
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(num)) return null;
  const v = Number(num) * MULTIPLIERS[m[2]];
  return Number.isFinite(v) ? v : null;
}

const BIG = [
  [1e21, 'sextillion'],
  [1e18, 'quintillion'],
  [1e15, 'quadrillion'],
] as const;

export function formatNumber(v: number, year = false): string {
  if (!Number.isFinite(v)) return '?';
  if (year) {
    const r = Math.round(v);
    return r < 0 ? `${-r} BC` : String(r);
  }
  const abs = Math.abs(v);
  for (const [n, word] of BIG) {
    if (abs >= n) return `${trim(v / n, 1)} ${word}`;
  }
  const digits = abs === 0 ? 0 : abs < 100 ? 3 : abs < 1000 ? 2 : 0;
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

function trim(v: number, digits: number) {
  return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

/** short labels for the number line axis */
export function compactNumber(v: number, year = false): string {
  if (year) return formatNumber(v, true);
  const abs = Math.abs(v);
  if (abs >= 1e15) return v.toExponential(1).replace('e+', 'e');
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: abs < 10 ? 2 : 1 }).format(v);
}

export function withUnit(v: number, unit: string, year = false) {
  const n = formatNumber(v, year);
  if (!unit) return n;
  if (unit === '%' || unit.startsWith('°')) return `${n} ${unit}`.replace(' %', '%');
  return `${n} ${unit}`;
}

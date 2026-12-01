/*
 * Hand-drawn pixel sprites. Every avatar is a 16x16 grid.
 *
 * Palette keys
 *   .  transparent        k  outline           w  white
 *   b  body (player's colour)   d  body shade   l  body light
 *   p  cheek pink         m  mouth dark        y  yellow
 *   o  orange             r  red               g  light grey
 *   G  dark grey          c  cyan              v  purple
 *   z  lime               q  cream             Q  cream shade
 *   n  brown
 */

export const FIXED_COLORS: Record<string, string> = {
  k: '#141517',
  w: '#ffffff',
  p: '#ff8fb8',
  m: '#4a1426',
  y: '#ffd23f',
  o: '#ff9a3d',
  r: '#ff4d5e',
  g: '#c9d0d6',
  G: '#4b535b',
  c: '#4fe3ff',
  v: '#a77bff',
  z: '#b4ff39',
  q: '#f6ead0',
  Q: '#d8c39a',
  n: '#8a5a3a',
};

export interface AvatarSprite {
  name: string;
  /** first row of the head, used to seat hats */
  headTop: number;
  grid: string[];
}

export const AVATAR_SPRITES: AvatarSprite[] = [
  {
    name: 'Frog',
    headTop: 1,
    grid: [
      '................',
      '..kkkk....kkkk..',
      '.kbbbbk..kbbbbk.',
      '.kbwwbkkkkbwwbk.',
      '.kbwkbbbbbbwkbk.',
      'kbbbbbbbbbbbbbbk',
      'kbbbbbbbbbbbbbbk',
      'kbpbbbbbbbbbbpbk',
      'kbbkbbbbbbbbkbbk',
      'kbbbkkkkkkkkbbbk',
      'kdbbbbbbbbbbbbdk',
      '.kdbbbllllbbbdk.',
      '.kddbllllllbddk.',
      '..kdddkkkkdddk..',
      '.kddk......kddk.',
      '.kkkk......kkkk.',
    ],
  },
  {
    name: 'Ghost',
    headTop: 1,
    grid: [
      '................',
      '.....kkkkkk.....',
      '...kkbbbbbbkk...',
      '..kbbllbbbbbbk..',
      '.kbblbbbbbbbbbk.',
      '.kblbwkbbwkbbbk.',
      '.kbbbkkbbkkbbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kbpbbbbbbbbpbk.',
      '.kbbbbbkkbbbbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kdbbbbbbbbbbdk.',
      '.kddddddddddddk.',
      '.kddkkkddkkkddk.',
      '..kk...kk...kk..',
    ],
  },
  {
    name: 'Duck',
    headTop: 1,
    grid: [
      '................',
      '.....kkkkkk.....',
      '....kllbbbbk....',
      '...klbbbbbbbk...',
      '...kbbbbbbbbk...',
      '...kbwkbbwkbk...',
      '...kbkkbbkkbk...',
      '..kkkkkkkkkkkk..',
      '..kooonoonoook..',
      '...kkooooookk...',
      '..kbbkkkkkkbbk..',
      '.kbbbbbbbbbbbbk.',
      '.kdbbbbllbbbbdk.',
      '.kddbbllllbbddk.',
      '..kddddddddddk..',
      '...kookkkkook...',
    ],
  },
  {
    name: 'Robot',
    headTop: 3,
    grid: [
      '.......kk.......',
      '......krrk......',
      '.......kk.......',
      '..kkkkkkkkkkkk..',
      '..kllllllllllk..',
      '..klkkkkkkkkbk..',
      '..kbkGGGGGGkbk..',
      '.gkbkGcGGcGkbkg.',
      '.gkbkGcGGcGkbkg.',
      '..kbkGGGGGGkbk..',
      '..kbkGccccGkbk..',
      '..kbkkkkkkkkbk..',
      '..kddddddddddk..',
      '...kkkkkkkkkk...',
      '..kkbbbbbbbbkk..',
      '..kbbbbbbbbbbk..',
    ],
  },
  {
    name: 'Monster',
    headTop: 3,
    grid: [
      '................',
      '..kk........kk..',
      '..kwk......kwk..',
      '..kwwkkkkkkwwk..',
      '..kbbbbbbbbbbk..',
      '.kbbbbkkkkbbbbk.',
      '.kbbbkwwwwkbbbk.',
      '.kbbbkwkkwkbbbk.',
      '.kbbbkwkkwkbbbk.',
      '.kbbbbkkkkbbbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kbkkkkkkkkkkbk.',
      '.kbkwmwmmwmwkbk.',
      '.kbkmmmmmmmmkbk.',
      '.kdbkkkkkkkkbdk.',
      '.kkkkkkkkkkkkkk.',
    ],
  },
  {
    name: 'Cat',
    headTop: 3,
    grid: [
      '................',
      '.kk..........kk.',
      '.kbk........kbk.',
      '.kbpk......kpbk.',
      '.kbbpkkkkkkpbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kbbwkbbbbwkbbk.',
      '.kbbkkbbbbkkbbk.',
      '.kbpbbbppbbbpbk.',
      'kkbbbbbkkbbbbbkk',
      '.kbbbbkbbkbbbbk.',
      '.kdbbbbbbbbbbdk.',
      '..kddbbbbbbddk..',
      '...kkddddddkk...',
      '.....kkkkkk.....',
    ],
  },
  {
    name: 'Alien',
    headTop: 3,
    grid: [
      '...kk......kk...',
      '...kyk....kyk...',
      '....kk....kk....',
      '.....kkkkkk.....',
      '...kkbbbbbbkk...',
      '..kbbbbbbbbbbk..',
      '.kbllbbbbbbbbbk.',
      '.kbkkkbbbbkkkbk.',
      '.kbkkwbbbbwkkbk.',
      '.kbbkkbbbbkkbbk.',
      '..kbbbbbbbbbbk..',
      '..kbbbbkkbbbbk..',
      '...kbbbbbbbbk...',
      '....kddddddk....',
      '.....kkkkkk.....',
      '................',
    ],
  },
  {
    name: 'Slime',
    headTop: 2,
    grid: [
      '................',
      '................',
      '......kkkk......',
      '....kkllbbkk....',
      '...klwlbbbbbk...',
      '..kllbbbbbbbbk..',
      '..klbbbbbbbbbk..',
      '.kbbbwkbbwkbbbk.',
      '.kbbbkkbbkkbbbk.',
      '.kbbbbbbbbbbbbk.',
      'kbbpbbkbbkbbpbbk',
      'kbbbbbbkkbbbbbbk',
      'kdbbbbbbbbbbbbdk',
      'kddbbbbbbbbbbddk',
      'kddddddddddddddk',
      '.kkkkkkkkkkkkkk.',
    ],
  },
  {
    name: 'Bunny',
    headTop: 5,
    grid: [
      '...kk......kk...',
      '..kbbk....kbbk..',
      '..kbpk....kpbk..',
      '..kbpk....kpbk..',
      '..kbpk....kpbk..',
      '..kbbkkkkkkbbk..',
      '.kbbbbbbbbbbbbk.',
      '.kbbbbbbbbbbbbk.',
      '.kbbkwbbbbkwbbk.',
      '.kbbkkbbbbkkbbk.',
      '.kbpbbbppbbbpbk.',
      '.kbbbbbkkbbbbbk.',
      '.kbbbbkwwkbbbbk.',
      '..kdbbbkkbbbdk..',
      '...kddddddddk...',
      '....kkkkkkkk....',
    ],
  },
  {
    name: 'Shroom',
    headTop: 1,
    grid: [
      '................',
      '.....kkkkkk.....',
      '...kkbbwwbbkk...',
      '..kbbbwwwwbbbk..',
      '.kbwwbbwwbbbwwk.',
      '.kwwwbbbbbbbwwk.',
      'kbwwbbbbbbbbbbbk',
      'kbbbbbwwbbbbbbbk',
      'kddddddddddddddk',
      '.kkkkkkkkkkkkkk.',
      '...kqqqqqqqqk...',
      '...kqkqqqqkqk...',
      '...kpqqkkqqpk...',
      '...kqqqqqqqqk...',
      '...kQQQQQQQQk...',
      '....kkkkkkkk....',
    ],
  },
];

/** Hats are 16x7 and seat on the avatar's head. */
export const HAT_SPRITES: { name: string; grid: string[] }[] = [
  { name: 'None', grid: [] },
  {
    name: 'Cap',
    grid: [
      '................',
      '................',
      '.....kkkkkk.....',
      '....krrrrrrk....',
      '...krrwrrrrrk...',
      '...krrrrrrrrrkk.',
      '...kkkkkkkkkkkkk',
    ],
  },
  {
    name: 'Party',
    grid: [
      '.......yy.......',
      '......kvvk......',
      '......kvyk......',
      '.....kvyvvk.....',
      '.....kyvvyk.....',
      '....kvvyvvyk....',
      '....kkkkkkkk....',
    ],
  },
  {
    name: 'Bow',
    grid: [
      '................',
      '................',
      '................',
      '...kk......kk...',
      '..kppk....kppk..',
      '..kpppkkkkpppk..',
      '..kppkkrrkkppk..',
    ],
  },
  {
    name: 'Beanie',
    grid: [
      '.......kk.......',
      '......kwwk......',
      '......kwwk......',
      '....kkkkkkkk....',
      '...kccwccwcck...',
      '..kccwccwccwck..',
      '..kvvvvvvvvvvk..',
    ],
  },
  {
    name: 'Top hat',
    grid: [
      '....kkkkkkkk....',
      '....kGGGGGgk....',
      '....kGGGGGgk....',
      '....kGGGGGgk....',
      '....krrrrrrk....',
      '..kkkkkkkkkkkk..',
      '................',
    ],
  },
  {
    name: 'Sprout',
    grid: [
      '......kkk.......',
      '.....kpypk......',
      '......kkk.......',
      '.......zk.......',
      '.....kzzk.......',
      '......kzk.......',
      '.......z........',
    ],
  },
];

/* ---------------------------------------------------------------- icons */
/* '#' draws in currentColor; other keys come from FIXED_COLORS */

export const ICONS = {
  check: [
    '........#',
    '.......##',
    '#.....##.',
    '##...##..',
    '.##.##...',
    '..###....',
    '...#.....',
  ],
  close: ['##...##', '###.###', '.#####.', '..###..', '.#####.', '###.###', '##...##'],
  copy: [
    '#####....',
    '#...#....',
    '#..######',
    '#..#....#',
    '####....#',
    '...#....#',
    '...#....#',
    '...######',
  ],
  lock: ['..###..', '.#...#.', '.#...#.', '#######', '###.###', '###.###', '#######'],
  unlock: ['..###..', '.#...#.', '.#.....', '#######', '###.###', '###.###', '#######'],
  play: ['#.....', '###...', '#####.', '######', '#####.', '###...', '#.....'],
  skip: ['#...#...', '##..##..', '###.###.', '########', '###.###.', '##..##..', '#...#...'],
  soundOn: [
    '...#......',
    '..##..#...',
    '####...#..',
    '####.#.#..',
    '####.#.#..',
    '####...#..',
    '..##..#...',
    '...#......',
  ],
  soundOff: [
    '...#......',
    '..##......',
    '####.#..#.',
    '####..##..',
    '####..##..',
    '####.#..#.',
    '..##......',
    '...#......',
  ],
  user: ['..###..', '.#####.', '.#####.', '..###..', '.......', '.#####.', '#######', '#######'],
  back: ['...#....', '..##....', '.#######', '########', '.#######', '..##....', '...#....'],
  arrowUp: ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..'],
  arrowDown: ['..###..', '..###..', '#######', '.#####.', '..###..', '...#...'],
  dice: [
    '#########',
    '#.......#',
    '#.#...#.#',
    '#.......#',
    '#...#...#',
    '#.......#',
    '#.#...#.#',
    '#.......#',
    '#########',
  ],
  pencil: [
    '......##.',
    '.....#..#',
    '....#..#.',
    '...#..#..',
    '..#..#...',
    '.#..#....',
    '#..#.....',
    '###......',
  ],
  plug: ['..#..#..', '..#..#..', '########', '########', '.######.', '..####..', '...##...', '...##...'],
  replay: [
    '..####.#.',
    '.#....##.',
    '#....###.',
    '#........',
    '#.......#',
    '#.......#',
    '.#.....#.',
    '..#####..',
  ],
  clock: [
    '..#####..',
    '.#.....#.',
    '#...#...#',
    '#...#...#',
    '#...###.#',
    '#.......#',
    '.#.....#.',
    '..#####..',
  ],
  chevLeft: ['...#', '..##', '.##.', '##..', '.##.', '..##', '...#'],
  chevRight: ['#...', '##..', '.##.', '..##', '.##.', '##..', '#...'],
  star: ['....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '.yyy.yyy.', 'yy.....yy'],
  bolt: ['...yyyy', '..yyyy.', '..yyy..', '.yyyy..', 'yyyyyyy', '..yyyy.', '..yyy..', '.yyy...', '.yy....', 'yy.....'],
  target: [
    '..rrrrr..',
    '.rwwwwwr.',
    'rwrrrrrwr',
    'rwrwwwrwr',
    'rwrwrwrwr',
    'rwrwwwrwr',
    'rwrrrrrwr',
    '.rwwwwwr.',
    '..rrrrr..',
  ],
  heart: ['.kkk.kkk.', 'krrrkrrrk', 'krwrrrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
  heartEmpty: ['.kkk.kkk.', 'kGGGkGGGk', 'kGGGGGGGk', 'kGGGGGGGk', '.kGGGGGk.', '..kGGGk..', '...kGk...', '....k....'],
  heartBroken: ['.kkk.kkk.', 'krrrkrrrk', 'krwrkrrrk', 'krrrrkrrk', '.krrkrrk.', '..krrkk..', '...krk...', '....k....'],
  skull: ['..kkkkk..', '.kwwwwwk.', 'kwwwwwwwk', 'kwkkwkkwk', 'kwkkwkkwk', 'kwwwkwwwk', '.kwwwwwk.', '.kwkwkwk.', '..kkkkk..'],
  ghost: ['..kkkk..', '.kwwwwk.', 'kwwwwwwk', 'kwkwwkwk', 'kwwwwwwk', 'kwwwwwwk', 'kwkwwkwk', 'kk.kk.kk'],
  crown: [
    '.k....k....k.',
    'kyk..kyk..kyk',
    'kyyk.kyk.kyyk',
    'kyyykyyykyyyk',
    'kyyyyyyyyyyyk',
    'kyryyycyyyryk',
    'kyyyyyyyyyyyk',
    'koooooooooook',
    'kkkkkkkkkkkkk',
  ],
  trophy: [
    '..kkkkkkkkkk..',
    'kkkywyyyyyykkk',
    'k.kywyyyyyyk.k',
    'k.kywyyyyyok.k',
    '.kkywyyyyyokk.',
    '...kyyyyyok...',
    '....kyyyok....',
    '.....kyok.....',
    '.....kyok.....',
    '.....kyok.....',
    '....kkyokk....',
    '...kyyyyook...',
    '...koooooook..',
    '...kkkkkkkkk..',
  ],
};

export type IconName = keyof typeof ICONS;

/* ----------------------------------------------------------- utilities */

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
export function shade(hex: string, amount: number) {
  const [r, g, b] = hexToRgb(hex);
  if (amount < 0) {
    const f = 1 + amount;
    // shift shadows slightly toward purple for a richer pixel-art palette
    return rgbToHex(r * f + 12 * -amount, g * f, b * f + 30 * -amount);
  }
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
}

/** Converts rows of palette keys into one SVG path per colour (row runs). */
export function gridToPaths(
  rows: string[],
  colorOf: (key: string) => string | null,
  offsetX = 0,
  offsetY = 0,
): { d: string; fill: string }[] {
  const byColor = new Map<string, string[]>();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const key = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === key) end++;
      const fill = key === '.' ? null : colorOf(key);
      if (fill) {
        const list = byColor.get(fill) ?? [];
        list.push(`M${x + offsetX} ${y + offsetY}h${end - x}v1h-${end - x}z`);
        byColor.set(fill, list);
      }
      x = end;
    }
  });
  return [...byColor.entries()].map(([fill, parts]) => ({ fill, d: parts.join('') }));
}

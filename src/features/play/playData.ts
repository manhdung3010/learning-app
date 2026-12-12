/** Kho hình pixel cho khu vui chơi: đồ chơi, phụ kiện, khối, công trình. Mỗi hình là lưới ký tự, '.' là ô trong suốt. */

export interface PixelArtDef {
  id: string;
  name: string;
  rows: readonly string[];
  /** Bảng màu riêng (ghi đè/bổ sung bảng màu chung). */
  palette?: Readonly<Record<string, string>>;
  w: number;
  h: number;
}

export interface AccessoryDef extends PixelArtDef {
  /** Số hàng dưới cùng của phụ kiện chồng lên đầu mèo. */
  dy: number;
}

/** Bảng màu chung. */
export const PALETTE: Readonly<Record<string, string>> = {
  k: '#3b2a20',
  w: '#ffffff',
  r: '#ef4444',
  R: '#b91c1c',
  o: '#fb923c',
  y: '#fde047',
  Y: '#ca8a04',
  g: '#4ade80',
  G: '#15803d',
  b: '#60a5fa',
  B: '#1d4ed8',
  c: '#bae6fd',
  p: '#f472b6',
  P: '#be185d',
  u: '#c084fc',
  U: '#6b21a8',
  n: '#d6a36a',
  N: '#7c4a21',
  s: '#cbd5e1',
  S: '#64748b',
  t: '#fde6b8',
  T: '#e0b277',
};

function def(id: string, name: string, rows: readonly string[], palette?: Record<string, string>): PixelArtDef {
  const w = Math.max(...rows.map((r) => r.length));
  return { id, name, rows: rows.map((r) => r.padEnd(w, '.')), palette, w, h: rows.length };
}

// ───────── Đồ chơi ─────────
export const TOYS: readonly PixelArtDef[] = [
  def('yarn', 'Cuộn len', [
    '...PPPP...',
    '..PppppP..',
    '.PpwppppP.',
    'PppppPpppP',
    'PpPppppPpP',
    'PppPppppPP',
    'PpppPpppPP',
    '.PpppppPP.',
    '..PPPPPP.P',
    '.........P',
  ]),
  def('fish', 'Cá bông', [
    '....BBBB....',
    '..BBbbbbBB.B',
    '.BbbwkbbbBBB',
    'BbbbbbbbbbBB',
    '.BbbbbbbbBBB',
    '..BBbbbbBB.B',
    '....BBBB....',
  ]),
  def('mouse', 'Chuột bông', [
    '.ss.........',
    'sppsssss....',
    '.sssssssss..',
    'ksssssssssSS',
    '.ssssssssss.',
    '..SS..SS....',
  ]),
  def('bell', 'Chuông', [
    '...YY...',
    '..YyyY..',
    '.YywyyY.',
    '.YyyyyY.',
    'YyyyyyyY',
    'YYYYYYYY',
    '...kk...',
  ]),
  def('box', 'Hộp giấy', [
    'NNNNNNNNNNNNNN',
    'NnnnnnnnnnnnnN',
    'NnnnnnnnnnnnnN',
    'NnnnnnNNnnnnnN',
    'NnnnnnNNnnnnnN',
    'NnnnnnNNnnnnnN',
    'NnnnnnnnnnnnnN',
    'NNNNNNNNNNNNNN',
  ]),
];

// ───────── Phụ kiện (đội lên đầu mèo) ─────────
function acc(id: string, name: string, dy: number, rows: readonly string[]): AccessoryDef {
  return { ...def(id, name, rows), dy };
}
export const ACCESSORIES: readonly AccessoryDef[] = [
  acc('party', 'Mũ sinh nhật', 1, [
    '...y...',
    '...r...',
    '..rrr..',
    '..rwr..',
    '.rrrrr.',
    '.rwrrw.',
    'RRRRRRR',
  ]),
  acc('crown', 'Vương miện', 1, [
    'Y...Y...Y',
    'YY.YYY.YY',
    'YyyyyyyyY',
    'YyrYyYrYy',
    'YYYYYYYYY',
  ]),
  acc('bow', 'Nơ', 2, [
    'pp.....pp',
    'pPpp.ppPp',
    'pPPPpPPPp',
    'pPpp.ppPp',
    'pp.....pp',
  ]),
  acc('flower', 'Bông hoa', 3, [
    '.ppp.',
    'ppypp',
    'pyyyp',
    'ppypp',
    '.ppp.',
  ]),
  acc('wizard', 'Mũ phù thủy', 1, [
    '....u....',
    '...uuu...',
    '...uYu...',
    '..uuuuu..',
    '..uuuuu..',
    '.uuuYuuu.',
    '.uuuuuuu.',
    'UUUUUUUUU',
  ]),
];

// ───────── Khối ─────────
const TONES: Record<string, [string, string, string]> = {
  red: ['#ef4444', '#fca5a5', '#991b1b'],
  orange: ['#fb923c', '#fed7aa', '#c2410c'],
  yellow: ['#facc15', '#fef08a', '#a16207'],
  green: ['#4ade80', '#bbf7d0', '#15803d'],
  blue: ['#60a5fa', '#bfdbfe', '#1d4ed8'],
  purple: ['#c084fc', '#e9d5ff', '#6b21a8'],
  wood: ['#d6a36a', '#efd2a8', '#7c4a21'],
};
const TONE_NAMES: Record<string, string> = {
  red: 'đỏ',
  orange: 'cam',
  yellow: 'vàng',
  green: 'xanh lá',
  blue: 'xanh dương',
  purple: 'tím',
  wood: 'gỗ',
};

/** Khối chữ nhật w×h có viền sẫm (d), mặt chính (m) và gờ sáng (l). */
function block(id: string, name: string, tone: string, w: number, h: number, shape: 'rect' | 'tri' = 'rect'): PixelArtDef {
  const [m, l, d] = TONES[tone];
  const rows: string[] = [];
  for (let y = 0; y < h; y += 1) {
    let row = '';
    for (let x = 0; x < w; x += 1) {
      if (shape === 'tri') {
        const half = w / 2;
        const lo = Math.round(half - 1 - (y * (half - 1)) / (h - 1));
        const hi = w - 1 - lo;
        if (x < lo || x > hi) row += '.';
        else row += y === h - 1 || x === lo || x === hi ? 'd' : y === 1 ? 'l' : 'm';
      } else {
        const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
        row += edge ? 'd' : x === 1 || y === 1 ? 'l' : 'm';
      }
    }
    rows.push(row);
  }
  return def(id, name, rows, { m, l, d });
}

export const BLOCKS: readonly PixelArtDef[] = [
  ...(['red', 'orange', 'yellow', 'green', 'blue', 'purple'] as const).map((t) =>
    block(`cube-${t}`, `Khối vuông ${TONE_NAMES[t]}`, t, 8, 8),
  ),
  block('plank', 'Thanh gỗ dài', 'wood', 16, 4),
  block('column', 'Cột gỗ', 'wood', 4, 12),
  block('roof', 'Mái tam giác', 'red', 12, 6, 'tri'),
];

// ───────── Công trình ─────────
export const BUILDINGS: readonly PixelArtDef[] = [
  def('house', 'Ngôi nhà', [
    '......rrrr......',
    '....rrrrrrrr....',
    '..rrrrrrrrrrrr..',
    '.rrrrrrrrrrrrrr.',
    'RRRRRRRRRRRRRRRR',
    '..tttttttttttt..',
    '..tccttttttcct..',
    '..tccttkkttcct..',
    '..ttttkkkkttt...',
    '..tttttkkttttt..',
    '..TTTTTkkTTTTT..',
  ]),
  def('cattree', 'Cột cào mèo', [
    '..nnnnnnnn..',
    '..NNNNNNNN..',
    '.....NN.....',
    '.....nN.....',
    '.nnnnnnnnnn.',
    '.NNNNNNNNNN.',
    '.....nN.....',
    '.....nN.....',
    '..nnnnnnnn..',
    '..NNNNNNNN..',
    '.....nN.....',
    '.....nN.....',
    'nnnnnnnnnnnn',
    'NNNNNNNNNNNN',
  ]),
  def('tower', 'Tháp canh', [
    'S.S.S..S.S.S',
    'SSSSSSSSSSSS',
    '.SsssssssssS',
    '.SsccssccssS',
    '.SssssssssS.',
    '.SsssssssSS.',
    '.SsssskksSS.',
    '.SsssskksSS.',
    '.SSSSSSSSSS.',
  ]),
  def('tree', 'Cái cây', [
    '....gggg....',
    '..gggggggg..',
    '.gggGgggggg.',
    '.gggggggGgg.',
    'gggggggggggg',
    'ggGgggggggGg',
    'gggggggGgggg',
    '.gggggggggg.',
    '..gggGgggg..',
    '....NnN.....',
    '....NnN.....',
    '....NnN.....',
  ]),
  def('tent', 'Lều', [
    '.......oo.......',
    '......oooo......',
    '.....oowwoo.....',
    '....ooowwooo....',
    '...oooowwoooo...',
    '..ooooowwooooo..',
    '.oooooowwoooooo.',
    'oooooookkooooooo',
    'ooooooookkoooooo',
  ]),
];

export type ItemKind = 'toy' | 'block' | 'building';

const CATALOG: Record<ItemKind, readonly PixelArtDef[]> = { toy: TOYS, block: BLOCKS, building: BUILDINGS };

export function artOf(kind: ItemKind, id: string): PixelArtDef | undefined {
  return CATALOG[kind].find((a) => a.id === id);
}

export function accessoryOf(id: string | null): AccessoryDef | undefined {
  return id ? ACCESSORIES.find((a) => a.id === id) : undefined;
}

export const CAT_NAMES: Record<number, string> = {
  1: 'Mèo Cam',
  2: 'Mèo Đen',
  3: 'Mèo Xám',
  4: 'Mèo Kem',
  5: 'Mèo Tuyết',
  6: 'Mèo Mây',
};



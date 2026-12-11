export const MASCOT_STATES = ['greet', 'correct', 'wrong', 'goal', 'sleepy'] as const;
export type MascotState = (typeof MASCOT_STATES)[number];

export type MascotAssetMap = Record<MascotState, string[]>;

export const MASCOT_LINES: Record<MascotState, readonly string[]> = {
  greet: [
    'Chào bạn! Hôm nay làm vài câu khởi động nhé!',
    'Sẵn sàng chinh phục bộ đề chưa nào?',
    'Mỗi ngày một ít, kiến thức tự khắc dính chặt!',
  ],
  correct: [
    'Chuẩn không cần chỉnh! Tiếp đà nhé!',
    'Đỉnh quá, nhớ bài cực chắc luôn!',
    'Bắn trúng hồng tâm rồi đó!',
  ],
  wrong: [
    'Úi, suýt chút nữa! Đọc nhanh giải thích là nhớ ngay.',
    'Sai một lần để thi thật không bao giờ vấp nữa!',
    'Không sao đâu, câu này sẽ vào lịch ôn sớm cho bạn.',
  ],
  goal: [
    'Hoan hô! Bạn đã cán mốc mục tiêu rồi!',
    'Vỗ tay cực mạnh cho sự bền bỉ hôm nay!',
    'Tuyệt vời ông mặt trời! Giữ vững phong độ nhé!',
  ],
  sleepy: [
    'Khò khò… lâu rồi chưa thấy bạn ghé ôn bài đó!',
    'Dậy làm 5 câu cho nóng máy lại nào!',
    'Bộ đề nhớ bạn lắm rồi, mở ra ôn chút xíu nha!',
  ],
};

export const MASCOT_ALT: Record<MascotState, string> = {
  greet: 'Linh vật đang vẫy tay chào',
  correct: 'Linh vật đang nhảy mừng trả lời đúng',
  wrong: 'Linh vật đang ôm đầu khích lệ thử lại',
  goal: 'Linh vật đang vỗ tay chúc mừng hoàn thành mục tiêu',
  sleepy: 'Linh vật đang ngủ gật nhắc quay lại ôn bài',
};

export function emptyMascotAssets(): MascotAssetMap {
  return { greet: [], correct: [], wrong: [], goal: [], sleepy: [] };
}

export function groupAssetUrls(globMap: Record<string, string>, folder: string): MascotAssetMap {
  const out = emptyMascotAssets();
  const valid = new Set<string>(MASCOT_STATES);
  const re = new RegExp(`assets/${folder}/([^/]+)/`, 'i');
  for (const [path, url] of Object.entries(globMap)) {
    const state = path.match(re)?.[1]?.toLowerCase();
    if (state && valid.has(state)) {
      out[state as MascotState].push(url);
    }
  }
  for (const state of MASCOT_STATES) out[state].sort();
  return out;
}

export function groupMascotUrls(globMap: Record<string, string>): MascotAssetMap {
  return groupAssetUrls(globMap, 'mascot');
}

export function groupCatUrls(globMap: Record<string, string>): MascotAssetMap {
  return groupAssetUrls(globMap, 'cat');
}

export function pickMascotAsset(
  grouped: MascotAssetMap,
  state: MascotState,
  rng: () => number = Math.random,
): string | null {
  const list = grouped[state];
  if (!list || list.length === 0) return null;
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[idx] ?? null;
}

export function pickMascotLine(state: MascotState, rng: () => number = Math.random): string {
  const list = MASCOT_LINES[state];
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[idx]!;
}

export const GREETING_LINES = {
  morning: [
    'Chào buổi sáng! Khởi động vài câu cho tỉnh táo nào!',
    'Sáng sớm đầu óc sáng nhất, học một chút nha!',
  ],
  afternoon: [
    'Chiều rồi! Ôn vài câu rồi mới được ăn bánh nha!',
    'Giờ này học là hết sảy luôn đó!',
  ],
  evening: [
    'Tối rồi! Chốt vài câu cuối rồi đi ngủ ngon nhé!',
    'Làm thêm chút xíu thôi, mai nhớ bài liền!',
  ],
  streak3: [
    'Đã 3 ngày liền rồi! Đà này mà giữ thì đỉnh lắm!',
    'Chuỗi ngày đang dài ra, đừng để đứt nha!',
  ],
  streak7: [
    'Cả tuần liền luôn! Bạn bền bỉ thật sự đó!',
    'Từ 7 ngày trở lên là chuyên nghiệp rồi nha!',
  ],
} as const;

/** Chọn câu chào: ưu tiên mốc chuỗi ngày (≥7, ≥3), nếu không thì theo khung giờ. */
export function pickGreetingLine(
  now: Date,
  streak: number,
  rng: () => number = Math.random,
): string {
  const hour = now.getHours();
  const pool: readonly string[] =
    streak >= 7
      ? GREETING_LINES.streak7
      : streak >= 3
        ? GREETING_LINES.streak3
        : hour < 11
          ? GREETING_LINES.morning
          : hour < 18
            ? GREETING_LINES.afternoon
            : GREETING_LINES.evening;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx]!;
}

export type CastKind = 'shin' | 'cat' | 'guest';
export type CastMember = { kind: CastKind; src: string | null };

/** Các bố cục có trọng số; rng = 0 luôn rơi vào bố cục đầu tiên còn dùng được (cặp Shin + mèo). */
const CAST_LAYOUTS: ReadonlyArray<{ weight: number; kinds: readonly CastKind[] }> = [
  { weight: 30, kinds: ['shin', 'cat'] },
  { weight: 12, kinds: ['cat', 'shin'] },
  { weight: 10, kinds: ['shin'] },
  { weight: 10, kinds: ['cat'] },
  { weight: 14, kinds: ['shin', 'cat', 'cat'] },
  { weight: 10, kinds: ['cat', 'shin', 'cat'] },
  { weight: 8, kinds: ['shin', 'guest'] },
  { weight: 6, kinds: ['shin', 'cat', 'guest'] },
];

function pickFrom(list: readonly string[], used: Set<string>, rng: () => number): string | null {
  const free = list.filter((u) => !used.has(u));
  if (free.length === 0) return null;
  const idx = Math.min(free.length - 1, Math.max(0, Math.floor(rng() * free.length)));
  const src = free[idx] ?? null;
  if (src) used.add(src);
  return src;
}

/**
 * Chọn "dàn nhân vật" cho linh vật: Shin, mèo và thỉnh thoảng một khách mời (hình trang trí),
 * xếp theo bố cục ngẫu nhiên; không lặp một ảnh hai lần. Không có ảnh Shin thì `src` là null (vẽ SVG gốc).
 */
export function pickCast({
  shin,
  cats,
  guests,
  catEnabled,
  rng = Math.random,
}: {
  shin: readonly string[];
  cats: readonly string[];
  guests: readonly string[];
  catEnabled: boolean;
  rng?: () => number;
}): CastMember[] {
  const usable = CAST_LAYOUTS.filter((l) => {
    const catCount = l.kinds.filter((k) => k === 'cat').length;
    if (catCount > 0 && (!catEnabled || cats.length < catCount)) return false;
    if (l.kinds.includes('guest') && guests.length === 0) return false;
    return true;
  });
  const total = usable.reduce((s, l) => s + l.weight, 0);
  let r = Math.min(0.999999, Math.max(0, rng())) * total;
  let layout = usable[0]!;
  for (const l of usable) {
    if (r < l.weight) {
      layout = l;
      break;
    }
    r -= l.weight;
  }
  const used = new Set<string>();
  return layout.kinds.map((kind): CastMember => {
    const pool = kind === 'shin' ? shin : kind === 'cat' ? cats : guests;
    return { kind, src: pickFrom(pool, used, rng) };
  });
}

/** Trạng thái linh vật theo kết quả: >= 80% mừng, >= 50% vui, còn lại buồn; không có câu nào thì chào. */
export function moodForScore(score: number, total: number): MascotState {
  if (!(total > 0)) return 'greet';
  const pct = score / total;
  return pct >= 0.8 ? 'goal' : pct >= 0.5 ? 'correct' : 'wrong';
}

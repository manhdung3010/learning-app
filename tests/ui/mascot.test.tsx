// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { AppDataProvider } from '../../src/app/AppData';
import { QuizDB } from '../../src/storage/db';
import { updateSettings } from '../../src/storage/repo';
import { GREETING_LINES, MASCOT_ALT, groupCatUrls, groupMascotUrls, pickGreetingLine, pickMascotAsset, pickMascotLine } from '../../src/ui/mascotAssets';
import { Mascot } from '../../src/ui/Mascot';

describe('mascotAssets', () => {
  it('gom đường dẫn theo đúng 5 trạng thái và bỏ qua đường dẫn lạ', () => {
    const grouped = groupMascotUrls({
      '/assets/mascot/correct/jump1.gif': '/a1.gif',
      '/assets/mascot/correct/jump2.png': '/a2.png',
      '/assets/mascot/wrong/oops.webp': '/w1.webp',
      '/assets/mascot/unknown/x.png': '/bad.png',
    });
    expect(grouped.correct).toEqual(['/a1.gif', '/a2.png']);
    expect(grouped.wrong).toEqual(['/w1.webp']);
    expect(grouped.greet).toEqual([]);
  });

  it('chọn ngẫu nhiên ảnh theo rng và trả null khi thư mục trống', () => {
    const grouped = groupMascotUrls({
      '/assets/mascot/goal/c1.png': '/c1.png',
      '/assets/mascot/goal/c2.gif': '/c2.gif',
    });
    expect(pickMascotAsset(grouped, 'goal', () => 0)).toBe('/c1.png');
    expect(pickMascotAsset(grouped, 'goal', () => 0.99)).toBe('/c2.gif');
    expect(pickMascotAsset(grouped, 'sleepy', () => 0.5)).toBeNull();
  });

  it('trả về lời thoại tiếng Việt cho cả 5 trạng thái', () => {
    for (const s of ['greet', 'correct', 'wrong', 'goal', 'sleepy'] as const) {
      expect(pickMascotLine(s, () => 0).length).toBeGreaterThan(5);
    }
  });

  it('gom ảnh mèo theo thư mục assets/cat và không lẫn với ảnh Shin', () => {
    const cats = groupCatUrls({
      '/assets/cat/greet/hi.gif': '/c1.gif',
      '/assets/cat/sleepy/zzz.webp': '/c2.webp',
      '/assets/cat/unknown/x.png': '/bad.png',
      '/assets/mascot/greet/shin.gif': '/shin.gif',
    });
    expect(cats.greet).toEqual(['/c1.gif']);
    expect(cats.sleepy).toEqual(['/c2.webp']);
    expect(cats.correct).toEqual([]);
    expect(groupMascotUrls({ '/assets/cat/greet/hi.gif': '/c1.gif' }).greet).toEqual([]);
  });
});

describe('Mascot component', () => {
  it('hiển thị nhân vật SVG gốc kèm lời thoại khi chưa có ảnh tuỳ biến', () => {
    const { container } = render(
      <Mascot state="correct" message="Quá đỉnh!" showCat={false} guestAssets={[]} assets={{ greet: [], correct: [], wrong: [], goal: [], sleepy: [] }} />,
    );
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Quá đỉnh!')).toBeTruthy();
  });

  it('dùng ảnh tuỳ biến với rounded-2xl object-contain khi thư mục trạng thái có ảnh', () => {
    render(
      <Mascot
        state="wrong"
        assets={{ greet: [], correct: [], wrong: ['/custom/oops.gif'], goal: [], sleepy: [] }}
        rng={() => 0}
      />,
    );
    const img = screen.getByRole('img', { name: /Linh vật/ });
    expect(img.getAttribute('src')).toBe('/custom/oops.gif');
    expect(img.className).toContain('rounded-2xl');
    expect(img.className).toContain('object-contain');
    expect(img.className).not.toContain('rounded-full');
  });
});

const EMPTY = { greet: [], correct: [], wrong: [], goal: [], sleepy: [] };

describe('Mascot cặp Shin + mèo', () => {
  const shinWrong = { ...EMPTY, wrong: ['/shin/oops.gif'] };
  const catWrong = { ...EMPTY, wrong: ['/cat/sad.gif'] };

  it('hiện Shin và mèo cùng trạng thái, ảnh mèo là trang trí (alt rỗng)', () => {
    const { container } = render(
      <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} rng={() => 0} />,
    );
    const imgs = [...container.querySelectorAll('img')];
    expect(imgs.map((i) => i.getAttribute('src'))).toEqual(['/shin/oops.gif', '/cat/sad.gif']);
    expect(imgs[1]!.getAttribute('alt')).toBe('');
    expect(imgs[1]!.className).toContain('rounded-2xl');
    expect(imgs[1]!.className).toContain('object-contain');
    expect(screen.getAllByRole('img', { name: /Linh vật/ })).toHaveLength(1);
  });

  it('không có ảnh mèo cho trạng thái thì chỉ hiện Shin', () => {
    const { container } = render(
      <Mascot state="wrong" assets={shinWrong} catAssets={EMPTY} rng={() => 0} />,
    );
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });

  it('showCat=false thì ẩn mèo dù có ảnh', () => {
    const { container } = render(
      <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} showCat={false} rng={() => 0} />,
    );
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });

  it('mặc định theo cài đặt showCat trong AppData', async () => {
    const db = new QuizDB('mascot-cat-setting');
    try {
      await updateSettings(db, { showCat: false });
      const { container } = render(
        <AppDataProvider db={db}>
          <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} rng={() => 0} />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(1));
    } finally {
      await db.delete();
    }
  });

  it('showCat=true trong AppData thì hiện cả Shin và mèo sau khi tải xong', async () => {
    const db = new QuizDB('mascot-cat-setting-on');
    try {
      await updateSettings(db, { showCat: true });
      const { container } = render(
        <AppDataProvider db={db}>
          <Mascot state="wrong" assets={shinWrong} catAssets={catWrong} rng={() => 0} />
        </AppDataProvider>,
      );
      await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(2));
    } finally {
      await db.delete();
    }
  });
});

describe('pickGreetingLine', () => {
  const at = (h: number) => new Date(2026, 11, 11, h, 0, 0);

  it('chọn câu theo khung giờ khi chưa có chuỗi ngày dài', () => {
    expect(GREETING_LINES.morning).toContain(pickGreetingLine(at(8), 0, () => 0));
    expect(GREETING_LINES.afternoon).toContain(pickGreetingLine(at(14), 1, () => 0));
    expect(GREETING_LINES.evening).toContain(pickGreetingLine(at(21), 2, () => 0));
  });

  it('đổi khung giờ đúng tại 11h và 18h', () => {
    expect(GREETING_LINES.morning).toContain(pickGreetingLine(at(10), 0, () => 0));
    expect(GREETING_LINES.afternoon).toContain(pickGreetingLine(at(11), 0, () => 0));
    expect(GREETING_LINES.afternoon).toContain(pickGreetingLine(at(17), 0, () => 0));
    expect(GREETING_LINES.evening).toContain(pickGreetingLine(at(18), 0, () => 0));
  });

  it('ưu tiên câu theo mốc chuỗi 3 và 7 ngày', () => {
    expect(GREETING_LINES.streak3).toContain(pickGreetingLine(at(8), 3, () => 0));
    expect(GREETING_LINES.streak3).toContain(pickGreetingLine(at(8), 6, () => 0));
    expect(GREETING_LINES.streak7).toContain(pickGreetingLine(at(8), 7, () => 0));
    expect(GREETING_LINES.streak7).toContain(pickGreetingLine(at(20), 30, () => 0));
  });

  it('mọi tập câu đều có 2–3 câu tiếng Việt không rỗng', () => {
    for (const list of Object.values(GREETING_LINES)) {
      expect(list.length).toBeGreaterThanOrEqual(2);
      for (const line of list) expect(line.trim().length).toBeGreaterThan(5);
    }
  });
});

describe('Mascot dàn nhân vật đa dạng', () => {
  const cats = { greet: ['/c/a.gif', '/c/b.gif'], correct: [], wrong: [], goal: [], sleepy: [] };
  const shin = { greet: ['/s/a.gif'], correct: [], wrong: [], goal: [], sleepy: [] };

  it('bố cục chỉ có mèo vẫn có một ảnh mang tên trợ năng của linh vật', () => {
    // rng 0.65 rơi vào bố cục "cat" (trọng số 30+12+10 trước đó, tổng 86)
    const { container } = render(
      <Mascot state="greet" assets={shin} catAssets={cats} guestAssets={[]} rng={() => 0.65} />,
    );
    const imgs = [...container.querySelectorAll('img')];
    expect(imgs.some((i) => i.getAttribute('alt') === MASCOT_ALT.greet)).toBe(true);
  });

  it('có thể hiện khách mời cạnh Shin', () => {
    const { container } = render(
      <Mascot state="greet" assets={shin} catAssets={{ ...cats, greet: [] }} guestAssets={['/d/a.gif']} rng={() => 0.9} />,
    );
    expect([...container.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toContain('/d/a.gif');
  });
});

describe('Mascot tự đổi bố cục định kỳ', () => {
  const mk = (n: number) => Array.from({ length: n }, (_, i) => `/c/${i}.gif`);
  const shin = { greet: ['/s/a.gif'], correct: [], wrong: [], goal: [], sleepy: [] };
  const cats = { greet: mk(4), correct: [], wrong: [], goal: [], sleepy: [] };

  it('đổi dàn nhân vật sau mỗi chu kỳ, nhưng giữ nguyên lời thoại', () => {
    vi.useFakeTimers();
    try {
      let phase = 0;
      const rng = () => (phase === 0 ? 0 : 0.99);
      const { container } = render(
        <Mascot state="greet" message="Xin chào" assets={shin} catAssets={cats} guestAssets={[]} rng={rng} rotateMs={1000} />,
      );
      const srcs = () => [...container.querySelectorAll('img')].map((i) => i.getAttribute('src')).join(',');
      const first = srcs();
      phase = 1;
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(srcs()).not.toBe(first);
      expect(screen.getByText('Xin chào')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('rotateMs = 0 thì không đổi', () => {
    vi.useFakeTimers();
    try {
      let phase = 0;
      const rng = () => (phase === 0 ? 0 : 0.99);
      const { container } = render(
        <Mascot state="greet" assets={shin} catAssets={cats} guestAssets={[]} rng={rng} rotateMs={0} />,
      );
      const first = container.innerHTML;
      phase = 1;
      act(() => {
        vi.advanceTimersByTime(60000);
      });
      expect(container.innerHTML).toBe(first);
    } finally {
      vi.useRealTimers();
    }
  });

  it('tôn trọng giảm chuyển động: không tự đổi', () => {
    vi.useFakeTimers();
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      let phase = 0;
      const rng = () => (phase === 0 ? 0 : 0.99);
      const { container } = render(
        <Mascot state="greet" assets={shin} catAssets={cats} guestAssets={[]} rng={rng} rotateMs={1000} />,
      );
      const first = container.innerHTML;
      phase = 1;
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(container.innerHTML).toBe(first);
    } finally {
      window.matchMedia = original;
      vi.useRealTimers();
    }
  });
});

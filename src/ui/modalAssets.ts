/** Chọn ảnh cho hộp thoại theo từ khóa trong tên file (vd. "sorry" khớp `shin-sorry.gif`). */
export function pickModalArt(
  urls: readonly string[],
  keyword: string,
  rng: () => number = Math.random,
): string | null {
  const key = keyword.trim().toLowerCase();
  if (!key) return null;
  const matches = urls.filter((u) => {
    const name = (u.split('/').pop() ?? '').toLowerCase();
    return name.includes(key);
  });
  if (matches.length === 0) return null;
  const idx = Math.min(matches.length - 1, Math.max(0, Math.floor(rng() * matches.length)));
  return matches[idx] ?? null;
}

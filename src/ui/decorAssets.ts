export function pickDecorAsset(
  urls: readonly string[],
  rng: () => number = Math.random,
): string | null {
  if (urls.length === 0) return null;
  const idx = Math.min(urls.length - 1, Math.max(0, Math.floor(rng() * urls.length)));
  return urls[idx] ?? null;
}

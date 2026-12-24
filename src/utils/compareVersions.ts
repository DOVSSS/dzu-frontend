/** Сравнивает версии вида 1.0.10 и 1.0.2 по числовым частям. */
export function isVersionLower(current: string, minimum: string): boolean {
  const parse = (value: string) =>
    value
      .trim()
      .split('.')
      .map((part) => {
        const n = parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });

  const a = parse(current);
  const b = parse(minimum);
  const len = Math.max(a.length, b.length);

  for (let i = 0; i < len; i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left < right) return true;
    if (left > right) return false;
  }

  return false;
}

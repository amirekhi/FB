/** Nice axis ticks for infographic charts (0 → max). */
export function niceInfographicTicks(maxValue: number, targetCount = 5): number[] {
  const max = Math.max(0, maxValue);
  if (max === 0) return [0, 1];

  const rough = max / Math.max(1, targetCount - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  let niceResidual = 1;
  if (residual > 5) niceResidual = 10;
  else if (residual > 2) niceResidual = 5;
  else if (residual > 1) niceResidual = 2;

  const step = niceResidual * magnitude;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= end + step * 0.001; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return ticks;
}

export function parseInfographicNumeric(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/,/g, '');
    if (!cleaned) return undefined;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

/** Allocation slider value + redistribute helpers (ratios sum to 1). */

export const ALLOCATION_SLIDER_DEFAULT_COLORS = [
  '#3b5bdb',
  '#2f9e44',
  '#e67700',
  '#9c36b5',
  '#0c8599',
  '#c92a2a',
  '#5c7cfa',
  '#12b886',
  '#f59f00',
  '#be4bdb',
] as const;

export interface AllocationSliderItem {
  id: string;
  label: string;
  /** Share of total in [0, 1]. All unlocked+locked ratios should sum to ~1. */
  ratio: number;
  /** total * ratio (derived; kept for JSON consumers). */
  amount: number;
  locked: boolean;
  color?: string;
  icon?: string;
}

export interface AllocationSliderValue {
  total: number;
  items: AllocationSliderItem[];
  /** Parameter group / target schema id that seeded the items (optional). */
  sourceId?: string;
  sourceType?: 'parameter-group' | 'target-schema' | 'options' | 'custom';
}

export interface AllocationOptionSeed {
  id: string;
  label: string;
  color?: string;
  icon?: string;
}

export const ALLOCATION_RATIO_EPSILON = 1e-6;
export const ALLOCATION_MIN_RATIO = 0.01;

function roundAmount(total: number, ratio: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(ratio)) return 0;
  return Math.round(total * ratio * 100) / 100;
}

function clampRatio(ratio: number, minRatio: number): number {
  if (!Number.isFinite(ratio)) return minRatio;
  return Math.max(minRatio, Math.min(1, ratio));
}

/** Normalize ratios so they sum to 1 while preserving locked shares when possible. */
export function normalizeAllocationRatios(
  items: AllocationSliderItem[],
  minRatio = ALLOCATION_MIN_RATIO,
): AllocationSliderItem[] {
  if (items.length === 0) return [];

  const locked = items.filter((i) => i.locked);
  const unlocked = items.filter((i) => !i.locked);
  const lockedSum = locked.reduce((sum, i) => sum + Math.max(0, i.ratio), 0);
  const remaining = Math.max(0, 1 - lockedSum);

  if (unlocked.length === 0) {
    // All locked — scale locked ratios to sum to 1.
    const scale = lockedSum > 0 ? 1 / lockedSum : 0;
    return items.map((item) => ({
      ...item,
      ratio: lockedSum > 0 ? item.ratio * scale : 1 / items.length,
    }));
  }

  const unlockedSum = unlocked.reduce((sum, i) => sum + Math.max(0, i.ratio), 0);
  const minNeeded = unlocked.length * minRatio;

  if (remaining < minNeeded - ALLOCATION_RATIO_EPSILON) {
    // Not enough room for mins; give unlocked equal share of remaining.
    const each = remaining / unlocked.length;
    return items.map((item) =>
      item.locked
        ? item
        : { ...item, ratio: each },
    );
  }

  if (unlockedSum <= ALLOCATION_RATIO_EPSILON) {
    const each = remaining / unlocked.length;
    return items.map((item) =>
      item.locked ? item : { ...item, ratio: each },
    );
  }

  const scale = remaining / unlockedSum;
  return items.map((item) =>
    item.locked
      ? item
      : { ...item, ratio: clampRatio(item.ratio * scale, 0) },
  );
}

export function withAmounts(
  items: AllocationSliderItem[],
  total: number,
): AllocationSliderItem[] {
  const safeTotal = Number.isFinite(total) ? Math.max(0, total) : 0;
  return items.map((item) => ({
    ...item,
    amount: roundAmount(safeTotal, item.ratio),
  }));
}

export function equalSplitItems(
  seeds: AllocationOptionSeed[],
  total: number,
  minRatio = ALLOCATION_MIN_RATIO,
): AllocationSliderItem[] {
  if (seeds.length === 0) return [];
  const raw = 1 / seeds.length;
  const ratio = Math.max(minRatio, raw);
  // Last item absorbs rounding so sum === 1
  const items: AllocationSliderItem[] = seeds.map((seed, index) => {
    const color =
      seed.color?.trim() ||
      ALLOCATION_SLIDER_DEFAULT_COLORS[index % ALLOCATION_SLIDER_DEFAULT_COLORS.length];
    return {
      id: seed.id,
      label: seed.label,
      ratio: index < seeds.length - 1 ? ratio : 0,
      amount: 0,
      locked: false,
      color,
      icon: seed.icon,
    };
  });
  let used = 0;
  for (let i = 0; i < items.length - 1; i += 1) {
    used += items[i].ratio;
  }
  items[items.length - 1].ratio = Math.max(0, 1 - used);
  return withAmounts(items, total);
}

/** Merge catalog options with a previous allocation value (preserve lock/ratio by id). */
export function syncAllocationItems(
  seeds: AllocationOptionSeed[],
  previous: AllocationSliderItem[] | undefined,
  total: number,
  minRatio = ALLOCATION_MIN_RATIO,
): AllocationSliderItem[] {
  if (seeds.length === 0) return [];

  const prevById = new Map((previous ?? []).map((item) => [item.id, item]));
  const known = seeds.filter((s) => prevById.has(s.id));
  const added = seeds.filter((s) => !prevById.has(s.id));

  if (known.length === 0) {
    return equalSplitItems(seeds, total, minRatio);
  }

  const carried: AllocationSliderItem[] = known.map((seed, index) => {
    const prev = prevById.get(seed.id)!;
    const color =
      seed.color?.trim() ||
      prev.color ||
      ALLOCATION_SLIDER_DEFAULT_COLORS[index % ALLOCATION_SLIDER_DEFAULT_COLORS.length];
    return {
      id: seed.id,
      label: seed.label || prev.label,
      ratio: Math.max(0, prev.ratio),
      amount: 0,
      locked: Boolean(prev.locked),
      color,
      icon: seed.icon ?? prev.icon,
    };
  });

  const remainingRatio = Math.max(
    0,
    1 - carried.reduce((sum, i) => sum + i.ratio, 0),
  );
  const newItems: AllocationSliderItem[] = added.map((seed, index) => {
    const color =
      seed.color?.trim() ||
      ALLOCATION_SLIDER_DEFAULT_COLORS[
        (known.length + index) % ALLOCATION_SLIDER_DEFAULT_COLORS.length
      ];
    return {
      id: seed.id,
      label: seed.label,
      ratio: added.length > 0 ? remainingRatio / added.length : 0,
      amount: 0,
      locked: false,
      color,
      icon: seed.icon,
    };
  });

  return withAmounts(
    normalizeAllocationRatios([...carried, ...newItems], minRatio),
    total,
  );
}

/**
 * Drag a boundary between segment `leftIndex` and `leftIndex + 1`.
 * Locked segments are skipped — delta is applied to the nearest unlocked
 * neighbors on each side of the handle.
 */
export function redistributeAcrossHandle(
  items: AllocationSliderItem[],
  leftIndex: number,
  nextLeftRatio: number,
  minRatio = ALLOCATION_MIN_RATIO,
): AllocationSliderItem[] {
  if (items.length < 2) return items;
  if (leftIndex < 0 || leftIndex >= items.length - 1) return items;

  let left = leftIndex;
  while (left >= 0 && items[left].locked) left -= 1;
  let right = leftIndex + 1;
  while (right < items.length && items[right].locked) right += 1;

  if (left < 0 || right >= items.length) return items;

  // Cumulative ratio up to `left` (exclusive)
  let prefix = 0;
  for (let i = 0; i < left; i += 1) prefix += items[i].ratio;

  // Fixed middle (locked segments between left and right)
  let middle = 0;
  for (let i = left + 1; i < right; i += 1) middle += items[i].ratio;

  const pairSum = items[left].ratio + items[right].ratio;
  const minLeft = minRatio;
  const maxLeft = Math.max(minRatio, pairSum - minRatio);
  const desiredLeft = clampRatio(nextLeftRatio - prefix, 0);
  const newLeft = Math.min(maxLeft, Math.max(minLeft, desiredLeft));
  const newRight = pairSum - newLeft;

  return items.map((item, index) => {
    if (index === left) return { ...item, ratio: newLeft };
    if (index === right) return { ...item, ratio: newRight };
    if (index > left && index < right) return { ...item, ratio: item.ratio }; // middle locked
    return item;
  });
}

export function setItemLocked(
  items: AllocationSliderItem[],
  id: string,
  locked: boolean,
): AllocationSliderItem[] {
  return items.map((item) => (item.id === id ? { ...item, locked } : item));
}

export function parseAllocationSliderValue(
  raw: unknown,
  fallbackTotal = 0,
): AllocationSliderValue | null {
  if (raw == null) return null;

  if (typeof raw === 'string') {
    try {
      return parseAllocationSliderValue(JSON.parse(raw), fallbackTotal);
    } catch {
      return null;
    }
  }

  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const totalRaw = obj.total;
  const total =
    typeof totalRaw === 'number' && Number.isFinite(totalRaw)
      ? Math.max(0, totalRaw)
      : fallbackTotal;

  const itemsRaw = obj.items;
  if (!Array.isArray(itemsRaw)) {
    return {
      total,
      items: [],
      sourceId: typeof obj.sourceId === 'string' ? obj.sourceId : undefined,
      sourceType: obj.sourceType as AllocationSliderValue['sourceType'],
    };
  }

  const items: AllocationSliderItem[] = [];
  for (let index = 0; index < itemsRaw.length; index += 1) {
    const row = itemsRaw[index];
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = String(r.id ?? r.value ?? '').trim();
    if (!id) continue;
    const ratio =
      typeof r.ratio === 'number' && Number.isFinite(r.ratio)
        ? Math.max(0, r.ratio)
        : typeof r.percent === 'number' && Number.isFinite(r.percent)
          ? Math.max(0, r.percent / 100)
          : 0;
    items.push({
      id,
      label: String(r.label ?? r.name ?? id),
      ratio,
      amount: typeof r.amount === 'number' && Number.isFinite(r.amount) ? r.amount : 0,
      locked: Boolean(r.locked),
      color:
        typeof r.color === 'string' && r.color.trim()
          ? r.color.trim()
          : ALLOCATION_SLIDER_DEFAULT_COLORS[index % ALLOCATION_SLIDER_DEFAULT_COLORS.length],
      icon: typeof r.icon === 'string' ? r.icon : undefined,
    });
  }

  return {
    total,
    items: withAmounts(normalizeAllocationRatios(items), total),
    sourceId: typeof obj.sourceId === 'string' ? obj.sourceId : undefined,
    sourceType: obj.sourceType as AllocationSliderValue['sourceType'],
  };
}

export function buildAllocationSliderValue(
  total: number,
  items: AllocationSliderItem[],
  meta?: Pick<AllocationSliderValue, 'sourceId' | 'sourceType'>,
): AllocationSliderValue {
  const safeTotal = Number.isFinite(total) ? Math.max(0, total) : 0;
  return {
    total: safeTotal,
    items: withAmounts(normalizeAllocationRatios(items), safeTotal),
    sourceId: meta?.sourceId,
    sourceType: meta?.sourceType,
  };
}

export function formatAllocationMoney(
  amount: number,
  prefix = '',
  suffix = '',
  locale?: string,
): string {
  const formatted = new Intl.NumberFormat(locale || undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
  return `${prefix}${formatted}${suffix}`;
}

export function ratioToPercentLabel(ratio: number): string {
  const pct = Math.round(ratio * 100);
  return `${pct}%`;
}

/** Cumulative boundaries (0…1) after each segment; length = items.length. */
export function cumulativeBoundaries(items: AllocationSliderItem[]): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const item of items) {
    acc += item.ratio;
    out.push(acc);
  }
  if (out.length > 0) out[out.length - 1] = 1;
  return out;
}

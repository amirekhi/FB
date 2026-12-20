export interface EntityTypeColorStyle {
  /** Entity text background */
  surface: string;
  /** Entity text + pill border */
  border: string;
  /** Type label pill */
  pill: string;
  /** Type label text */
  pillText: string;
}

const PRESET_ENTITY_COLORS: Record<string, EntityTypeColorStyle> = {
  product: {
    surface: 'bg-rose-100/90 dark:bg-rose-950/60',
    border: 'border-rose-400/80 dark:border-rose-500/70',
    pill: 'bg-rose-500 dark:bg-rose-600',
    pillText: 'text-white',
  },
  material: {
    surface: 'bg-amber-100/90 dark:bg-amber-950/50',
    border: 'border-amber-400/80 dark:border-amber-500/70',
    pill: 'bg-amber-600 dark:bg-amber-700',
    pillText: 'text-white',
  },
  equipment: {
    surface: 'bg-orange-100/90 dark:bg-orange-950/50',
    border: 'border-orange-400/80 dark:border-orange-500/70',
    pill: 'bg-orange-600 dark:bg-orange-700',
    pillText: 'text-white',
  },
  company: {
    surface: 'bg-violet-100/90 dark:bg-violet-950/50',
    border: 'border-violet-400/80 dark:border-violet-500/70',
    pill: 'bg-violet-600 dark:bg-violet-700',
    pillText: 'text-white',
  },
  person: {
    surface: 'bg-fuchsia-100/90 dark:bg-fuchsia-950/50',
    border: 'border-fuchsia-400/80 dark:border-fuchsia-500/70',
    pill: 'bg-fuchsia-600 dark:bg-fuchsia-700',
    pillText: 'text-white',
  },
  document: {
    surface: 'bg-slate-200/90 dark:bg-slate-800/80',
    border: 'border-slate-400/80 dark:border-slate-500/70',
    pill: 'bg-slate-600 dark:bg-slate-500',
    pillText: 'text-white',
  },
  method: {
    surface: 'bg-teal-100/90 dark:bg-teal-950/50',
    border: 'border-teal-400/80 dark:border-teal-500/70',
    pill: 'bg-teal-600 dark:bg-teal-700',
    pillText: 'text-white',
  },
  dosage: {
    surface: 'bg-sky-100/90 dark:bg-sky-950/50',
    border: 'border-sky-400/80 dark:border-sky-500/70',
    pill: 'bg-sky-600 dark:bg-sky-700',
    pillText: 'text-white',
  },
  page: {
    surface: 'bg-emerald-100/90 dark:bg-emerald-950/50',
    border: 'border-emerald-400/80 dark:border-emerald-500/70',
    pill: 'bg-emerald-600 dark:bg-emerald-700',
    pillText: 'text-white',
  },
};

const FALLBACK_PALETTE: EntityTypeColorStyle[] = [
  {
    surface: 'bg-indigo-100/90 dark:bg-indigo-950/50',
    border: 'border-indigo-400/80',
    pill: 'bg-indigo-600',
    pillText: 'text-white',
  },
  {
    surface: 'bg-cyan-100/90 dark:bg-cyan-950/50',
    border: 'border-cyan-400/80',
    pill: 'bg-cyan-600',
    pillText: 'text-white',
  },
  {
    surface: 'bg-lime-100/90 dark:bg-lime-950/50',
    border: 'border-lime-500/80',
    pill: 'bg-lime-600',
    pillText: 'text-white',
  },
];

function hashType(type: string): number {
  let h = 0;
  for (let i = 0; i < type.length; i++) {
    h = (h * 31 + type.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function formatEntityTypeLabel(type: string): string {
  return type.trim().replace(/\s+/g, '_').toUpperCase();
}

export function getEntityTypeColor(type: string): EntityTypeColorStyle {
  const key = type.trim().toLowerCase();
  if (PRESET_ENTITY_COLORS[key]) {
    return PRESET_ENTITY_COLORS[key];
  }
  return FALLBACK_PALETTE[hashType(key) % FALLBACK_PALETTE.length];
}

export function getUniqueEntityTypes(entities: { type: string }[]): string[] {
  const set = new Set<string>();
  for (const e of entities) {
    const t = e.type.trim().toLowerCase();
    if (t) set.add(t);
  }
  return Array.from(set).sort();
}

/**
 * Form section field grids use CSS container queries so columns track the
 * section/modal body width — not the viewport (important inside FormModal).
 *
 * `@container` must wrap the grid; container-query variants cannot target the
 * same element that establishes the container (see DynamicInfoCard / AiBuilder).
 */

export const FORM_SECTION_CONTAINER_CLASS = '@container w-full min-w-0';

/**
 * Section Card establishes a size container so padding / nested layout use
 * `@sm` / `@md` (container) instead of viewport `sm:` / `md:`.
 */
export const FORM_SECTION_CARD_CONTAINER_CLASS = '@container w-full min-w-0';

/** CardContent horizontal padding keyed to the section card container width. */
export const FORM_SECTION_CARD_CONTENT_PADDING_CLASS = 'px-2 @md:px-6';

/** Compact item / skeleton row padding (relation list skeletons, etc.). */
export const FORM_SECTION_COMPACT_ITEM_PADDING_X_CLASS = 'px-3 @sm:px-4';

/** Repeating inline item header / field body horizontal padding. */
export const FORM_SECTION_ITEM_PADDING_X_CLASS = 'px-4 @sm:px-6';

/**
 * System section field grid — pair with {@link FORM_SECTION_CONTAINER_CLASS}.
 * 1 → 2 → 3 columns by container width. Avoid 4-col: FormModal `@lg` (~512px)
 * crushes picker placeholders when too many columns share a row.
 */
export const SYSTEM_SECTION_FIELD_GRID_CLASS =
  'grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-3 gap-4';

/** Paired scope row (related picker + all-switch) inside the system section grid. */
export const SYSTEM_SECTION_SCOPE_ROW_CLASS =
  'col-span-1 @sm:col-span-2 @lg:col-span-3 grid grid-cols-1 @sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] gap-4';

/** Multi-column field grid — pair with {@link FORM_SECTION_CONTAINER_CLASS}. */
export function getFormSectionGridClasses(
  columns: number | undefined | null,
  options?: { gap?: number | null; direction?: string | null },
): string {
  const cols = columns ?? 1;
  const parts = ['grid gap-3'];

  if (cols === 1) parts.push('grid-cols-1');
  else if (cols === 2) parts.push('grid-cols-1 @md:grid-cols-2');
  else if (cols === 3) parts.push('grid-cols-1 @md:grid-cols-2 @lg:grid-cols-3');
  else if (cols === 4) parts.push('grid-cols-1 @md:grid-cols-2 @lg:grid-cols-4');
  else if (cols === 6) parts.push('grid-cols-1 @md:grid-cols-2 @lg:grid-cols-6');
  else if (cols === 12) parts.push('grid-cols-1 @md:grid-cols-2 @lg:grid-cols-12');
  else parts.push('grid-cols-1');

  const gap = options?.gap;
  if (gap !== undefined && gap !== null && gap !== 0) {
    parts.push(`gap-${gap}`);
  }

  if (options?.direction === 'column') {
    parts.push('flex flex-col');
  }

  return parts.join(' ');
}

/** Field col-span classes keyed to container breakpoints. */
export function getFormSectionFieldColSpanClass(
  colSpan: number,
  columns: number,
): string {
  if (colSpan >= columns) {
    return 'col-span-1 @sm:col-span-full min-w-0';
  }

  if (columns === 3) {
    if (colSpan === 2) return 'col-span-1 @sm:col-span-2 min-w-0';
    return 'col-span-1 min-w-0';
  }

  if (columns === 2) {
    if (colSpan === 2) return 'col-span-1 @sm:col-span-2';
    return 'col-span-1 min-w-0';
  }

  if (columns === 4) {
    // Prefer 2-up until the container is clearly wide enough for 4.
    if (colSpan === 2) return 'col-span-1 @sm:col-span-2';
    if (colSpan === 3) return 'col-span-1 @sm:col-span-2 @lg:col-span-3';
    return 'col-span-1 min-w-0';
  }

  if (columns === 6 || columns === 12) {
    return `col-span-1 @md:col-span-${colSpan}`;
  }

  return `col-span-1 @md:col-span-${colSpan}`;
}

/**
 * Repeating section / relation / bulk-review item cards in grid view.
 * Columns track container width: 1 (sm) → 2 (md) → 3 (lg) → 4 (xl).
 */
export const FORM_SECTION_REPEATING_ITEMS_GRID_CLASS =
  'grid grid-cols-1 @md:grid-cols-2 @lg:grid-cols-3 @xl:grid-cols-4 gap-2 @sm:gap-3 @md:gap-4';

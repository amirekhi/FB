/**
 * Mosaic cell for the flat gallery: 6-column CSS grid with alternating wide/narrow pairs.
 * Aspect ratios are proportional to colSpan so cells in the same row share one height.
 */
export type FlatGalleryCell = {
  index: number;
  /** Column span within a 6-column grid. */
  colSpan: 2 | 3 | 4 | 6;
  /** CSS aspect-ratio value (e.g. "4 / 3"). */
  aspectRatio: string;
};

/** Height units for aspect = colSpan / ROW_HEIGHT_UNITS → equal row height. */
const ROW_HEIGHT_UNITS = 3;

function cellStyle(colSpan: FlatGalleryCell['colSpan']): Pick<FlatGalleryCell, 'colSpan' | 'aspectRatio'> {
  return {
    colSpan,
    aspectRatio: `${colSpan} / ${ROW_HEIGHT_UNITS}`,
  };
}

const WIDE = cellStyle(4);
const NARROW = cellStyle(2);
const HALF = cellStyle(3);
const THIRD = cellStyle(2);
const FULL = cellStyle(6);

/**
 * Build a repeating mosaic layout (wide+narrow / narrow+wide) like a flat photo collage.
 * Same-row tiles always share the same rendered height.
 */
export function buildFlatGalleryLayout(count: number): FlatGalleryCell[] {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return [];

  const cells: FlatGalleryCell[] = [];
  let i = 0;
  let rowParity = 0;

  while (i < n) {
    const remaining = n - i;

    if (remaining === 1) {
      cells.push({ index: i, ...FULL });
      i += 1;
      continue;
    }

    if (remaining === 3) {
      cells.push({ index: i, ...THIRD });
      cells.push({ index: i + 1, ...THIRD });
      cells.push({ index: i + 2, ...THIRD });
      i += 3;
      rowParity += 1;
      continue;
    }

    if (remaining === 2 && n === 2) {
      cells.push({ index: i, ...HALF });
      cells.push({ index: i + 1, ...HALF });
      i += 2;
      continue;
    }

    if (rowParity % 2 === 0) {
      cells.push({ index: i, ...WIDE });
      cells.push({ index: i + 1, ...NARROW });
    } else {
      cells.push({ index: i, ...NARROW });
      cells.push({ index: i + 1, ...WIDE });
    }
    i += 2;
    rowParity += 1;
  }

  return cells;
}

export function flatGalleryColSpanClass(colSpan: FlatGalleryCell['colSpan']): string {
  switch (colSpan) {
    case 2:
      return 'col-span-2';
    case 3:
      return 'col-span-3';
    case 4:
      return 'col-span-4';
    case 6:
      return 'col-span-6';
    default: {
      const _exhaustive: never = colSpan;
      return _exhaustive;
    }
  }
}

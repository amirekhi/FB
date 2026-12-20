import type { NotebookMachineState } from '../types/notebook.types';

export type NotebookLayerKey = 'type' | 'category' | 'records' | 'detail';

export function buildNotebookLayers(opts: {
  hasTypes: boolean;
  hasCategories: boolean;
}): NotebookLayerKey[] {
  const layers: NotebookLayerKey[] = [];
  if (opts.hasTypes) layers.push('type');
  if (opts.hasCategories) layers.push('category');
  layers.push('records', 'detail');
  return layers;
}

/** Which content sheet is active for the current machine (before flipping past it). */
export function activeLayerForMachine(
  machine: NotebookMachineState | string,
  layers: NotebookLayerKey[],
): NotebookLayerKey {
  const has = (k: NotebookLayerKey) => layers.includes(k);

  switch (machine) {
    case 'CLOSED':
    case 'OPENING_COVER':
    case 'CLOSING':
    case 'TYPE_INDEX':
    case 'TURNING_TO_TYPE':
      if (has('type')) return 'type';
      if (has('category')) return 'category';
      return 'records';
    case 'TYPE_SELECTED':
    case 'TURNING_TO_CATEGORY':
      if (has('category')) return 'category';
      return 'records';
    case 'CATEGORY_SELECTED':
    case 'LOADING_RECORDS':
    case 'RECORD_LIST':
    case 'OPENING_RECORD':
    case 'TURNING_BACK':
      return 'records';
    case 'RECORD_DETAIL':
      return 'detail';
    default:
      return layers[0] ?? 'records';
  }
}

/** How many sheets are flipped left of the active page. */
export function flippedSheetsForLayers(
  machine: NotebookMachineState | string,
  coverOpen: boolean,
  layers: NotebookLayerKey[],
): number {
  if (!coverOpen || layers.length === 0) return 0;
  const active = activeLayerForMachine(machine, layers);
  const idx = layers.indexOf(active);
  return Math.max(0, idx);
}

/** After cover opens, land on the first available layer state. */
export function machineAfterCoverOpen(layers: NotebookLayerKey[]): NotebookMachineState {
  if (layers[0] === 'type') return 'TYPE_INDEX';
  if (layers[0] === 'category') return 'TYPE_SELECTED';
  return 'RECORD_LIST';
}

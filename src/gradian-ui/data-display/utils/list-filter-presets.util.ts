/**
 * Per-schema named list-filter presets in localStorage.
 */

import type { FilterGroup } from '../types';
import { cloneFilterGroup, createEmptyFilterGroup } from './filter-group.util';

export type ListFilterPreset = {
  id: string;
  name: string;
  group: FilterGroup;
  updatedAt: string;
};

function storageKey(schemaId: string): string {
  return `gradian.listFilterPresets.${schemaId}`;
}

function safeParse(raw: string | null): ListFilterPreset[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as ListFilterPreset[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadListFilterPresets(schemaId: string): ListFilterPreset[] {
  if (typeof window === 'undefined' || !schemaId) return [];
  try {
    return safeParse(window.localStorage.getItem(storageKey(schemaId)));
  } catch {
    return [];
  }
}

export function saveListFilterPreset(
  schemaId: string,
  name: string,
  group: FilterGroup,
): ListFilterPreset[] {
  const presets = loadListFilterPresets(schemaId);
  const id = `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const next: ListFilterPreset = {
    id,
    name: name.trim() || 'Preset',
    group: cloneFilterGroup(group),
    updatedAt: new Date().toISOString(),
  };
  const updated = [...presets, next];
  try {
    window.localStorage.setItem(storageKey(schemaId), JSON.stringify(updated));
  } catch {
    // ignore quota / private mode
  }
  return updated;
}

export function deleteListFilterPreset(
  schemaId: string,
  presetId: string,
): ListFilterPreset[] {
  const updated = loadListFilterPresets(schemaId).filter((p) => p.id !== presetId);
  try {
    window.localStorage.setItem(storageKey(schemaId), JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function getListFilterPresetGroup(
  schemaId: string,
  presetId: string,
): FilterGroup {
  const found = loadListFilterPresets(schemaId).find((p) => p.id === presetId);
  return found ? cloneFilterGroup(found.group) : createEmptyFilterGroup('and');
}

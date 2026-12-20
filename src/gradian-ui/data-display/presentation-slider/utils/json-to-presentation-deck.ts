import type { PresentationDeckDocument } from '../types/presentation-deck.types';
import { PRESENTATION_DECK_VERSION } from '../types/presentation-deck.types';
import { normalizePresentationDeck } from './normalize-presentation-deck';
import { presentationDeckDocumentSchema } from './presentation-deck.zod';

export type ParsePresentationDeckResult =
  | { success: true; data: PresentationDeckDocument }
  | { success: false; error: string };

export function parsePresentationDeck(input: unknown): ParsePresentationDeckResult {
  const parsed = presentationDeckDocumentSchema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    return { success: false, error: message || 'Invalid presentation deck' };
  }

  const withVersion: PresentationDeckDocument = {
    ...(parsed.data as PresentationDeckDocument),
    version: PRESENTATION_DECK_VERSION,
  };

  return { success: true, data: normalizePresentationDeck(withVersion) };
}

export function jsonToPresentationDeck(json: string | object): ParsePresentationDeckResult {
  try {
    const raw = typeof json === 'string' ? JSON.parse(json) : json;
    return parsePresentationDeck(raw);
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Invalid JSON',
    };
  }
}

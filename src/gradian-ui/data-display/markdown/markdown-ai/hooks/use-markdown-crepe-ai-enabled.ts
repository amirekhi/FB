'use client';

import { GRADIAN_AI_BADGE_VISIBLE } from '@/gradian-ui/shared/configs/env-config';

/**
 * Whether Crepe markdown AI (professional-writing) should be enabled.
 * Uses existing NEXT_PUBLIC_GRADIAN_AI_ENABLED — no new settings.
 */
export function useMarkdownCrepeAiEnabled(): boolean {
  return GRADIAN_AI_BADGE_VISIBLE;
}

/** Sync check for editor factories (non-hook call sites). */
export function isMarkdownCrepeAiEnabled(): boolean {
  return GRADIAN_AI_BADGE_VISIBLE;
}

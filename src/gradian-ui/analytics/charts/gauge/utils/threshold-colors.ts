import { CHART_COLOR_PALETTE } from '@/gradian-ui/shared/constants/chart-theme';
import {
  AURORA_AMBER_GLOW,
  AURORA_AMBER_RICH,
  AURORA_VIOLET_DEEP,
  AURORA_VIOLET_GLOW,
  AURORA_VIOLET_RICH,
} from '@/gradian-ui/shared/constants/aurora-theme';

/** Named threshold tokens — violet-led aurora; no green fills. */
export const THRESHOLD_COLOR_NAME_MAP: Record<string, string> = {
  red: '#F43F5E',
  rose: '#FB7185',
  amber: AURORA_AMBER_RICH,
  orange: AURORA_AMBER_GLOW,
  yellow: '#FCD34D',
  lime: AURORA_AMBER_RICH,
  green: AURORA_VIOLET_RICH,
  emerald: AURORA_VIOLET_GLOW,
  teal: '#38BDF8',
  cyan: '#38BDF8',
  sky: '#38BDF8',
  blue: AURORA_VIOLET_RICH,
  indigo: AURORA_VIOLET_DEEP,
  violet: AURORA_VIOLET_RICH,
  purple: '#A855F7',
  fuchsia: '#E879F9',
  pink: '#F9A8D4',
  slate: '#94A3B8',
  gray: '#94A3B8',
  zinc: '#A1A1AA',
  neutral: '#A3A3A3',
  stone: '#A8A29E',
};

export function resolveThresholdColor(input: string): string {
  const normalized = String(input ?? '').trim().toLowerCase();
  if (!normalized) return CHART_COLOR_PALETTE[0];
  return THRESHOLD_COLOR_NAME_MAP[normalized] ?? input;
}

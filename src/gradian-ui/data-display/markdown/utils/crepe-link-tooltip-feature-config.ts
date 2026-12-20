/**
 * Crepe link tooltip feature config.
 * @see https://milkdown.dev/docs/api/crepe#link-tooltip-feature
 */
import { CrepeFeature, type CrepeConfig } from '@milkdown/crepe';
import { toast } from '@/components/ui/sonner';

export type LinkTooltipFeatureConfig = NonNullable<
  NonNullable<CrepeConfig['featureConfigs']>[typeof CrepeFeature.LinkTooltip]
>;

export function createCrepeLinkTooltipFeatureConfig(
  overrides?: LinkTooltipFeatureConfig,
): LinkTooltipFeatureConfig {
  return {
    ...overrides,
    inputPlaceholder: overrides?.inputPlaceholder ?? 'Enter URL...',
    onCopyLink:
      overrides?.onCopyLink ??
      (() => {
        toast.success('Link copied');
      }),
  };
}

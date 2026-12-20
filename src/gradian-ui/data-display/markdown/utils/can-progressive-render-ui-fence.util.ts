import { parseBusinessHierarchyYaml } from '@/components/ui/parse-business-hierarchy-yaml.util';
import { parseBusinessModelCanvasYaml } from '@/components/ui/parse-business-model-canvas-yaml.util';
import { parseFeatures9Yaml } from '@/components/ui/parse-features-9-yaml.util';
import { parseGoldenCircleYaml } from '@/components/ui/parse-golden-circle-yaml.util';
import { parseConnectedCarouselYaml } from '@/components/ui/parse-connected-carousel-yaml.util';
import { parseMorphingCardsYaml } from '@/components/ui/parse-morphing-cards-yaml.util';
import { parsePersonaYaml } from '@/components/ui/parse-persona-yaml.util';
import { parseProductFrameworkCardsYaml } from '@/components/ui/parse-product-framework-cards-yaml.util';
import { parseQuadrantYaml } from '@/components/ui/parse-quadrant-yaml.util';
import { parseValuePropositionCanvasYaml } from '@/components/ui/parse-value-proposition-canvas-yaml.util';
import { parseStackingCardsYaml } from '@/gradian-ui/data-display/stacking-cards/parse-stacking-cards-yaml.util';
import { parseTicketCardYaml } from '@/gradian-ui/data-display/ticket-card/parse-ticket-card-yaml.util';
import { parseFloorMapYaml } from '@/gradian-ui/3d/floor-map-builder/parse-floor-map-yaml.util';
import { parseMetricCardsYaml } from '@/gradian-ui/analytics/indicators/metric-card/parse-metric-cards-yaml.util';
import { parsePhaseRoadmapYaml } from '@/components/ui/parse-phase-roadmap-yaml.util';
import { parseVisualLegendYaml } from '@/components/ui/parse-visual-legend-yaml.util';
import { parseDurationBarsYaml } from '@/components/ui/parse-duration-bars-yaml.util';
import { parseStyledTableYaml } from '@/components/ui/parse-styled-table-yaml.util';
import { parseLogoYaml } from '@/gradian-ui/layout/logo/utils/parse-logo-yaml.util';
import { parseLogoAnimationYaml } from '@/gradian-ui/layout/logo/utils/parse-logo-animation-yaml.util';
import { parseReceiptPrinterThermalYaml } from '@/components/ui/parse-receipt-printer-thermal-yaml.util';
import { parseWebpageBlockFromYaml } from '@/domains/dynamic-webpage/utils/parse-webpage.util';
import type { UiFenceComponent } from './ui-fence.util';

/**
 * True when incomplete streaming UI YAML is already valid enough to mount the embed
 * (fence may still be open — temporary ``` close + marker).
 */
export function canProgressiveRenderUiFence(
  component: UiFenceComponent,
  source: string,
): boolean {
  const trimmed = source.trim();
  if (!trimmed) return false;

  try {
    switch (component) {
      case 'business-hierarchy': {
        const parsed = parseBusinessHierarchyYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'business-model-canvas': {
        const parsed = parseBusinessModelCanvasYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'value-proposition-canvas': {
        const parsed = parseValuePropositionCanvasYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'golden-circle': {
        const parsed = parseGoldenCircleYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'persona': {
        const parsed = parsePersonaYaml(trimmed);
        return Boolean(parsed.config?.personas?.length);
      }
      case 'quadrant': {
        const parsed = parseQuadrantYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'features-9': {
        const parsed = parseFeatures9Yaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'product-framework-cards': {
        const parsed = parseProductFrameworkCardsYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'morphing-cards': {
        const parsed = parseMorphingCardsYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'stacking-cards': {
        const parsed = parseStackingCardsYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'ticket-card': {
        const parsed = parseTicketCardYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'insight-hero': {
        const parsed = parseWebpageBlockFromYaml(trimmed, { defaultType: 'insight-hero' });
        return Boolean(parsed.block && parsed.errors.length === 0);
      }
      case 'marquee-hero': {
        const parsed = parseWebpageBlockFromYaml(trimmed, { defaultType: 'marquee-hero' });
        return Boolean(parsed.block && parsed.errors.length === 0);
      }
      case 'connected-carousel': {
        const parsed = parseConnectedCarouselYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'floor-map': {
        return parseFloorMapYaml(trimmed) != null;
      }
      case 'metric-cards': {
        const parsed = parseMetricCardsYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'phase-roadmap': {
        const parsed = parsePhaseRoadmapYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'visual-legend': {
        const parsed = parseVisualLegendYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'duration-bars': {
        const parsed = parseDurationBarsYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'styled-table': {
        const parsed = parseStyledTableYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'logo': {
        const parsed = parseLogoYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'logo-animation': {
        const parsed = parseLogoAnimationYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      case 'receipt-printer-thermal': {
        const parsed = parseReceiptPrinterThermalYaml(trimmed);
        return Boolean(parsed.config && parsed.errors.length === 0);
      }
      default:
        return false;
    }
  } catch {
    return false;
  }
}

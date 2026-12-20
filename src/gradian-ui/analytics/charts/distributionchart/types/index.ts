export type SupportedDistributionId =
  | 'normal'
  | 'lognormal'
  | 'exponential'
  | 'weibull'
  | 'uniform'
  | 'poisson'
  | 'binomial';

export type DistributionOrientation = 'vertical' | 'horizontal';

export const SUPPORTED_DISTRIBUTIONS: ReadonlyArray<{
  id: SupportedDistributionId;
  echarts: readonly string[];
}> = [
  { id: 'normal', echarts: ['histogram', 'pdf_curve', 'qq_plot'] },
  { id: 'lognormal', echarts: ['histogram', 'pdf_curve'] },
  { id: 'exponential', echarts: ['histogram', 'pdf_curve'] },
  { id: 'weibull', echarts: ['histogram', 'pdf_curve'] },
  { id: 'uniform', echarts: ['histogram'] },
  { id: 'poisson', echarts: ['bar', 'pmf'] },
  { id: 'binomial', echarts: ['bar', 'pmf'] },
] as const;

export function isSupportedDistributionId(v: unknown): v is SupportedDistributionId {
  return SUPPORTED_DISTRIBUTIONS.some((d) => d.id === v);
}


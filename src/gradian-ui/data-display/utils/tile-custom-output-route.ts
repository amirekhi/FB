/**
 * AI preload route for tiles that are not backed by a registered dashboard schema
 * (e.g. presentation analytics slides).
 */
export function buildTileCustomOutputByDataSourceRoute(params: {
  dataSourceUrl: string;
  componentType: string;
  chartKey?: string;
}): string {
  const u = new URL('/api/analytics/tile-custom-output', 'http://local.invalid');
  u.searchParams.set('dataSourceUrl', params.dataSourceUrl.trim());
  u.searchParams.set('componentType', params.componentType.trim());
  const ck = params.chartKey?.trim();
  if (ck) u.searchParams.set('chartKey', ck);
  return `${u.pathname}${u.search}`;
}

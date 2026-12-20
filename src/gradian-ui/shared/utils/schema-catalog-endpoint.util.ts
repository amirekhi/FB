/**
 * Schema catalog list is `/api/schemas` (no trailing slash). Detail routes use `/api/schemas/:id`.
 * Non-localhost hosts reject the list without `tenantIds`, so both forms must be enriched.
 */
export function isSchemaCatalogEndpoint(endpoint: string): boolean {
  const path = (endpoint.split('#')[0] ?? endpoint).split('?')[0] ?? endpoint;
  return (
    path === '/api/schemas' ||
    path.startsWith('/api/schemas/') ||
    path.endsWith('/api/schemas') ||
    path.includes('/api/schemas/')
  );
}

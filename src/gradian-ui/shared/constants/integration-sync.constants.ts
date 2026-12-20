export const INTEGRATION_SYNC_MODE_HEADER = 'x-sync-mode';
export const INTEGRATION_SYNC_MODE_VALUE = 'true';

export function integrationSyncModeHeaders(): Record<string, string> {
  return { [INTEGRATION_SYNC_MODE_HEADER]: INTEGRATION_SYNC_MODE_VALUE };
}

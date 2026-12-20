import 'server-only';

import { isDemoModeEnabled } from '@/app/api/data/utils';
import { DomainError } from '@/gradian-ui/shared/domain/errors/domain.errors';

export { isDemoModeEnabled };

/**
 * Thrown when live (non-demo) Genora / URL_DATA_CRUD data is unavailable.
 * Maps to HTTP 503 — fail closed, never fall back to seed JSON.
 */
export class LiveDataUnavailableError extends DomainError {
  constructor(message = 'Live data service unavailable', details?: string) {
    super(
      details ? `${message}: ${details}` : message,
      'LIVE_DATA_UNAVAILABLE',
      503,
    );
    this.name = 'LiveDataUnavailableError';
    Object.setPrototypeOf(this, LiveDataUnavailableError.prototype);
  }
}

export function isLiveDataUnavailableError(error: unknown): error is LiveDataUnavailableError {
  return error instanceof LiveDataUnavailableError;
}

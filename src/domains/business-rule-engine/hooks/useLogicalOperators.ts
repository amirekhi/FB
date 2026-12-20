// Hook to fetch logical operators from API

import { useState, useEffect } from 'react';
import { Operator } from '../types';
import {
  readDataSchemaRowsFromCache,
  persistDataSchemaRowsToCache,
} from '@/gradian-ui/indexdb-manager/data-record-cache';
import { shouldCacheDataSchema } from '@/gradian-ui/shared/configs/app-cache-registry';

const LOGICAL_OPERATORS_SCHEMA_ID = 'logical-operators';

function mapLogicalOperator(op: any): Operator {
  return {
    id: op.id,
    name: op.name,
    title: op.title,
    symbol: op.symbol,
    color: op.color,
    sqlEquivalent: op.sqlEquivalent,
    cypherEquivalent: op.cypherEquivalent,
  };
}

export function useLogicalOperators() {
  const [operators, setOperators] = useState<Operator[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchOperators() {
      setIsLoading(true);
      setError(null);

      try {
        const cacheEnabled = shouldCacheDataSchema(LOGICAL_OPERATORS_SCHEMA_ID);
        if (cacheEnabled) {
          const cachedRows = await readDataSchemaRowsFromCache<any>(LOGICAL_OPERATORS_SCHEMA_ID);
          if (Array.isArray(cachedRows) && cachedRows.length > 0) {
            setOperators(cachedRows.map(mapLogicalOperator));
            setIsLoading(false);
            return;
          }
        }

        const response = await fetch('/api/data/logical-operators');
        if (!response.ok) {
          throw new Error('Failed to fetch operators');
        }

        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          // Transform API data to Operator format
          const transformedOperators: Operator[] = result.data.map(mapLogicalOperator);
          setOperators(transformedOperators);
          if (cacheEnabled) {
            await persistDataSchemaRowsToCache(LOGICAL_OPERATORS_SCHEMA_ID, result.data);
          }
        } else {
          throw new Error('Invalid response format');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load operators');
        console.error('Error fetching operators:', err);
      } finally {
        setIsLoading(false);
      }
    }

    fetchOperators();
  }, []);

  return { operators, isLoading, error };
}


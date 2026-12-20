/**
 * AIAG–VDA FMEA (2019) Action Priority lookup for 1–10 Severity / Occurrence / Detection.
 * Pharmaceutical governance remains ICH Q9(R1); this table is an optional prioritization engine.
 */

export type ActionPriority = 'High' | 'Medium' | 'Low';

export const ACTION_PRIORITY_MATRIX_VERSION = 'AIAG-VDA-2019-AP' as const;

/** Minimum Detection for Medium / High; 11 = unreachable on a 1–10 Detection scale. */
const MEDIUM_THRESHOLDS: ReadonlyArray<ReadonlyArray<number>> = [
  [11, 11, 11, 11, 11],
  [11, 11, 11, 11, 5],
  [11, 11, 7, 2, 1],
  [11, 5, 1, 1, 1],
  [11, 5, 1, 1, 1],
];

const HIGH_THRESHOLDS: ReadonlyArray<ReadonlyArray<number>> = [
  [11, 11, 11, 11, 11],
  [11, 11, 11, 11, 11],
  [11, 11, 11, 11, 5],
  [11, 11, 7, 2, 1],
  [11, 7, 2, 1, 1],
];

function bandIndex(value: number, thresholds: readonly number[]): number {
  return thresholds.filter((t) => value >= t).length;
}

export function isValidSodScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10;
}

/**
 * Calculate Action Priority from Severity (S), Occurrence (O), Detection (D).
 * Returns null when any score is missing or outside 1–10.
 */
export function calculateActionPriority(
  severity: number,
  occurrence: number,
  detection: number,
): ActionPriority | null {
  if (![severity, occurrence, detection].every(isValidSodScore)) {
    return null;
  }

  const si = bandIndex(severity, [2, 4, 7, 9]);
  const oi = bandIndex(occurrence, [2, 4, 6, 8]);

  if (detection >= HIGH_THRESHOLDS[si]![oi]!) return 'High';
  if (detection >= MEDIUM_THRESHOLDS[si]![oi]!) return 'Medium';
  return 'Low';
}

export function assessRiskActionPriority(
  severity: number,
  occurrence: number,
  detection: number,
  criticalPatientOrQualityImpact = false,
): {
  rpn: number | null;
  actionPriority: ActionPriority | null;
  qaReviewRequired: boolean;
  matrixVersion: typeof ACTION_PRIORITY_MATRIX_VERSION;
} {
  const actionPriority = calculateActionPriority(severity, occurrence, detection);
  const scoresValid = [severity, occurrence, detection].every(isValidSodScore);

  return {
    rpn: scoresValid ? severity * occurrence * detection : null,
    actionPriority,
    qaReviewRequired:
      (scoresValid && severity >= 9) ||
      actionPriority === 'High' ||
      criticalPatientOrQualityImpact,
    matrixVersion: ACTION_PRIORITY_MATRIX_VERSION,
  };
}

/** Extract a 1–10 score from a select/picker/number field value. */
export function resolveSodScoreFromFieldValue(
  value: unknown,
  valueProperty = 'calculationValue',
): number | null {
  if (value == null || value === '') return null;

  if (typeof value === 'number') {
    return isValidSodScore(value) ? value : null;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return isValidSodScore(parsed) ? parsed : null;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    return resolveSodScoreFromFieldValue(value[0], valueProperty);
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (valueProperty in record) {
      return resolveSodScoreFromFieldValue(record[valueProperty], valueProperty);
    }
    if ('value' in record) {
      return resolveSodScoreFromFieldValue(record.value, valueProperty);
    }
    // Parameter-item selects often keep the 1–10 score on `code` when
    // calculationValue was stripped during option rematch.
    if ('code' in record) {
      return resolveSodScoreFromFieldValue(record.code, valueProperty);
    }
  }

  return null;
}

export type ActionPriorityFieldConfig = {
  severityField?: string;
  occurrenceField?: string;
  detectabilityField?: string;
  /** Alias for detectabilityField (Detection in FMEA terminology). */
  detectionField?: string;
  valueProperty?: string;
  matrixVersion?: string;
};

export function resolveActionPriorityConfig(
  config:
    | {
        actionPriorityConfig?: ActionPriorityFieldConfig;
        validation?: Record<string, unknown> | null;
      }
    | null
    | undefined,
): Required<
  Pick<
    ActionPriorityFieldConfig,
    'severityField' | 'occurrenceField' | 'detectabilityField' | 'valueProperty'
  >
> & { matrixVersion: string } {
  const cfg = config?.actionPriorityConfig ?? {};
  const validation =
    config?.validation && typeof config.validation === 'object'
      ? (config.validation as ActionPriorityFieldConfig)
      : {};
  const pick = (key: keyof ActionPriorityFieldConfig): string | undefined => {
    const fromCfg = cfg[key];
    if (typeof fromCfg === 'string' && fromCfg.trim()) return fromCfg.trim();
    const fromValidation = validation[key];
    if (typeof fromValidation === 'string' && fromValidation.trim()) {
      return fromValidation.trim();
    }
    return undefined;
  };

  return {
    severityField: pick('severityField') || 'severity',
    occurrenceField: pick('occurrenceField') || 'occurrence',
    detectabilityField:
      pick('detectabilityField') || pick('detectionField') || 'detectability',
    valueProperty: pick('valueProperty') || 'calculationValue',
    matrixVersion: pick('matrixVersion') || ACTION_PRIORITY_MATRIX_VERSION,
  };
}

export function calculateActionPriorityFromFormData(
  formData: Record<string, unknown> | null | undefined,
  config?: { actionPriorityConfig?: ActionPriorityFieldConfig } | null,
): {
  severity: number | null;
  occurrence: number | null;
  detection: number | null;
  actionPriority: ActionPriority | null;
  rpn: number | null;
  matrixVersion: string;
} {
  const mapping = resolveActionPriorityConfig(config);
  const severity = resolveSodScoreFromFieldValue(
    formData?.[mapping.severityField],
    mapping.valueProperty,
  );
  const occurrence = resolveSodScoreFromFieldValue(
    formData?.[mapping.occurrenceField],
    mapping.valueProperty,
  );
  const detection = resolveSodScoreFromFieldValue(
    formData?.[mapping.detectabilityField],
    mapping.valueProperty,
  );

  const actionPriority =
    severity != null && occurrence != null && detection != null
      ? calculateActionPriority(severity, occurrence, detection)
      : null;

  return {
    severity,
    occurrence,
    detection,
    actionPriority,
    rpn:
      severity != null && occurrence != null && detection != null
        ? severity * occurrence * detection
        : null,
    matrixVersion: mapping.matrixVersion,
  };
}

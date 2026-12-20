export type AcknowledgementMetadata = {
  isAcknowledged: boolean;
  acknowledgementComment?: string | null;
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
};

export function defaultAcknowledgementMetadata(): AcknowledgementMetadata {
  return { isAcknowledged: false, acknowledgementComment: null };
}

export function buildAcknowledgementMetadataFromInteraction(
  requiresAcknowledgement: boolean,
  interaction?: {
    outputType?: string | null;
    comment?: string | null;
    interactedAt?: string | Date | null;
    userId?: string | null;
  } | null,
): AcknowledgementMetadata {
  if (!requiresAcknowledgement) {
    return defaultAcknowledgementMetadata();
  }
  const isAcknowledged = interaction?.outputType === 'approved' && !!interaction?.interactedAt;
  const acknowledgedAt = interaction?.interactedAt;
  return {
    isAcknowledged,
    acknowledgementComment: interaction?.comment ?? null,
    acknowledgedAt:
      acknowledgedAt instanceof Date
        ? acknowledgedAt.toISOString()
        : acknowledgedAt ?? null,
    acknowledgedBy: interaction?.userId ?? null,
  };
}

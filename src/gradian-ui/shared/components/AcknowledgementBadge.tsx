import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { AcknowledgementMetadata } from '@/gradian-ui/shared/types/acknowledgement.types';

export function AcknowledgementBadge({
  metadata,
  acknowledgedLabel = 'Acknowledged',
  pendingLabel = 'Pending',
}: {
  metadata?: AcknowledgementMetadata | null;
  acknowledgedLabel?: string;
  pendingLabel?: string;
}) {
  const acknowledged = metadata?.isAcknowledged === true;
  return (
    <Badge
      variant="outline"
      className={cn(
        'font-normal',
        acknowledged
          ? 'border-emerald-500/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
          : 'border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300',
      )}
    >
      {acknowledged ? acknowledgedLabel : pendingLabel}
    </Badge>
  );
}

'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CheckCheck, Loader2 } from 'lucide-react';
import type { AcknowledgementMetadata } from '@/gradian-ui/shared/types/acknowledgement.types';

export type AcknowledgeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  summaryTitle: string;
  summarySubtitle?: string;
  initialMetadata?: AcknowledgementMetadata | null;
  saving?: boolean;
  error?: string | null;
  onSave: (comment: string) => void | Promise<void>;
  saveLabel?: string;
  commentLabel?: string;
  commentPlaceholder?: string;
};

export function AcknowledgeDialog({
  open,
  onOpenChange,
  title,
  description,
  summaryTitle,
  summarySubtitle,
  initialMetadata,
  saving = false,
  error = null,
  onSave,
  saveLabel = 'Acknowledge',
  commentLabel = 'Comment (optional)',
  commentPlaceholder = 'What was reviewed or resolved?',
}: AcknowledgeDialogProps) {
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!open) return;
    setComment(initialMetadata?.acknowledgementComment ?? '');
  }, [open, initialMetadata?.acknowledgementComment]);

  const handleSave = () => {
    void onSave(comment);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription dir="auto">{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/50">
            <p className="font-medium text-slate-900 dark:text-slate-100" dir="auto">
              {summaryTitle}
            </p>
            {summarySubtitle ? (
              <p className="mt-1 text-xs text-muted-foreground" dir="auto">
                {summarySubtitle}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="ack-comment">{commentLabel}</Label>
            <Textarea
              id="ack-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={commentPlaceholder}
              rows={4}
              dir="auto"
            />
          </div>

          {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <CheckCheck className="me-2 h-4 w-4" />}
            {saveLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

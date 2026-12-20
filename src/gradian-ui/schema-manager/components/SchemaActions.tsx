'use client';

import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Save, RotateCcw, Loader2, LayoutList, RefreshCw, Eye, AlertCircle, Sparkles } from 'lucide-react';
import { useBackIcon } from '@/gradian-ui/shared/hooks/use-back-icon';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/constants';
import { getT } from '@/gradian-ui/shared/utils';
import { cn } from '@/lib/utils';

interface SchemaActionsProps {
  onBack?: () => void;
  onSave?: () => void;
  onReset?: () => void;
  onViewSchemaList?: () => void;
  viewSchemaListUrl?: string; // URL for the view list link (supports middle-click to open in new tab)
  saving?: boolean;
  saveDisabled?: boolean;
  saveDisabledReason?: string;
  backLabel?: string;
  saveLabel?: string;
  resetLabel?: string;
  viewSchemaListLabel?: string;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  refreshLabel?: string;
  onPreview?: () => void;
  previewLabel?: string;
  onEditWithAi?: () => void;
  editWithAiLabel?: string;
  hasUnsavedChanges?: boolean;
  unsavedChangesLabel?: string;
}

export function SchemaActions({ 
  onBack, 
  onSave, 
  onReset,
  onViewSchemaList,
  viewSchemaListUrl,
  saving = false,
  saveDisabled = false,
  saveDisabledReason,
  backLabel = getT(TRANSLATION_KEYS.SCHEMA_BUTTON_BACK_TO_SCHEMAS),
  saveLabel = getT(TRANSLATION_KEYS.SCHEMA_BUTTON_SAVE_SCHEMA),
  resetLabel = getT(TRANSLATION_KEYS.BUTTON_RESET),
  viewSchemaListLabel = getT(TRANSLATION_KEYS.BUTTON_VIEW_LIST),
  onRefresh,
  refreshing = false,
  refreshLabel = getT(TRANSLATION_KEYS.BUTTON_REFRESH),
  onPreview,
  previewLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_FORM),
  onEditWithAi,
  editWithAiLabel = getT(TRANSLATION_KEYS.SCHEMA_EDIT_WITH_AI),
  hasUnsavedChanges = false,
  unsavedChangesLabel = getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES),
}: SchemaActionsProps) {
  const BackIcon = useBackIcon();
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2 min-w-0 flex-wrap">
        {onBack && (
          <Button variant="outline" onClick={onBack} className="text-xs">
            <BackIcon className="h-4 w-4 md:me-2" />
            <span className="hidden md:inline">{backLabel}</span>
          </Button>
        )}
        {hasUnsavedChanges && (
          <Badge
            variant="outline"
            className="gap-1 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden />
            {unsavedChangesLabel}
          </Badge>
        )}
      </div>
      <div className="flex gap-2 ms-auto flex-wrap">
        {viewSchemaListUrl ? (
          <Link
            href={viewSchemaListUrl}
            className={cn(buttonVariants({ variant: 'outline' }), 'text-xs inline-flex items-center gap-2')}
          >
            <LayoutList className="h-4 w-4 md:me-2" />
            <span className="hidden md:inline">{viewSchemaListLabel}</span>
          </Link>
        ) : onViewSchemaList ? (
          // Fallback to onClick handler if URL is not provided
          <Button variant="outline" onClick={onViewSchemaList} className="text-xs">
            <LayoutList className="h-4 w-4 md:me-2" />
            <span className="hidden md:inline">{viewSchemaListLabel}</span>
          </Button>
        ) : null}
        {onPreview && (
          <Button
            variant="outline"
            onClick={onPreview}
            className="text-xs"
            title={previewLabel}
            aria-label={previewLabel}
          >
            <Eye className="h-4 w-4 md:me-2" />
            <span className="hidden md:inline">{previewLabel}</span>
          </Button>
        )}
        {onEditWithAi && (
          <Button
            variant="outline"
            onClick={onEditWithAi}
            className="text-xs"
            title={editWithAiLabel}
            aria-label={editWithAiLabel}
          >
            <Sparkles className="h-4 w-4 md:me-2" />
            <span className="hidden md:inline">{editWithAiLabel}</span>
          </Button>
        )}
        {onRefresh && (
          <Button
            variant="outline"
            onClick={onRefresh}
            disabled={refreshing}
            title={refreshLabel}
            className="text-xs"
          >
            <RefreshCw className={`h-4 w-4 md:me-2 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">{refreshLabel}</span>
          </Button>
        )}
        {onReset && (
          <Button variant="outline" onClick={onReset} className="text-xs">
            <RotateCcw className="h-4 w-4 md:me-2" />
            <span className="hidden md:inline">{resetLabel}</span>
          </Button>
        )}
        {onSave && (
          <Button
            onClick={onSave}
            disabled={saving || saveDisabled}
            className="text-xs"
            title={saveDisabled ? saveDisabledReason : undefined}
            aria-label={saveDisabled && saveDisabledReason ? saveDisabledReason : saveLabel}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 md:me-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 md:me-2" />
            )}
            <span className="hidden md:inline">{saveLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
}


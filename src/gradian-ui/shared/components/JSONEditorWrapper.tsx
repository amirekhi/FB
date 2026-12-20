'use client';

import { useMemo, useState } from 'react';
import {
  JsonEditor,
  githubDarkTheme,
  githubLightTheme,
  type CustomNodeDefinition,
  type CustomNodeProps,
  type ExternalTriggers,
  type JsonData,
} from 'json-edit-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import { CheckCircle2, AlertCircle } from 'lucide-react';

type JSONEditorWrapperProps = {
  label?: string;
  description?: string;
  value: Record<string, unknown> | unknown[];
  onChange: (value: Record<string, unknown> | unknown[]) => void;
  rootName?: string;
  className?: string;
  minHeight?: number;
  lightBackgroundClassName?: string;
  darkBackgroundClassName?: string;
};

function toSafeJsonObject(input: JsonData): Record<string, unknown> | unknown[] {
  if (Array.isArray(input)) return input;
  if (input && typeof input === 'object') return input as Record<string, unknown>;
  return {};
}

function SafeNumberNode({
  value,
  isEditing,
  setValue,
  handleKeyPress,
  setIsEditing,
  getStyles,
  nodeData,
}: CustomNodeProps) {
  const inputValue = value == null ? '' : String(value);
  const numberValue = Number(inputValue);
  const safeNumberValue = Number.isFinite(numberValue) ? numberValue : 0;

  if (!isEditing) {
    return (
      <span
        onDoubleClick={() => setIsEditing(true)}
        className="jer-value-number"
        style={getStyles('number', nodeData)}
      >
        {inputValue}
      </span>
    );
  }

  return (
    <input
      className="jer-input-number"
      type="text"
      name={nodeData.path.join('.')}
      value={inputValue}
      onChange={(event) => setValue(event.target.value.replace(/[^0-9.-]/g, ''))}
      autoFocus
      onFocus={(event) => setTimeout(() => event.target.select(), 10)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setValue(safeNumberValue + 1);
          return;
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setValue(safeNumberValue - 1);
          return;
        }
        handleKeyPress(event);
      }}
      style={{
        width: `${Math.max(inputValue.length, 1) / 1.5 + 2}em`,
        ...getStyles('input', nodeData),
      }}
    />
  );
}

const jsonEditorCustomNodeDefinitions: CustomNodeDefinition[] = [
  {
    condition: ({ value }) => typeof value === 'number',
    element: SafeNumberNode,
    showOnEdit: true,
    showOnView: true,
  },
];

export function JSONEditorStatus({ hasError }: { hasError: boolean }) {
  if (hasError) {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-rose-400/70 bg-rose-100 text-rose-800 dark:border-rose-500/70 dark:bg-rose-900/30 dark:text-rose-300"
      >
        <AlertCircle className="h-3.5 w-3.5" />
        Invalid JSON
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="gap-1 border-emerald-400/70 bg-emerald-100 text-emerald-800 dark:border-emerald-500/70 dark:bg-emerald-900/30 dark:text-emerald-300"
    >
      <CheckCircle2 className="h-3.5 w-3.5" />
      Valid JSON
    </Badge>
  );
}

export function JSONEditorActions({
  onFormat,
  onReset,
}: {
  onFormat: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onFormat}>
        Format
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onReset}>
        Reset
      </Button>
    </div>
  );
}

export function JSONEditorWrapper({
  label,
  description,
  value,
  onChange,
  rootName = 'root',
  className,
  minHeight = 280,
  lightBackgroundClassName = 'bg-background',
  darkBackgroundClassName = 'dark:bg-slate-950',
}: JSONEditorWrapperProps) {
  const { resolvedTheme } = useTheme();
  const [hasError, setHasError] = useState(false);
  const [snapshot, setSnapshot] = useState<Record<string, unknown> | unknown[]>(value);
  const [externalTriggers, setExternalTriggers] = useState<ExternalTriggers | undefined>(undefined);
  const theme = useMemo(
    () => (resolvedTheme === 'dark' ? githubDarkTheme : githubLightTheme),
    [resolvedTheme]
  );

  const editorData = useMemo(() => toSafeJsonObject(value), [value]);
  const hasCollectionItems = useMemo(() => {
    if (Array.isArray(editorData)) return editorData.length > 0;
    return Object.keys(editorData).length > 0;
  }, [editorData]);

  return (
    <div className={cn('space-y-2', className)}>
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2">
          <div className="min-w-0">
            {label ? <Label className="truncate">{label}</Label> : <Label>JSON Editor</Label>}
            {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <JSONEditorStatus hasError={hasError} />
            <JSONEditorActions
              onFormat={() => {
                setHasError(false);
                onChange(JSON.parse(JSON.stringify(editorData)) as Record<string, unknown> | unknown[]);
              }}
              onReset={() => {
                setHasError(false);
                onChange(snapshot);
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSnapshot(editorData)}
              className="text-xs"
            >
              Set reset point
            </Button>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-b border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2">
          <HierarchyExpandCollapseControls
            onExpandAll={() =>
              setExternalTriggers({
                collapse: { path: [], collapsed: false, includeChildren: true },
              })
            }
            onCollapseAll={() =>
              setExternalTriggers({
                collapse: { path: [], collapsed: true, includeChildren: true },
              })
            }
            expandDisabled={!hasCollectionItems}
            collapseDisabled={!hasCollectionItems}
            variant="outline"
            size="icon"
          />
        </div>
        <div
          className={cn(
            'overflow-auto p-2',
            lightBackgroundClassName,
            darkBackgroundClassName,
            resolvedTheme === 'dark' &&
              [
                '[&_input]:text-slate-100!',
                '[&_textarea]:text-slate-100!',
                '[&_input]:placeholder:text-slate-400!',
                '[&_textarea]:placeholder:text-slate-400!',
                '[&_input]:bg-slate-900/80!',
                '[&_textarea]:bg-slate-900/80!',
                '**:[[contenteditable="true"]]:text-slate-100!',
                '**:[[contenteditable="true"]]:bg-slate-900/70!',
                '**:[[contenteditable="true"]]:border-slate-700!',
              ].join(' ')
          )}
          style={{ minHeight }}
        >
          <JsonEditor
            data={editorData}
            setData={(next) => {
              const safe = toSafeJsonObject(next);
              setHasError(false);
              onChange(safe);
            }}
            onError={() => {
              setHasError(true);
            }}
            rootName={rootName}
            showCollectionCount="when-closed"
            enableClipboard
            collapse={false}
            indent={2}
            restrictDrag={false}
            theme={theme}
            maxWidth="100%"
            externalTriggers={externalTriggers}
            customNodeDefinitions={jsonEditorCustomNodeDefinitions}
          />
        </div>
      </div>
    </div>
  );
}


'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import type { FormSchema } from '../types/form-schema';
import { cn } from '@/lib/utils';

type Part11Schema = FormSchema & { '21cfrPart11'?: boolean };

interface SchemaCompliancePanelProps {
  schema: FormSchema;
  onUpdate: (updates: Partial<FormSchema>) => void;
  readonly?: boolean;
}

export function SchemaCompliancePanel({ schema, onUpdate, readonly = false }: SchemaCompliancePanelProps) {
  const [isIndexing, setIsIndexing] = useState(false);
  const part11 = (schema as Part11Schema)['21cfrPart11'] === true;
  const complianceHref = `/builder/compliance/business-schemas/${schema.id}`;

  const handleRegenerateIndex = async () => {
    setIsIndexing(true);
    const toastId = toast.loading('Regenerating compliance package…');

    try {
      const params = new URLSearchParams({ schemaIds: schema.id });
      const response = await fetch(`/api/compliance/index?${params.toString()}`, {
        method: 'POST',
      });
      const data = (await response.json()) as {
        success?: boolean;
        error?: string;
        stderr?: string;
      };

      if (!response.ok || !data.success) {
        toast.error(data.error || 'Failed to regenerate compliance package', {
          id: toastId,
          description: data.stderr?.slice(0, 200),
        });
        return;
      }

      toast.success('Compliance package regenerated', { id: toastId });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to regenerate compliance package', {
        id: toastId,
      });
    } finally {
      setIsIndexing(false);
    }
  };

  return (
    <Card
      className={cn(
        'overflow-hidden border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-white to-white',
        'dark:border-emerald-900/50 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900',
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
              21 CFR Part 11 — Business validation
            </CardTitle>
            <CardDescription className="mt-1 text-sm">
              Include this schema in the GxP business-schemas compliance package (URS, UAT, RTM). Save the schema,
              then regenerate the package below.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4 rounded-lg border border-emerald-100 bg-white/80 px-4 py-3 dark:border-emerald-900/40 dark:bg-slate-950/40">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">21 CFR Part 11 schema</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              When enabled, validation docs are generated under §14 Business Schemas.
            </p>
          </div>
          <Switch
            checked={part11}
            disabled={readonly}
            onCheckedChange={(checked) =>
              onUpdate({ ['21cfrPart11' as keyof FormSchema]: checked } as Partial<FormSchema>)
            }
            aria-label="21 CFR Part 11 schema"
          />
        </div>

        {part11 ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="default"
              className="w-full border-emerald-700 bg-emerald-700 hover:bg-emerald-800 sm:w-auto"
              disabled={readonly || isIndexing}
              onClick={() => void handleRegenerateIndex()}
            >
              {isIndexing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Regenerate compliance package
            </Button>
            <Button asChild variant="outline" className="w-full border-emerald-200 dark:border-emerald-800 sm:w-auto">
              <Link href={complianceHref} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Open compliance package
              </Link>
            </Button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enable the switch to generate and browse scope, URS, test cases, and UAT for this schema.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

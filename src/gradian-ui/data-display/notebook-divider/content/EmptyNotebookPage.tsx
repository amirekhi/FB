'use client';

interface EmptyNotebookPageProps {
  message?: string;
}

export function EmptyNotebookPage({
  message = 'Nothing to show here.',
}: EmptyNotebookPageProps) {
  return (
    <div className="flex h-full min-h-0 flex-1 items-center justify-center rounded-md border border-dashed border-border/70 bg-muted/25 px-3 py-4 text-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}

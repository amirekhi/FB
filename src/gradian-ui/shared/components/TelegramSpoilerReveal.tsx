'use client';

import {
  useEffect,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { EyeOff } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/lib/utils';

export type TelegramSpoilerVariant = 'secret' | 'design';

export interface TelegramSpoilerRevealProps {
  /** Hidden text revealed after peel (or always visible in design). */
  text: string;
  className?: string;
  /**
   * `secret` — frosted cover, click to reveal (view / data-entry).
   * `design` — content stays visible with dashed border + lock/eye (designer).
   */
  variant?: TelegramSpoilerVariant;
  /** When true, skip cover and show the text plainly. */
  revealed?: boolean;
  /**
   * When this value changes (e.g. view mode / “Hide secrets”),
   * the spoiler returns to the covered state.
   */
  resetKey?: string | number;
  /** Optional click after the secret is already revealed (e.g. edit fill value). */
  onRevealedClick?: () => void;
}

/**
 * Inline spoiler: peelable secret for readers, dashed lock badge for designers.
 */
export function TelegramSpoilerReveal({
  text,
  className,
  variant = 'secret',
  revealed: revealedProp = false,
  resetKey,
  onRevealedClick,
}: TelegramSpoilerRevealProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const value = String(text ?? '');
  const [hovered, setHovered] = useState(false);
  const [peeled, setPeeled] = useState(false);

  const open = revealedProp || peeled;
  const isDesign = variant === 'design';

  useEffect(() => {
    setPeeled(false);
    setHovered(false);
  }, [resetKey]);

  const label =
    getT(TRANSLATION_KEYS.LETTER_TEMPLATE_FMT_SPOILER, language, defaultLang) || 'Spoiler';

  if (!value) return null;

  if (isDesign) {
    return (
      <span
        title={label}
        aria-label={label}
        className={cn(
          'mx-0.5 inline-flex max-w-full items-center gap-1 align-baseline',
          'rounded-md border border-dashed border-amber-500/80 bg-amber-50/80 px-1.5 py-[2px]',
          'text-inherit leading-[inherit]',
          'dark:border-amber-400/70 dark:bg-amber-950/45',
          className,
        )}
      >
        <EyeOff
          className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300"
          strokeWidth={2.5}
          aria-hidden
        />
        <span className="min-w-0 whitespace-pre-wrap break-words">{value}</span>
      </span>
    );
  }

  const reveal = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (open) {
      onRevealedClick?.();
      return;
    }
    setPeeled(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) {
        onRevealedClick?.();
        return;
      }
      setPeeled(true);
    }
  };

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={open}
      onClick={reveal}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'group relative mx-0.5 inline-flex max-w-full cursor-pointer appearance-none border-0 p-0',
        'align-baseline font-[inherit] text-[length:inherit] leading-[inherit]',
        'rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50',
        'transition-transform duration-200 active:scale-[0.985]',
        className,
      )}
    >
      <span
        className={cn(
          'relative inline-flex max-w-full items-center overflow-hidden rounded-md',
          'border px-1.5 py-[2px] align-baseline',
          open
            ? 'border-slate-300/80 bg-gradient-to-b from-white via-slate-50 to-slate-100/90 text-inherit shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/15 dark:from-white/[0.08] dark:via-white/[0.05] dark:to-white/[0.03]'
            : 'border-zinc-700/40 bg-transparent dark:border-zinc-300/30',
        )}
      >
        {/* Keeps layout width; hidden until peeled */}
        <span
          className={cn(
            'relative z-[1] whitespace-pre-wrap break-words transition-opacity duration-300',
            open ? 'opacity-100' : 'opacity-0 select-none',
          )}
        >
          {value}
        </span>

        {/* Frosted secret cover (no CSS-var primary — avoids flat black when theme vars break) */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 z-[2] overflow-hidden rounded-[5px]',
            'flex items-center justify-center gap-1',
            'bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-950',
            'dark:from-zinc-200 dark:via-zinc-100 dark:to-zinc-300',
            'shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
            'transition-[clip-path,opacity,filter] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
            'motion-reduce:transition-none',
            open && 'opacity-0',
          )}
          style={{
            clipPath: open
              ? 'inset(0 100% 0 0)'
              : hovered
                ? 'inset(0 12% 0 0)'
                : 'inset(0 0 0 0)',
          }}
        >
          <span
            className="absolute inset-0 opacity-40 mix-blend-overlay"
            style={{
              backgroundImage:
                'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 180 180\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'g\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'1.1\' numOctaves=\'2\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23g)\'/%3E%3C/svg%3E")',
            }}
          />
          <span
            className="absolute inset-0 opacity-[0.22]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-32deg, rgba(255,255,255,0.28) 0 1px, transparent 1px 5px)',
            }}
          />
          <EyeOff
            className={cn(
              'relative z-[1] h-3.5 w-3.5 shrink-0 text-white/90 drop-shadow-sm',
              'dark:text-zinc-800',
              hovered && 'scale-110',
              'transition-transform duration-200',
            )}
            strokeWidth={2.4}
          />
        </span>
      </span>
    </button>
  );
}

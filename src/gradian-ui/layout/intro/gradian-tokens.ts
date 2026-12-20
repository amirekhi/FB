import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Intro design tokens (Tailwind + CVA).
 *
 * Pattern for embedded app widgets (AiBuilder, markdown, forms):
 * 1. Wrap in `gradianEmbeddedAppShell` (adds `.gradian-app-island` + light shadcn vars).
 * 2. Use `gradianAppSurface({ role: '…' })` — always `light dark:dark` pairs.
 * 3. Inside the island, `dark:` is disabled (globals.css @custom-variant) so only light applies.
 *
 * Intro chrome (hero, footer, pitch blocks) uses `gradianSurface` / `gradianText` with pitch tokens.
 */

/** Intro shell — fixed light palette, isolated from app theme */
export const gradianIntroShell = cva(
  'flex min-h-screen flex-col scroll-smooth font-estedad bg-pitch-ink-50 text-pitch-ink-900 color-scheme-light isolation-isolate',
  {
    variants: {
      /** Use under an app scrollport (`/webpages`) so content does not force an extra viewport of height. */
      nest: {
        true: 'min-h-0',
        false: '',
      },
    },
    defaultVariants: {
      nest: false,
    },
  },
);

/** @deprecated Use `cfrShell` from `@/gradian-ui/compliance/compliance-tokens` */
export const gradianComplianceShell = cva(
  'compliance-gradian flex min-h-screen flex-col scroll-smooth font-sans isolation-isolate bg-emerald-50/30 text-pitch-ink-900 dark:bg-slate-950 dark:text-slate-100'
);

export const gradianSurface = cva('', {
  variants: {
    variant: {
      light: 'bg-pitch-ink-0 text-pitch-ink-900',
      muted: 'bg-pitch-ink-50 text-pitch-ink-900',
      lavender:
        'bg-[radial-gradient(55%_48%_at_12%_0%,rgba(139,92,246,0.12)_0%,transparent_58%),radial-gradient(45%_40%_at_92%_8%,rgba(251,146,60,0.08)_0%,transparent_52%)] bg-pitch-ink-50 text-pitch-ink-900',
      dark: 'bg-[#0e0e10] text-white',
      canvas: 'bg-pitch-canvas text-white',
      hero: 'bg-[#0e0e10] text-white',
      chartPanel: 'bg-pitch-canvas text-white',
      cardSoft: 'bg-pitch-card-soft text-pitch-ink-900',
      onLight: 'bg-pitch-ink-0 text-pitch-ink-900 color-scheme-light',
    },
  },
  defaultVariants: { variant: 'light' },
});

export type GradianSurfaceVariant = NonNullable<VariantProps<typeof gradianSurface>['variant']>;

export const gradianText = cva('', {
  variants: {
    role: {
      headingLight: 'text-pitch-ink-900',
      headingDark: 'text-pitch-violet-200',
      bodyLight: 'text-pitch-ink-500',
      bodyDark: 'text-white/88',
      mutedLight: 'text-pitch-ink-400',
      mutedDark: 'text-white/72',
      heroTitle: 'text-white',
      pageTitle: 'text-white',
      eyebrowViolet: 'text-pitch-violet-500',
      eyebrowLight: 'text-pitch-violet-200',
      primary: 'text-pitch-ink-900',
      secondary: 'text-pitch-ink-500',
      muted: 'text-pitch-ink-400',
      brand: 'text-pitch-violet-500',
      brandDeep: 'text-pitch-violet-700',
    },
  },
});

export type GradianTextRole = NonNullable<VariantProps<typeof gradianText>['role']>;

export const gradianIcon = cva('', {
  variants: {
    role: {
      brand: 'text-pitch-violet-500',
      muted: 'text-pitch-ink-500',
    },
  },
});

export const gradianButton = cva(
  'inline-flex items-center justify-center gap-2 rounded-full font-bold transition duration-150 active:scale-[0.98]',
  {
    variants: {
      variant: {
        /** Primary CTA — solid violet (no gradient). Legacy name `lime` kept for call sites. */
        lime: 'bg-violet-600 text-white hover:bg-violet-500',
        violet: 'bg-slate-900 text-white hover:bg-slate-800',
        white: 'bg-white text-slate-900 hover:bg-slate-50',
        ghost: 'bg-transparent text-white ring-1 ring-inset ring-white/20 hover:bg-white/10',
      },
      size: {
        sm: 'px-4 py-2 text-sm',
        md: 'px-5 py-2.5 text-sm',
        lg: 'px-6 py-3 text-base',
      },
    },
    defaultVariants: { variant: 'lime', size: 'md' },
  }
);

export type GradianButtonVariant = NonNullable<VariantProps<typeof gradianButton>['variant']>;
export type GradianButtonSize = NonNullable<VariantProps<typeof gradianButton>['size']>;

/** Intro tab strip — inherits shared aurora tray (no extra wash layer). */
export const gradianTabsList =
  'border-pitch-violet-200/70 text-pitch-ink-900 dark:border-white/12 dark:text-slate-200';
export const gradianTabsTrigger =
  'text-pitch-ink-500 bg-transparent data-[state=active]:bg-pitch-violet-500 data-[state=active]:text-white dark:data-[state=active]:bg-[#1a1a1d] dark:data-[state=active]:text-white dark:data-[state=active]:ring-1 dark:data-[state=active]:ring-white/12';
export const gradianTabsSkeleton =
  'border-pitch-violet-200 bg-[radial-gradient(130%_180%_at_6%_-50%,rgba(139,92,246,0.16)_0%,transparent_56%),linear-gradient(180deg,#f5f3ff_0%,#ede9fe_100%)]';

export const gradianLocaleShell = 'border-pitch-ink-200 bg-pitch-ink-50';
export const gradianLocaleActive = 'bg-pitch-ink-900 text-white shadow-sm';
export const gradianLocaleInactive = 'text-pitch-ink-500 hover:bg-white hover:text-pitch-ink-900';

export const gradianCatLabel = cva(
  'block w-full text-start font-pitch-mono text-xl uppercase tracking-widest transition duration-200 sm:text-2xl lg:text-3xl',
  {
    variants: {
      active: {
        true: 'text-white',
        false: 'text-pitch-violet-200/55 hover:text-pitch-violet-200/85',
      },
    },
  }
);

export const gradianOnLightSurface = cva('', {
  variants: {
    variant: {
      subtle: 'bg-pitch-ink-50',
      accent: 'bg-pitch-violet-50',
    },
  },
});

export const gradianBorder = 'border-pitch-ink-200';

export const gradianImageFrame = 'border-pitch-violet-100 bg-pitch-ink-50';
export const gradianImageEmpty = 'border-pitch-violet-200 bg-pitch-card-soft';
export const gradianImagePrompt = 'border-pitch-violet-100 bg-pitch-ink-0';

export const gradianIconBadge = 'bg-pitch-violet-100 text-pitch-violet-500';

export const gradianCardLift =
  'shadow-pitch-card transition duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:shadow-pitch-lift';

/** Product / mock frame — lift + media zoom (no 3D tilt). */
export const gradianVisualTilt =
  'gradian-visual-frame overflow-hidden rounded-2xl p-3 shadow-pitch-soft @sm:p-4';

export const GRADIAN_PREVIEW_GRADIENTS = {
  a: 'bg-gradient-to-br from-[#09090b] to-[#1a1a1d]',
  b: 'bg-gradient-to-br from-[#111113] to-[#09090b]',
  c: 'bg-gradient-to-br from-violet-950 to-[#09090b]',
  d: 'bg-gradient-to-br from-[#09090b] to-violet-900',
  e: 'bg-gradient-to-br from-violet-600 to-amber-500',
  f: 'bg-gradient-to-br from-violet-700 to-[#09090b]',
  g: 'bg-gradient-to-br from-amber-500 to-violet-600',
  h: 'bg-gradient-to-br from-[#09090b] to-violet-500',
  i: 'bg-gradient-to-br from-violet-800 to-amber-400',
} as const;

export type GradianPreviewGradient = keyof typeof GRADIAN_PREVIEW_GRADIENTS;

/** Light shadcn CSS variables for embedded app widgets (html.dark still cascades otherwise). */
export const gradianLightShadcnVars =
  '[--background:0_0%_100%] [--foreground:0_0%_14%] [--card:0_0%_100%] [--card-foreground:0_0%_14%] [--popover:0_0%_100%] [--popover-foreground:0_0%_14%] [--primary:0_0%_14%] [--primary-foreground:0_0%_98%] [--secondary:0_0%_96%] [--secondary-foreground:0_0%_14%] [--muted:0_0%_96%] [--muted-foreground:0_0%_40%] [--accent:151_100%_81%] [--accent-foreground:0_0%_14%] [--destructive:0_84.2%_60.2%] [--destructive-foreground:0_0%_98%] [--border:0_0%_90%] [--input:0_0%_90%] [--ring:0_0%_14%]';

/**
 * App UI surfaces — mirror AiBuilder / markdown / shadcn patterns.
 * Always pair light + dark; inside `.gradian-app-island` only the light side wins.
 */
export const gradianAppSurface = cva('', {
  variants: {
    role: {
      panel:
        'rounded-xl border border-gray-200 bg-white text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100',
      panelMuted:
        'rounded-lg border border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-900/50 dark:text-gray-400',
      toolbar:
        'rounded-lg border border-gray-200 bg-gray-50 p-3 text-gray-700 dark:border-gray-700 dark:bg-gray-900/50 dark:text-gray-300',
      input:
        'border border-gray-200 bg-white text-gray-900 placeholder:text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500',
      textarea:
        'border border-violet-200 bg-gray-50 text-gray-900 placeholder:text-gray-400 dark:border-violet-800 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500',
      heading: 'text-xl font-semibold text-gray-900 dark:text-gray-100',
      label: 'text-sm font-medium text-violet-600 dark:text-violet-400',
      body: 'text-sm text-gray-600 dark:text-gray-400',
      prose:
        'prose prose-lg max-w-none text-gray-700 prose-headings:text-gray-900 prose-p:text-gray-700 dark:prose-invert dark:text-gray-300',
      blockquote:
        'rounded-lg border-s-4 border-violet-500 bg-violet-50 px-4 py-3 text-gray-700 dark:border-violet-400 dark:bg-violet-950/30 dark:text-gray-300',
      btnOutline:
        'border border-gray-200 bg-white text-violet-600 hover:bg-violet-50 hover:border-violet-200 dark:border-gray-700 dark:bg-gray-800 dark:text-violet-400 dark:hover:bg-violet-950/30',
      btnPrimary:
        'bg-violet-600 text-white hover:bg-violet-500',
    },
  },
});

export type GradianAppSurfaceRole = NonNullable<VariantProps<typeof gradianAppSurface>['role']>;

/** Hook class — `dark:` utilities are disabled inside (see globals.css @custom-variant dark). */
export const GRADIAN_APP_ISLAND = 'gradian-app-island';

/** @deprecated Use GRADIAN_APP_ISLAND */
export const GRADIAN_SHOWCASE_AI_ISLAND = GRADIAN_APP_ISLAND;

/** Wrapper for any live app widget embedded on intro showcase pages. */
export const gradianEmbeddedAppShell = cva(
  cn(
    GRADIAN_APP_ISLAND,
    gradianLightShadcnVars,
    gradianSurface({ variant: 'onLight' }),
    'overflow-hidden rounded-3xl border border-pitch-violet-100 shadow-pitch-card'
  ),
  {
    variants: {
      padding: {
        sm: 'p-4 sm:p-6',
        md: 'p-6 sm:p-8',
        none: '',
      },
    },
    defaultVariants: { padding: 'sm' },
  }
);

export const gradianShowcaseAiCallout = cn(
  'rounded-2xl border px-4 py-3 text-sm',
  'bg-pitch-violet-50 border-pitch-violet-200',
  gradianSurface({ variant: 'onLight' })
);

/** AI showcase — live AiBuilder on intro pages */
export const gradianShowcaseAiShell = gradianEmbeddedAppShell({ padding: 'sm' });

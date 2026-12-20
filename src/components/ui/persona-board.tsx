'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Target, AlertTriangle, Sparkles, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  formatPersonaGenderLabel,
  type PersonaGender,
} from '@/components/ui/persona-avatar.util';

export type PersonaAccent = 'violet' | 'lime';
export type { PersonaGender };

export type PersonaMotivation = {
  label: string;
  value: number;
};

export type PersonaSpectrum = {
  left: string;
  right: string;
  value: number;
};

export type PersonaBenefit = {
  title: string;
  body: string;
};

export type PersonaBoardItem = {
  id: string;
  accent?: PersonaAccent;
  avatarTone?: string;
  avatarUrl?: string;
  /** Drives avatar band: male → /avatar/1–50, female → /avatar/51–100. */
  gender?: PersonaGender;
  name: string;
  role: string;
  roleShort?: string;
  /** Years of professional experience (not chronological age). */
  experienceYears?: number | string;
  education?: string;
  occupation?: string;
  focus?: string;
  summary?: string;
  keywords?: string[];
  bio?: string;
  /** Preferred ways to reach / brief this persona. */
  preferredChannels?: string[];
  motivations?: PersonaMotivation[];
  frustrations?: string[];
  goals?: string[];
  personality?: PersonaSpectrum[];
  focusAreas?: PersonaMotivation[];
  benefits?: PersonaBenefit[];
};

export type PersonaBoardLabels = {
  buyerPersona?: string;
  gender?: string;
  experienceYears?: string;
  education?: string;
  occupation?: string;
  focus?: string;
  bio?: string;
  preferredChannels?: string;
  motivations?: string;
  focusAreas?: string;
  frustrations?: string;
  goals?: string;
  personality?: string;
  benefits?: string;
};

export type PersonaBoardProps = {
  personas: PersonaBoardItem[];
  /** Optional section eyebrow above the board. */
  eyebrow?: string;
  /** Optional section title above the board. */
  title?: string;
  /** Optional section subtitle above the board. */
  subtitle?: string;
  labels?: PersonaBoardLabels;
  activeId?: string;
  onSelect?: (id: string) => void;
  className?: string;
  id?: string;
  reduceMotion?: boolean;
};

const AVATAR_TONES: Record<string, string> = {
  lavender: 'from-pitch-violet-200 to-pitch-violet-400 text-pitch-violet-900',
  violet: 'from-pitch-violet-500 to-pitch-violet-700 text-white',
  ink: 'from-pitch-ink-700 to-pitch-ink-900 text-pitch-lime-300',
  rose: 'from-[#f0c4d8] to-[#c45b8a] text-white',
  cyan: 'from-[#9ad7e8] to-[#2a8fa8] text-white',
  amber: 'from-[#f0d4a0] to-[#c4872a] text-pitch-ink-900',
  teal: 'from-[#9fd4c8] to-[#2f7a6c] text-white',
};

const DEFAULT_LABELS: Required<PersonaBoardLabels> = {
  buyerPersona: 'BUYER PERSONA',
  gender: 'Gender',
  experienceYears: 'Experience years',
  education: 'Education',
  occupation: 'Occupation',
  focus: 'Focus',
  bio: 'Bio',
  preferredChannels: 'Preferred channels',
  motivations: 'Motivations',
  focusAreas: 'Focus areas',
  frustrations: 'Frustrations',
  goals: 'Goals',
  personality: 'Personality',
  benefits: 'Benefits',
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function BarRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: PersonaAccent;
}) {
  const fill = accent === 'lime' ? 'bg-pitch-lime-300' : 'bg-pitch-violet-500';
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-pitch-ink-800">{label}</span>
        <span className="font-pitch-mono text-[11px] tabular-nums text-pitch-ink-500">{value}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-pitch-ink-100">
        <motion.div
          className={cn('h-full rounded-full', fill)}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}

function SpectrumRow({
  left,
  right,
  value,
}: {
  left: string;
  right: string;
  value: number;
}) {
  const clamped = Math.max(4, Math.min(96, value));
  return (
    <div>
      <div className="mb-2 flex justify-between gap-2 text-[11px] font-medium uppercase tracking-wide text-pitch-ink-500">
        <span>{left}</span>
        <span>{right}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-gradient-to-r from-pitch-violet-200 via-pitch-ink-100 to-pitch-lime-300">
        <motion.span
          className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-pitch-violet-600 shadow-sm"
          style={{ left: `calc(${clamped}% - 7px)` }}
          layout
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        />
      </div>
    </div>
  );
}

function PersonaAvatar({
  persona,
  name,
  size = 'md',
}: {
  persona: PersonaBoardItem;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const tone = AVATAR_TONES[persona.avatarTone ?? ''] ?? AVATAR_TONES.violet;
  const sizeClass =
    size === 'lg' ? 'size-24 sm:size-28' : size === 'sm' ? 'size-11' : 'size-14';
  const px = size === 'lg' ? 112 : size === 'sm' ? 44 : 56;
  const textClass = size === 'lg' ? 'text-2xl sm:text-3xl' : size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden rounded-full ring-2 ring-white/70 shadow-md',
        sizeClass,
        failed || !persona.avatarUrl
          ? cn('flex items-center justify-center bg-gradient-to-br font-pitch-display font-bold', tone, textClass)
          : 'bg-pitch-ink-50',
      )}
      aria-hidden
    >
      {!failed && persona.avatarUrl ? (
        <Image
          src={persona.avatarUrl}
          alt=""
          width={px}
          height={px}
          className="size-full object-cover"
          onError={() => setFailed(true)}
          unoptimized
        />
      ) : (
        initials(name)
      )}
    </div>
  );
}

/** Buyer persona deep-dive board — one persona or a selectable roster. */
export function PersonaBoard({
  personas,
  eyebrow,
  title,
  subtitle,
  labels: labelsProp,
  activeId: controlledId,
  onSelect,
  className,
  id = 'persona-board',
  reduceMotion,
}: PersonaBoardProps) {
  const prefersReduced = useReducedMotion();
  const reduced = reduceMotion ?? Boolean(prefersReduced);
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const singlePersona = personas.length === 1;

  const [uncontrolledId, setUncontrolledId] = useState(personas[0]?.id ?? '');
  const activeId = controlledId ?? uncontrolledId;
  const setActiveId = (nextId: string) => {
    onSelect?.(nextId);
    if (controlledId === undefined) setUncontrolledId(nextId);
  };

  const active = useMemo(
    () => personas.find((p) => p.id === activeId) ?? personas[0],
    [activeId, personas],
  );

  if (!active) return null;

  const accent: PersonaAccent = active.accent === 'lime' ? 'lime' : 'violet';
  const genderLocale = labels.gender === 'جنسیت' ? 'fa' : 'en';
  const genderLabel = formatPersonaGenderLabel(active.gender, genderLocale);
  const metaRows = [
    genderLabel ? { k: labels.gender, v: genderLabel } : null,
    active.experienceYears != null && active.experienceYears !== ''
      ? { k: labels.experienceYears, v: String(active.experienceYears) }
      : null,
    active.education ? { k: labels.education, v: active.education } : null,
    active.occupation ? { k: labels.occupation, v: active.occupation } : null,
    active.focus ? { k: labels.focus, v: active.focus } : null,
  ].filter(Boolean) as { k: string; v: string }[];

  return (
    <section
      id={id}
      data-gradian-persona-board=""
      className={cn(
        '@container mx-auto w-full min-w-0 max-w-7xl',
        singlePersona && 'max-w-5xl',
        className,
      )}
    >
      {/* Compact print roster — every persona on one block (PDF / Ctrl+P). */}
      <div data-gradian-persona-print-roster="" className="hidden space-y-2">
        {(title || eyebrow) && (
          <p className="font-pitch-display text-sm font-bold text-pitch-ink-900">
            {title || eyebrow}
          </p>
        )}
        {personas.map((persona) => (
          <div
            key={`print-${persona.id}`}
            className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
          >
            <PersonaAvatar persona={persona} name={persona.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p dir="auto" className="text-[11px] font-bold leading-tight text-pitch-ink-900">
                {persona.name}
              </p>
              <p dir="auto" className="text-[10px] leading-tight text-pitch-ink-600">
                {persona.role}
                {persona.experienceYears != null && persona.experienceYears !== ''
                  ? ` · ${persona.experienceYears}y`
                  : ''}
              </p>
              {persona.summary ? (
                <p dir="auto" className="mt-0.5 text-[10px] leading-snug text-pitch-ink-500">
                  {persona.summary}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div data-gradian-persona-screen="">
      {(eyebrow || title || subtitle) && (
        <header className={cn('mb-8 text-center', singlePersona ? 'mx-auto max-w-2xl' : 'mx-auto max-w-3xl')}>
          {eyebrow ? (
            <p className="font-pitch-mono text-xs tracking-[0.2em] text-pitch-violet-600">{eyebrow}</p>
          ) : null}
          {title ? (
            <h2
              dir="auto"
              className="font-pitch-display mt-3 text-3xl font-bold tracking-pitch-tightest text-pitch-ink-900 sm:text-4xl"
            >
              {title}
            </h2>
          ) : null}
          {subtitle ? (
            <p dir="auto" className="mx-auto mt-4 max-w-2xl text-base text-pitch-ink-600 sm:text-lg">
              {subtitle}
            </p>
          ) : null}
        </header>
      )}

      {!singlePersona ? (
        <div className="flex gap-2 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:justify-center sm:overflow-visible">
          {personas.map((persona) => {
            const selected = persona.id === active.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => setActiveId(persona.id)}
                aria-pressed={selected}
                className={cn(
                  'flex min-w-[9.5rem] items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-start transition-colors',
                  selected
                    ? 'border-pitch-violet-400 bg-pitch-violet-600 text-white shadow-md'
                    : 'border-pitch-violet-100 bg-pitch-ink-0 text-pitch-ink-800 hover:border-pitch-violet-200 hover:bg-pitch-violet-50',
                )}
              >
                <PersonaAvatar persona={persona} name={persona.name} size="sm" />
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block truncate text-sm font-semibold',
                      selected ? 'text-white' : 'text-pitch-ink-900',
                    )}
                  >
                    {persona.roleShort || persona.role}
                  </span>
                  <span
                    className={cn(
                      'block truncate text-[11px]',
                      selected ? 'text-white/75' : 'text-pitch-ink-500',
                    )}
                  >
                    {persona.name}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        <motion.article
          key={active.id}
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            'overflow-hidden rounded-[1.75rem] border border-pitch-violet-100 bg-pitch-ink-0 shadow-pitch-card',
            !singlePersona && 'mt-8',
          )}
        >
          <header
            data-gradian-persona-hero=""
            className="relative overflow-hidden bg-pitch-ink-900 px-5 py-6 sm:px-8 sm:py-8"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-pitch-violet-500/30 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -start-10 bottom-0 size-40 rounded-full bg-pitch-lime-300/15 blur-2xl"
            />
            <div className="relative z-[1] grid gap-6 @3xl:grid-cols-[auto_1fr] @3xl:items-start @3xl:gap-10">
              <PersonaAvatar persona={active} name={active.name} size="lg" />
              <div className="min-w-0">
                <p className="font-pitch-mono text-[11px] tracking-[0.22em] text-pitch-lime-300">
                  {labels.buyerPersona}
                </p>
                <h3
                  dir="auto"
                  className="font-pitch-display mt-2 text-3xl font-bold tracking-pitch-tightest text-white sm:text-4xl"
                >
                  {active.name}
                </h3>
                <p dir="auto" className="mt-1 text-base text-white/80">
                  {active.role}
                </p>

                {metaRows.length > 0 ? (
                  <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2 @3xl:grid-cols-4">
                    {metaRows.map((row) => (
                      <div
                        key={row.k}
                        data-gradian-persona-meta-cell=""
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
                      >
                        <dt className="font-pitch-mono text-[10px] uppercase tracking-wider text-white/50">
                          {row.k}
                        </dt>
                        <dd dir="auto" className="mt-0.5 font-medium text-white">
                          {row.v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                {active.summary ? (
                  <p dir="auto" className="mt-5 max-w-3xl text-base leading-relaxed text-white/75">
                    {active.summary}
                  </p>
                ) : null}
              </div>
            </div>
          </header>

          {active.keywords && active.keywords.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-b border-pitch-violet-50 bg-pitch-violet-50/60 px-5 py-4 sm:px-8">
              {active.keywords.map((kw, i) => {
                const tones = [
                  'bg-pitch-violet-600 text-white',
                  'bg-pitch-violet-100 text-pitch-violet-800',
                  'bg-pitch-lime-300 text-pitch-ink-900',
                ];
                return (
                  <span
                    key={`${kw}-${i}`}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide',
                      tones[i % tones.length],
                    )}
                  >
                    {kw}
                  </span>
                );
              })}
            </div>
          ) : null}

          <div className="grid gap-0 @3xl:grid-cols-12">
            <div className="space-y-6 border-b border-pitch-violet-50 p-5 sm:p-7 @3xl:col-span-4 @3xl:border-b-0 @3xl:border-e">
              {active.bio ? (
                <section>
                  <p className="mb-2 inline-flex rounded-full bg-pitch-lime-300 px-3 py-1 text-xs font-bold uppercase tracking-wide text-pitch-ink-900">
                    {labels.bio}
                  </p>
                  <p dir="auto" className="text-sm leading-relaxed text-pitch-ink-600">
                    {active.bio}
                  </p>
                </section>
              ) : null}

              {active.preferredChannels && active.preferredChannels.length > 0 ? (
                <section>
                  <h4 className="flex items-center gap-2 font-pitch-display text-sm font-bold text-pitch-ink-900">
                    <MessageSquare className="size-4 text-pitch-violet-500" aria-hidden />
                    {labels.preferredChannels}
                  </h4>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {active.preferredChannels.map((channel) => (
                      <li
                        key={channel}
                        dir="auto"
                        className="rounded-full border border-pitch-violet-100 bg-pitch-ink-0 px-3 py-1.5 text-xs font-semibold text-pitch-violet-800 shadow-sm"
                      >
                        {channel}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {active.motivations && active.motivations.length > 0 ? (
                <section>
                  <h4 className="font-pitch-display text-sm font-bold text-pitch-ink-900">
                    {labels.motivations}
                  </h4>
                  <div className="mt-4 space-y-3.5">
                    {active.motivations.map((m) => (
                      <BarRow key={m.label} label={m.label} value={m.value} accent={accent} />
                    ))}
                  </div>
                </section>
              ) : null}

              {active.focusAreas && active.focusAreas.length > 0 ? (
                <section>
                  <h4 className="font-pitch-display text-sm font-bold text-pitch-ink-900">
                    {labels.focusAreas}
                  </h4>
                  <div className="mt-4 space-y-3.5">
                    {active.focusAreas.map((m) => (
                      <BarRow
                        key={m.label}
                        label={m.label}
                        value={m.value}
                        accent={accent === 'lime' ? 'violet' : 'lime'}
                      />
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            <div className="space-y-6 border-b border-pitch-violet-50 p-5 sm:p-7 @3xl:col-span-4 @3xl:border-b-0 @3xl:border-e">
              {active.frustrations && active.frustrations.length > 0 ? (
                <section>
                  <h4 className="flex items-center gap-2 font-pitch-display text-sm font-bold text-pitch-ink-900">
                    <AlertTriangle className="size-4 text-pitch-violet-500" aria-hidden />
                    {labels.frustrations}
                  </h4>
                  <ul className="mt-3 space-y-2.5">
                    {active.frustrations.map((item) => (
                      <li
                        key={item}
                        dir="auto"
                        className="rounded-xl border border-pitch-violet-50 bg-pitch-violet-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-pitch-ink-700"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {active.goals && active.goals.length > 0 ? (
                <section>
                  <h4 className="flex items-center gap-2 font-pitch-display text-sm font-bold text-pitch-ink-900">
                    <Target className="size-4 text-pitch-lime-600" aria-hidden />
                    {labels.goals}
                  </h4>
                  <ul className="mt-3 space-y-2.5">
                    {active.goals.map((item) => (
                      <li
                        key={item}
                        dir="auto"
                        className="rounded-xl border border-pitch-lime-200/60 bg-pitch-lime-50/80 px-3.5 py-2.5 text-sm leading-relaxed text-pitch-ink-700"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {active.personality && active.personality.length > 0 ? (
                <section>
                  <h4 className="font-pitch-display text-sm font-bold text-pitch-ink-900">
                    {labels.personality}
                  </h4>
                  <div className="mt-4 space-y-4">
                    {active.personality.map((row) => (
                      <SpectrumRow
                        key={`${row.left}-${row.right}`}
                        left={row.left}
                        right={row.right}
                        value={row.value}
                      />
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            <div className="space-y-4 bg-gradient-to-b from-pitch-violet-50/80 to-pitch-ink-0 p-5 sm:p-7 @3xl:col-span-4">
              {active.benefits && active.benefits.length > 0 ? (
                <>
                  <h4 className="flex items-center gap-2 font-pitch-display text-sm font-bold text-pitch-violet-800">
                    <Sparkles className="size-4 text-pitch-violet-600" aria-hidden />
                    {labels.benefits}
                  </h4>
                  <div className="space-y-3">
                    {active.benefits.map((benefit, index) => (
                      <motion.div
                        key={benefit.title}
                        initial={reduced ? false : { opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.06, duration: 0.35 }}
                        className="rounded-2xl border border-pitch-violet-100 bg-pitch-ink-0 p-4 shadow-sm"
                      >
                        <p className="font-pitch-mono text-[10px] tracking-[0.18em] text-pitch-violet-500">
                          {String(index + 1).padStart(2, '0')}
                        </p>
                        <h5
                          dir="auto"
                          className="mt-1 font-pitch-display text-base font-bold text-pitch-ink-900"
                        >
                          {benefit.title}
                        </h5>
                        <p dir="auto" className="mt-1.5 text-sm leading-relaxed text-pitch-ink-600">
                          {benefit.body}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </motion.article>
      </AnimatePresence>
      </div>
    </section>
  );
}

PersonaBoard.displayName = 'PersonaBoard';

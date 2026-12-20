'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { chartsTranslationKeys } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import {
  getDefaultLanguage,
  getT,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicExtendedColor } from '../../shared/palette';
import type { InfographicValueItem } from '../../shared/types';
import type { InfographicChartWordcloudProps } from '../types';

type PlacedWord = {
  label: string;
  value: number;
  x: number;
  y: number;
  fontSize: number;
  width: number;
  height: number;
  weight: number;
  color: string;
};

const VIEW_W = 920;
const VIEW_H = 440;
const PAD = 8;

function estimateWidth(label: string, fontSize: number): number {
  // Latin glyphs average ~0.55em; FA/Arabic presentation & CJK are nearer square.
  let units = 0;
  for (const ch of label) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      (code >= 0x0600 && code <= 0x06ff) ||
      (code >= 0x0750 && code <= 0x077f) ||
      (code >= 0x08a0 && code <= 0x08ff) ||
      (code >= 0xfb50 && code <= 0xfdff) ||
      (code >= 0xfe70 && code <= 0xfeff) ||
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf)
    ) {
      units += 1;
    } else {
      units += 0.55;
    }
  }
  return Math.max(fontSize * units + 6, fontSize * 1.1);
}

function overlaps(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  gap = 1,
): boolean {
  return !(
    a.x + a.width / 2 + gap < b.x - b.width / 2 ||
    a.x - a.width / 2 - gap > b.x + b.width / 2 ||
    a.y + a.height / 2 + gap < b.y - b.height / 2 ||
    a.y - a.height / 2 - gap > b.y + b.height / 2
  );
}

function inBounds(word: {
  x: number;
  y: number;
  width: number;
  height: number;
}): boolean {
  return (
    word.x - word.width / 2 >= PAD &&
    word.x + word.width / 2 <= VIEW_W - PAD &&
    word.y - word.height / 2 >= PAD &&
    word.y + word.height / 2 <= VIEW_H - PAD
  );
}

/** Re-normalize sizes against the current visible set (full or filtered). */
function relativeWeight(value: number, minV: number, maxV: number): number {
  if (maxV <= minV) return 1;
  return (value - minV) / (maxV - minV);
}

function layoutWordcloud(items: InfographicValueItem[]): PlacedWord[] {
  if (items.length === 0) return [];

  const values = items.map((i) => i.value);
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  // Fewer visible topics → wider type scale so relative ranking stays obvious
  const fontMin = items.length <= 8 ? 13 : 10;
  const fontSpan = items.length <= 8 ? 26 : 22;

  const ranked = [...items]
    .map((item, index) => {
      const t = relativeWeight(item.value, minV, maxV);
      const fontSize = fontMin + t * fontSpan;
      const width = estimateWidth(item.label, fontSize);
      const height = fontSize * 1.02;
      return {
        item,
        fontSize,
        width,
        height,
        weight: t,
        color: infographicExtendedColor(index),
      };
    })
    .sort((a, b) => b.item.value - a.item.value);

  const placed: PlacedWord[] = [];
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2;

  ranked.forEach((entry, index) => {
    if (index === 0) {
      placed.push({
        label: entry.item.label,
        value: entry.item.value,
        x: cx,
        y: cy,
        fontSize: entry.fontSize,
        width: entry.width,
        height: entry.height,
        weight: entry.weight,
        color: entry.color,
      });
      return;
    }

    let found: PlacedWord | null = null;
    for (let step = 0; step < 1400 && !found; step += 1) {
      const angle = step * 0.28;
      const radius = 3 + step * 0.68;
      const x = cx + Math.cos(angle) * radius * 1.28;
      const y = cy + Math.sin(angle) * radius * 0.72;
      const candidate: PlacedWord = {
        label: entry.item.label,
        value: entry.item.value,
        x,
        y,
        fontSize: entry.fontSize,
        width: entry.width,
        height: entry.height,
        weight: entry.weight,
        color: entry.color,
      };
      if (!inBounds(candidate)) continue;
      if (placed.some((p) => overlaps(candidate, p))) continue;
      found = candidate;
    }

    if (found) {
      placed.push(found);
    } else {
      const fontSize = Math.max(9, entry.fontSize * 0.7);
      placed.push({
        label: entry.item.label,
        value: entry.item.value,
        x: PAD + estimateWidth(entry.item.label, fontSize) / 2 + (index % 7) * 14,
        y: PAD + 10 + (index % 11) * 12,
        fontSize,
        width: estimateWidth(entry.item.label, fontSize),
        height: fontSize * 1.02,
        weight: entry.weight,
        color: entry.color,
      });
    }
  });

  return placed;
}

function CloudWord({ word }: { word: PlacedWord }) {
  const fontWeight = word.weight > 0.66 ? 800 : word.weight > 0.33 ? 700 : 600;
  const opacity = 0.62 + word.weight * 0.38;

  return (
    <Tooltip delayDuration={180}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md px-0.5 py-0 outline-none transition hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-slate-400/40"
          style={{
            left: `${(word.x / VIEW_W) * 100}%`,
            top: `${(word.y / VIEW_H) * 100}%`,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: `clamp(0.62rem, ${word.fontSize * 0.11}cqw, ${word.fontSize}px)`,
            fontWeight,
            color: word.color,
            opacity,
          }}
        >
          {word.label}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8} className="max-w-xs px-3 py-2">
        <div className="flex flex-col gap-0.5" style={{ fontFamily: CHART_FONT_FAMILY }}>
          <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
            {word.label}
          </span>
          <span className="text-base font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
            {word.value}
          </span>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export function InfographicChartWordcloud({
  config,
  className,
}: InfographicChartWordcloudProps) {
  const [query, setQuery] = useState('');
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const searchPlaceholder = getT(
    chartsTranslationKeys.CHART_WORDCLOUD_SEARCH_PLACEHOLDER,
    language,
    defaultLang,
  );
  const searchAria = getT(
    chartsTranslationKeys.CHART_WORDCLOUD_SEARCH_ARIA,
    language,
    defaultLang,
  );
  const emptyMessage = getT(
    chartsTranslationKeys.CHART_WORDCLOUD_SEARCH_EMPTY,
    language,
    defaultLang,
  ).replace(/\{query\}/g, query.trim());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return config.values;
    return config.values.filter((item) =>
      item.label.toLowerCase().includes(q),
    );
  }, [config.values, query]);

  const words = useMemo(() => layoutWordcloud(filtered), [filtered]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <div className="relative mx-auto mb-4 w-full max-w-md">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchAria}
          className={cn(
            'w-full rounded-full border border-slate-200 bg-white/90 py-2.5 ps-10 pe-4',
            'text-sm text-slate-800 shadow-sm outline-none transition',
            'placeholder:text-slate-400',
            'focus:border-slate-300 focus:ring-2 focus:ring-slate-200/80',
            'dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100',
            'dark:placeholder:text-slate-500 dark:focus:border-slate-600 dark:focus:ring-slate-700/60',
          )}
          style={{ fontFamily: CHART_FONT_FAMILY }}
        />
      </div>

      <TooltipProvider delayDuration={180}>
        {words.length === 0 ? (
          <p
            className="mx-auto max-w-md py-10 text-center text-sm text-slate-500 dark:text-slate-400"
            style={{ fontFamily: CHART_FONT_FAMILY }}
          >
            {emptyMessage}
          </p>
        ) : (
          <div className="mx-auto w-full max-w-5xl overflow-x-auto">
            <div
              className="relative mx-auto w-full overflow-hidden"
              style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}`, containerType: 'inline-size' }}
            >
              {words.map((word, index) => (
                <CloudWord key={`${word.label}-${index}`} word={word} />
              ))}
            </div>
          </div>
        )}
      </TooltipProvider>

      <ul className="sr-only">
        {config.values.map((item, index) => (
          <li key={`${item.label}-${index}`}>
            {item.label}: {item.value}
          </li>
        ))}
      </ul>
    </figure>
  );
}

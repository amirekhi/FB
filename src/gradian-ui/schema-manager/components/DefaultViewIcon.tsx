'use client';

import React from 'react';
import { LayoutTemplate } from 'lucide-react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/gradian-ui/shared/utils';
import {
  COLOR_PICKER_SWATCH_BG_CLASS,
  getColorPickerBadgeVariant,
  isColorPickerOptionId,
  normalizeColorPickerValue,
} from '@/gradian-ui/form-builder/form-elements/utils/color-picker-options';

type Props = {
  icon?: string | null;
  color?: string | null;
  className?: string;
  iconClassName?: string;
  size?: 'sm' | 'md';
};

export function DefaultViewIcon({
  icon,
  color,
  className,
  iconClassName,
  size = 'md',
}: Props) {
  const colorId = normalizeColorPickerValue(color ?? undefined);
  const hasColor = Boolean(colorId && isColorPickerOptionId(colorId));
  const bgClass = hasColor
    ? COLOR_PICKER_SWATCH_BG_CLASS[getColorPickerBadgeVariant(colorId!)]
    : undefined;
  const iconName = typeof icon === 'string' ? icon.trim() : '';
  const boxSize = size === 'sm' ? 'h-6 w-6 rounded-md' : 'h-7 w-7 rounded-lg';
  const glyphSize = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const glyphTone = hasColor
    ? 'text-white'
    : 'text-slate-500 dark:text-slate-400';

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        boxSize,
        bgClass ?? 'bg-slate-200/90 dark:bg-slate-700/80',
        className,
      )}
      aria-hidden
    >
      {iconName ? (
        <IconRenderer
          iconName={iconName}
          className={cn(glyphSize, glyphTone, iconClassName)}
        />
      ) : (
        <LayoutTemplate className={cn(glyphSize, glyphTone, iconClassName)} />
      )}
    </span>
  );
}

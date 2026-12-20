// Badge Component

import React from 'react';
import { Badge as RadixBadge } from '../../../../components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '../../../../components/ui/tooltip';
import { BadgeProps } from '../types';
import { cn } from '../../../shared/utils';

// Helper to get pastel badge classes from Tailwind color name
const getPastelBadgeClasses = (color: string): string => {
  // Tailwind needs full class strings at build time — keep an explicit map.
  const colorMap: Record<string, string> = {
    violet: 'bg-violet-50 text-violet-700 border border-violet-100/90 dark:bg-violet-500/20 dark:text-violet-100 dark:border-violet-400/35 hover:bg-violet-100 dark:hover:bg-violet-500/30 transition-colors',
    emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-100/90 dark:bg-emerald-500/20 dark:text-emerald-100 dark:border-emerald-400/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/30 transition-colors',
    yellow: 'bg-yellow-50 text-yellow-700 border border-yellow-100/90 dark:bg-yellow-500/20 dark:text-yellow-100 dark:border-yellow-400/35 hover:bg-yellow-100 dark:hover:bg-yellow-500/30 transition-colors',
    red: 'bg-red-50 text-red-700 border border-red-100/90 dark:bg-red-500/20 dark:text-red-100 dark:border-red-400/35 hover:bg-red-100 dark:hover:bg-red-500/30 transition-colors',
    green: 'bg-green-50 text-green-700 border border-green-100/90 dark:bg-green-500/20 dark:text-green-100 dark:border-green-400/35 hover:bg-green-100 dark:hover:bg-green-500/30 transition-colors',
    blue: 'bg-blue-50 text-blue-700 border border-blue-100/90 dark:bg-blue-500/20 dark:text-blue-100 dark:border-blue-400/35 hover:bg-blue-100 dark:hover:bg-blue-500/30 transition-colors',
    indigo: 'bg-indigo-50 text-indigo-700 border border-indigo-100/90 dark:bg-indigo-500/20 dark:text-indigo-100 dark:border-indigo-400/35 hover:bg-indigo-100 dark:hover:bg-indigo-500/30 transition-colors',
    purple: 'bg-purple-50 text-purple-700 border border-purple-100/90 dark:bg-purple-500/20 dark:text-purple-100 dark:border-purple-400/35 hover:bg-purple-100 dark:hover:bg-purple-500/30 transition-colors',
    pink: 'bg-pink-50 text-pink-700 border border-pink-100/90 dark:bg-pink-500/20 dark:text-pink-100 dark:border-pink-400/35 hover:bg-pink-100 dark:hover:bg-pink-500/30 transition-colors',
    orange: 'bg-orange-50 text-orange-700 border border-orange-100/90 dark:bg-orange-500/20 dark:text-orange-100 dark:border-orange-400/35 hover:bg-orange-100 dark:hover:bg-orange-500/30 transition-colors',
    amber: 'bg-amber-50 text-amber-700 border border-amber-100/90 dark:bg-amber-500/20 dark:text-amber-100 dark:border-amber-400/35 hover:bg-amber-100 dark:hover:bg-amber-500/30 transition-colors',
    teal: 'bg-teal-50 text-teal-700 border border-teal-100/90 dark:bg-teal-500/20 dark:text-teal-100 dark:border-teal-400/35 hover:bg-teal-100 dark:hover:bg-teal-500/30 transition-colors',
    cyan: 'bg-cyan-50 text-cyan-700 border border-cyan-100/90 dark:bg-cyan-500/20 dark:text-cyan-100 dark:border-cyan-400/35 hover:bg-cyan-100 dark:hover:bg-cyan-500/30 transition-colors',
    sky: 'bg-sky-50 text-sky-700 border border-sky-100/90 dark:bg-sky-500/20 dark:text-sky-100 dark:border-sky-400/35 hover:bg-sky-100 dark:hover:bg-sky-500/30 transition-colors',
    slate: 'bg-slate-50 text-slate-700 border border-slate-100/90 dark:bg-slate-500/20 dark:text-slate-100 dark:border-slate-400/35 hover:bg-slate-100 dark:hover:bg-slate-500/30 transition-colors',
    gray: 'bg-slate-50 text-slate-700 border border-slate-100/90 dark:bg-slate-500/20 dark:text-slate-100 dark:border-slate-400/35 hover:bg-slate-100 dark:hover:bg-slate-500/30 transition-colors',
    zinc: 'bg-zinc-50 text-zinc-700 border border-zinc-100/90 dark:bg-zinc-500/20 dark:text-zinc-100 dark:border-zinc-400/35 hover:bg-zinc-100 dark:hover:bg-zinc-500/30 transition-colors',
    rose: 'bg-rose-50 text-rose-700 border border-rose-100/90 dark:bg-rose-500/20 dark:text-rose-100 dark:border-rose-400/35 hover:bg-rose-100 dark:hover:bg-rose-500/30 transition-colors',
    fuchsia: 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-100/90 dark:bg-fuchsia-500/20 dark:text-fuchsia-100 dark:border-fuchsia-400/35 hover:bg-fuchsia-100 dark:hover:bg-fuchsia-500/30 transition-colors',
    lime: 'bg-lime-50 text-lime-700 border border-lime-100/90 dark:bg-lime-500/20 dark:text-lime-100 dark:border-lime-400/35 hover:bg-lime-100 dark:hover:bg-lime-500/30 transition-colors',
    stone: 'bg-stone-50 text-stone-700 border border-stone-100/90 dark:bg-stone-500/20 dark:text-stone-100 dark:border-stone-400/35 hover:bg-stone-100 dark:hover:bg-stone-500/30 transition-colors',
    neutral: 'bg-neutral-50 text-neutral-700 border border-neutral-100/90 dark:bg-neutral-500/20 dark:text-neutral-100 dark:border-neutral-400/35 hover:bg-neutral-100 dark:hover:bg-neutral-500/30 transition-colors',
  };

  return colorMap[color.toLowerCase()] || colorMap.gray;
};

const getBadgeDotClasses = (color?: string, variant?: string): string => {
  const key = (color || variant || 'gray').toLowerCase();
  const map: Record<string, string> = {
    emerald: 'bg-emerald-500 dark:bg-emerald-300',
    green: 'bg-green-500 dark:bg-green-300',
    success: 'bg-green-500 dark:bg-green-300',
    amber: 'bg-amber-500 dark:bg-amber-300',
    yellow: 'bg-yellow-500 dark:bg-yellow-300',
    warning: 'bg-yellow-500 dark:bg-yellow-300',
    orange: 'bg-orange-500 dark:bg-orange-300',
    red: 'bg-red-500 dark:bg-red-300',
    danger: 'bg-red-500 dark:bg-red-300',
    blue: 'bg-blue-500 dark:bg-blue-300',
    primary: 'bg-blue-500 dark:bg-blue-300',
    sky: 'bg-sky-500 dark:bg-sky-300',
    cyan: 'bg-cyan-500 dark:bg-cyan-300',
    teal: 'bg-teal-500 dark:bg-teal-300',
    violet: 'bg-violet-500 dark:bg-violet-300',
    purple: 'bg-purple-500 dark:bg-purple-300',
    indigo: 'bg-indigo-500 dark:bg-indigo-300',
    pink: 'bg-pink-500 dark:bg-pink-300',
    rose: 'bg-rose-500 dark:bg-rose-300',
    slate: 'bg-slate-500 dark:bg-slate-300',
    gray: 'bg-slate-500 dark:bg-slate-300',
    secondary: 'bg-slate-500 dark:bg-slate-300',
    default: 'bg-slate-500 dark:bg-slate-300',
  };
  return map[key] || map.gray!;
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  color,
  className,
  tooltip,
  showDot = false,
  children,
  ...props
}) => {
  const variantClasses = {
    default: 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors',
    primary: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-800 dark:text-blue-200 dark:border-blue-700 hover:bg-blue-200 dark:hover:bg-blue-700 transition-colors',
    secondary: 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors',
    success: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-800 dark:text-green-200 dark:border-green-700 hover:bg-green-200 dark:hover:bg-green-700 transition-colors',
    warning: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-800 dark:text-yellow-200 dark:border-yellow-700 hover:bg-yellow-200 dark:hover:bg-yellow-700 transition-colors',
    danger: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-800 dark:text-red-200 dark:border-red-700 hover:bg-red-200 dark:hover:bg-red-700 transition-colors',
    outline: 'bg-transparent text-slate-700 border-slate-300 dark:bg-transparent dark:text-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors',
  };

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-2.5 py-1.5 text-sm',
    lg: 'px-3 py-2 text-base',
  };

  // Use pastel styling if color is provided, otherwise use variant
  const styleClasses = color 
    ? getPastelBadgeClasses(color)
    : variantClasses[variant];

  const badgeClasses = cn(
    'inline-flex items-center rounded-full border font-medium cursor-default',
    showDot && 'gap-1.5',
    styleClasses,
    sizeClasses[size],
    className
  );

  const badgeContent = (
    <RadixBadge className={badgeClasses} {...props}>
      {showDot ? (
        <span
          className={cn('h-1.5 w-1.5 shrink-0 rounded-full', getBadgeDotClasses(color, variant))}
          aria-hidden
        />
      ) : null}
      {children}
    </RadixBadge>
  );

  // Wrap in tooltip if tooltip prop is provided
  if (tooltip) {
    return (
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            {badgeContent}
          </TooltipTrigger>
          <TooltipContent 
            side="top" 
            sideOffset={4}
            className="z-50"
          >
            {tooltip}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return badgeContent;
};

Badge.displayName = 'Badge';

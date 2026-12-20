'use client';

import { motion } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/gradian-ui/shared/utils';
import { getInitials } from '@/gradian-ui/form-builder/form-elements/utils/avatar-utils';
import {
  extractSiteHostname,
  getSiteFaviconUrl,
} from '@/gradian-ui/shared/utils/site-favicon.util';

export type SiteFaviconAvatarProps = {
  url: string;
  /** Optional override; derived from `url` when omitted. */
  host?: string;
  title?: string;
  size?: 'sm' | 'md';
  /** When false, render a static avatar (no outbound link). Default true. */
  linkable?: boolean;
  className?: string;
};

/**
 * Site favicon avatar used by AI search result cards and chat assets.
 * Uses the Google favicon proxy via {@link getSiteFaviconUrl}.
 */
export function SiteFaviconAvatar({
  url,
  host: hostProp,
  title,
  size = 'sm',
  linkable = true,
  className,
}: SiteFaviconAvatarProps) {
  const host = hostProp || extractSiteHostname(url);
  const faviconUrl = getSiteFaviconUrl(url);
  const label = title || host;
  const sizeClass = size === 'md' ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-7 w-7 sm:h-8 sm:w-8';

  const avatar = (
    <Avatar
      className={cn(
        'shrink-0 border border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-100/80',
        'dark:border-slate-600 dark:bg-slate-900 dark:ring-slate-700/60',
        sizeClass,
        className,
      )}
    >
      {faviconUrl ? (
        <AvatarImage src={faviconUrl} alt={label} className="object-contain p-1" />
      ) : null}
      <AvatarFallback className="bg-violet-100 text-[10px] font-semibold text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
        {getInitials(host)}
      </AvatarFallback>
    </Avatar>
  );

  if (!linkable || !url || !/^https?:\/\//i.test(url)) {
    return avatar;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <motion.a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          whileHover={{ scale: 1.06, y: -1 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.65 }}
          onClick={(event) => event.stopPropagation()}
        >
          {avatar}
        </motion.a>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[min(18rem,calc(100vw-2rem))]">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

SiteFaviconAvatar.displayName = 'SiteFaviconAvatar';

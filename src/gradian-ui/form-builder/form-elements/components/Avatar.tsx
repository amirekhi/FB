// Avatar Component

import React from 'react';
import { Avatar as RadixAvatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { AvatarProps } from '../types';
import { cn } from '../../../shared/utils';
import { getAvatarUrlFromUsername, toSameSiteAvatarSrc } from '../../../shared/utils/avatar-url';
import { formatAvatarInitialsSemiSpace } from '../utils/avatar-utils';

function normalizeAvatarFallback(node: React.ReactNode): React.ReactNode {
  if (typeof node === 'string') return formatAvatarInitialsSemiSpace(node);
  if (typeof node === 'number') return formatAvatarInitialsSemiSpace(String(node));
  return node;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt,
  username,
  fallback,
  size = 'md',
  variant = 'default',
  className,
  children,
  ...props
}) => {
  const resolvedSrc = toSameSiteAvatarSrc(src ?? (username ? getAvatarUrlFromUsername(username) : undefined));
  const sizeClasses = {
    xs: 'h-6 w-6',
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
    xl: 'h-16 w-16',
    '2xl': 'h-20 w-20',
    '3xl': 'h-24 w-24',
  };

  const variantClasses = {
    default: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    primary: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
    secondary: 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300',
    success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
    warning: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
    danger: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
  };

  const avatarClasses = cn(
    'aspect-square shrink-0 overflow-hidden rounded-full print:p-0',
    sizeClasses[size],
    variantClasses[variant],
    className
  );

  const fallbackContent = normalizeAvatarFallback(fallback ?? children);

  return (
    <RadixAvatar className={avatarClasses} {...props}>
      {resolvedSrc ? (
        <AvatarImage
          src={resolvedSrc}
          alt={alt ?? (typeof fallback === 'string' ? fallback : undefined)}
          draggable={false}
          className="h-full w-full object-cover antialiased selection:bg-transparent transform-[translateZ(0)] [image-rendering:auto]"
        />
      ) : null}
      <AvatarFallback className={cn(variantClasses[variant], 'aspect-square h-full w-full rounded-full text-center')}>
        {fallbackContent}
      </AvatarFallback>
    </RadixAvatar>
  );
};

// Export the sub-components for convenience
export { AvatarImage, AvatarFallback };

Avatar.displayName = 'Avatar';

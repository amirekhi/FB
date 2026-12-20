// AvatarUser Component
// Displays user information; dialog shows ProfileCardHologram when user id is available

"use client";

import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { useUserProfile, userProfileToSections, ProfileCardHologram } from '@/gradian-ui/profile';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { USERS_AVATAR_FALLBACK_ICON } from '@/gradian-ui/data-display/utils/avatar-utils';
import { toSameSiteAvatarSrc } from '@/gradian-ui/shared/utils/avatar-url';
import { Loader2 } from 'lucide-react';

export interface UserData {
  company?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  postTitle?: string;
  id?: string;
  avatarUrl?: string;
  [key: string]: any;
}

export interface AvatarUserProps {
  user: UserData | null | undefined;
  avatarType?: 'user' | 'default';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showDialog?: boolean;
  children?: React.ReactNode;
  /**
   * `onDark`: translucent chip for dark hero banners.
   * `default`: muted slate chip (readable on light/dark; resists parent `text-inherit`).
   * `subtle`: quieter slate chip for dense lists (e.g. task inbox).
   */
  tone?: 'default' | 'onDark' | 'subtle';
  /** Controlled profile dialog open state */
  open?: boolean;
  /** Fired when the profile dialog open state changes */
  onOpenChange?: (open: boolean) => void;
}

/**
 * Formats user display name
 */
const formatUserName = (user: UserData | null | undefined): string => {
  if (!user) return 'Unknown';
  if (typeof user === 'string') return user;

  const firstName = user.firstName || '';
  const lastName = user.lastName || '';
  if (firstName || lastName) {
    return `${firstName} ${lastName}`.trim();
  }
  if (user.username) return user.username;
  if (user.email) return user.email;
  if (user.label) {
    // label may be MultilingualText `{ en, fa }` from API option shapes
    const resolved =
      typeof user.label === 'string'
        ? user.label
        : resolveDisplayLabel(user.label);
    if (resolved && String(resolved).trim() !== '') return String(resolved);
  }
  return 'Unknown';
};

export const AvatarUser: React.FC<AvatarUserProps> = ({
  user,
  avatarType = 'default',
  size = 'md',
  className,
  showDialog = true,
  children,
  tone = 'default',
  open: openProp,
  onOpenChange,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const isOpen = isControlled ? openProp : uncontrolledOpen;
  const handleOpenChange = (nextOpen: boolean) => {
    if (!isControlled) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };
  const [imageFailed, setImageFailed] = useState(false);
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const userId = user?.id != null ? String(user.id) : '';

  // Fetch full profile when dialog is used (for ProfileCardHologram). Must be called unconditionally.
  const shouldLoadProfile = Boolean(showDialog && isOpen && userId);
  const { profile, loading: profileLoading, error: profileError } = useUserProfile(userId, shouldLoadProfile);

  const avatarUrl =
    typeof user?.avatarUrl === 'string' && user.avatarUrl.trim() ? user.avatarUrl.trim() : '';

  useEffect(() => {
    setImageFailed(false);
  }, [avatarUrl]);

  if (!user) return null;

  const displayName = formatUserName(user);
  const showImage = Boolean(avatarUrl) && !imageFailed;

  // Size on the root only — Fallback must fill the parent (className often overrides size).
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };
  const iconSizeClasses = {
    sm: 'h-2.5 w-2.5',
    md: 'h-4 w-4',
    lg: 'h-6 w-6',
  };

  // Neutral chips keep the user glyph visible without a loud brand fill; avoid inherited
  // text (detail hero uses `text-inherit`) collapsing to a blank disk in light mode.
  const fallbackToneClasses =
    tone === 'onDark'
      ? 'bg-white/20 text-white border border-white/30 shadow-none'
      : tone === 'subtle'
        ? 'bg-slate-100/90 text-slate-400 border border-slate-200/70 shadow-none dark:bg-slate-800/60 dark:text-slate-500 dark:border-slate-700/50'
        : 'bg-slate-100 text-slate-500 border border-slate-200/80 shadow-none dark:bg-slate-700/70 dark:text-slate-300 dark:border-slate-600/60';

  const fallbackIconToneClasses =
    tone === 'onDark'
      ? cn(iconSizeClasses[size], 'text-white')
      : tone === 'subtle'
        ? cn(iconSizeClasses[size], 'text-slate-400 dark:text-slate-500')
        : cn(iconSizeClasses[size], 'text-slate-500 dark:text-slate-300');

  // Default avatar component — schema icon when photo missing or fails (not initials).
  const DefaultAvatar = (
    <Avatar
      data-slot="avatar-user"
      className={cn(
        sizeClasses[size],
        'shrink-0 aspect-square overflow-hidden',
        className,
      )}
    >
      {showImage ? (
        <AvatarImage
          src={toSameSiteAvatarSrc(avatarUrl) ?? avatarUrl}
          alt={displayName}
          onLoadingStatusChange={(status) => {
            if (status === 'error') setImageFailed(true);
          }}
        />
      ) : null}
      <AvatarFallback
        delayMs={0}
        className={cn(
          'grid aspect-square h-full w-full place-items-center rounded-full leading-none',
          fallbackToneClasses,
        )}
      >
        <IconRenderer
          iconName={USERS_AVATAR_FALLBACK_ICON}
          className={fallbackIconToneClasses}
        />
      </AvatarFallback>
    </Avatar>
  );

  // If avatarType is 'default' or showDialog is false, just return the avatar
  if (avatarType === 'default' || !showDialog) {
    return children || DefaultAvatar;
  }

  // User type with dialog
  return (
    <div
      data-avatar-user="true"
      onClick={(e) => {
        e.stopPropagation();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
      className="inline-block shrink-0"
    >
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          {children || (
            <button
              type="button"
              className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-violet-400 focus:ring-offset-2 rounded-full"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleOpenChange(true);
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
            >
              {DefaultAvatar}
            </button>
          )}
        </DialogTrigger>
        <DialogContent className="w-full max-w-xl p-0 overflow-hidden border-0 shadow-2xl">
          <DialogTitle className="sr-only">{displayName} - User Details</DialogTitle>
          {!userId ? (
            <div className="p-6 text-center text-sm text-slate-600 dark:text-slate-400">
              No user ID available to load profile.
            </div>
          ) : profileLoading ? (
            <div className="flex items-center justify-center min-h-[280px]">
              <Loader2 className="h-8 w-8 animate-spin text-violet-600 dark:text-violet-400" aria-hidden />
            </div>
          ) : profileError || !profile ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Profile unavailable</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{profileError ?? 'Unable to load user profile'}</p>
            </div>
          ) : (
            <div className="rounded-2xl overflow-hidden">
              <ProfileCardHologram
                avatarUrl={profile.avatar}
                name={profile.fullName}
                title={profile.jobTitle ?? profile.role}
                status={profile.availability ?? 'Online'}
                email={profile.email}
                entityType={profile.entityType}
                showUserInfo
                sections={userProfileToSections(profile, { language, defaultLang })}
                onContactClick={
                  profile.email
                    ? () => { window.location.href = `mailto:${profile.email}`; }
                    : undefined
                }
                onShareClick={
                  typeof navigator !== 'undefined' && typeof navigator.share === 'function' && profile
                    ? () => {
                        navigator.share({
                          title: profile.fullName,
                          text: profile.bio ?? `${profile.fullName} - ${profile.jobTitle ?? profile.role}`,
                          url: typeof window !== 'undefined' ? window.location.href : '',
                        }).catch(() => {});
                      }
                    : undefined
                }
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

AvatarUser.displayName = 'AvatarUser';

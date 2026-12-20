import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';

export type LiveFeedLabels = {
  title: string;
  readAll: string;
  clear: string;
  copy: string;
  copied: string;
  copyBlocked: string;
  expired: string;
  gate: string;
  now: string;
  allCaughtUp: string;
  newWillLand: string;
  minutes: (count: number) => string;
  dismiss: (title: string) => string;
  unreadCount: (count: number) => string;
  codeAria: (digits: string) => string;
  streakAria: (count: number) => string;
  /** Translate canonical English action/done labels used in Notification.metadata.actions */
  action: (label: string) => string;
};

function fill(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (out, [key, value]) => out.replaceAll(`{{${key}}}`, String(value)),
    template,
  );
}

export function resolveLiveFeedLabels(language?: string | null): LiveFeedLabels {
  const lang = language || getDefaultLanguage();
  const fallback = getDefaultLanguage();
  const t = (key: string) => getT(key, lang, fallback);

  const actionMap: Record<string, string> = {
    Accept: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_ACCEPT),
    Accepted: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_ACCEPTED),
    Decline: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_DECLINE),
    Declined: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_DECLINED),
    View: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_VIEW),
    Open: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_OPEN),
    Opened: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_OPENED),
    Acknowledge: t(TRANSLATION_KEYS.BUTTON_ACKNOWLEDGE),
    Acknowledged: t(TRANSLATION_KEYS.LABEL_ACKNOWLEDGED),
  };

  return {
    title: t(TRANSLATION_KEYS.TITLE_NOTIFICATIONS),
    readAll: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_READ_ALL),
    clear: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_CLEAR),
    copy: t(TRANSLATION_KEYS.LIVE_FEED_BUTTON_COPY),
    copied: t(TRANSLATION_KEYS.LIVE_FEED_MESSAGE_COPIED),
    copyBlocked: t(TRANSLATION_KEYS.LIVE_FEED_MESSAGE_COPY_BLOCKED),
    expired: t(TRANSLATION_KEYS.LIVE_FEED_LABEL_EXPIRED),
    gate: t(TRANSLATION_KEYS.LIVE_FEED_LABEL_GATE),
    now: t(TRANSLATION_KEYS.LIVE_FEED_LABEL_NOW),
    allCaughtUp: t(TRANSLATION_KEYS.LIVE_FEED_TITLE_ALL_CAUGHT_UP),
    newWillLand: t(TRANSLATION_KEYS.LIVE_FEED_MESSAGE_NEW_WILL_LAND),
    minutes: (count) => fill(t(TRANSLATION_KEYS.LIVE_FEED_LABEL_MINUTES), { count }),
    dismiss: (title) => fill(t(TRANSLATION_KEYS.LIVE_FEED_ARIA_DISMISS), { title }),
    unreadCount: (count) => fill(t(TRANSLATION_KEYS.LIVE_FEED_ARIA_UNREAD_COUNT), { count }),
    codeAria: (digits) => fill(t(TRANSLATION_KEYS.LIVE_FEED_ARIA_CODE), { digits }),
    streakAria: (count) => fill(t(TRANSLATION_KEYS.LIVE_FEED_ARIA_STREAK), { count }),
    action: (label) => actionMap[label] ?? label,
  };
}

/** Soft colorful avatar tones (light + dark readable). */
const AVATAR_TONES = [
  { bg: '#dbeafe', fg: '#1d4ed8' },
  { bg: '#fce7f3', fg: '#be185d' },
  { bg: '#dcfce7', fg: '#15803d' },
  { bg: '#ffedd5', fg: '#c2410c' },
  { bg: '#ede9fe', fg: '#6d28d9' },
  { bg: '#e0e7ff', fg: '#4338ca' },
  { bg: '#fef3c7', fg: '#b45309' },
  { bg: '#ccfbf1', fg: '#0f766e' },
] as const;

export function avatarToneForName(name: string): { background: string; color: string } {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const tone = AVATAR_TONES[hash % AVATAR_TONES.length]!;
  return { background: tone.bg, color: tone.fg };
}

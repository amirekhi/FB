/** Shared Gradian logo asset paths (also used in print document headers). */
export const GRADIAN_LOGO_PATHS = {
  light: '/logo/Gradian-Logo-lightmode-min.png',
  dark: '/logo/Gradian-Logo-darkmode-min.png',
  white: '/logo/Gradian-logo-white.png',
  icon: '/logo/Gradian_Logo_Icon.png',
} as const;

/** Canonical favicon for tab badge overlay and layout metadata. */
export const GRADIAN_FAVICON_URL = GRADIAN_LOGO_PATHS.icon;

/**
 * Maps color identifiers to pastel color schemes
 * Returns lighter background color and darker border color
 */
export interface ColorScheme {
  background: string;
  border: string;
  text?: string;
}

const COLOR_MAP: Record<string, ColorScheme> = {
  // Red
  red: {
    background: '#fef2f2', // red-50
    border: '#dc2626', // red-600
    text: '#991b1b', // red-800
  },
  // Blue
  blue: {
    background: '#eff6ff', // blue-50
    border: '#2563eb', // blue-600
    text: '#1e40af', // blue-800
  },
  // Green
  green: {
    background: '#f0fdf4', // green-50
    border: '#16a34a', // green-600
    text: '#166534', // green-800
  },
  // Yellow/Amber
  yellow: {
    background: '#fffbeb', // amber-50
    border: '#d97706', // amber-600
    text: '#92400e', // amber-800
  },
  amber: {
    background: '#fffbeb', // amber-50
    border: '#d97706', // amber-600
    text: '#92400e', // amber-800
  },
  // Orange
  orange: {
    background: '#fff7ed', // orange-50
    border: '#ea580c', // orange-600
    text: '#9a3412', // orange-800
  },
  // Purple/Violet
  purple: {
    background: '#faf5ff', // purple-50
    border: '#9333ea', // purple-600
    text: '#6b21a8', // purple-800
  },
  violet: {
    background: '#f5f3ff', // violet-50
    border: '#7c3aed', // violet-600
    text: '#5b21b6', // violet-800
  },
  // Indigo
  indigo: {
    background: '#eef2ff', // indigo-50
    border: '#4f46e5', // indigo-600
    text: '#3730a3', // indigo-800
  },
  // Pink
  pink: {
    background: '#fdf2f8', // pink-50
    border: '#db2777', // pink-600
    text: '#9f1239', // pink-800
  },
  // Cyan
  cyan: {
    background: '#ecfeff', // cyan-50
    border: '#0891b2', // cyan-600
    text: '#155e75', // cyan-800
  },
  // Teal
  teal: {
    background: '#f0fdfa', // teal-50
    border: '#0d9488', // teal-600
    text: '#115e59', // teal-800
  },
  // Emerald
  emerald: {
    background: '#ecfdf5', // emerald-50
    border: '#059669', // emerald-600
    text: '#065f46', // emerald-800
  },
  // Sky
  sky: {
    background: '#f0f9ff', // sky-50
    border: '#0284c7', // sky-600
    text: '#0c4a6e', // sky-800
  },
  // Lime
  lime: {
    background: '#f7fee7', // lime-50
    border: '#65a30d', // lime-600
    text: '#3f6212', // lime-800
  },
  // Slate/Gray/Stone/Neutral/Zinc/Black
  black: {
    background: '#f1f5f9', // slate-100
    border: '#0f172a', // slate-900
    text: '#0f172a', // slate-900
  },
  slate: {
    background: '#f8fafc', // slate-50
    border: '#475569', // slate-600
    text: '#1e293b', // slate-800
  },
  gray: {
    background: '#f9fafb', // gray-50
    border: '#4b5563', // gray-600
    text: '#1f2937', // gray-800
  },
  stone: {
    background: '#fafaf9', // stone-50
    border: '#57534e', // stone-600
    text: '#292524', // stone-800
  },
  neutral: {
    background: '#fafafa', // neutral-50
    border: '#525252', // neutral-600
    text: '#262626', // neutral-800
  },
  zinc: {
    background: '#fafafa', // zinc-50
    border: '#52525b', // zinc-600
    text: '#27272a', // zinc-800
  },
  // Rose
  rose: {
    background: '#fff1f2', // rose-50
    border: '#e11d48', // rose-600
    text: '#9f1239', // rose-800
  },
  // Fuchsia
  fuchsia: {
    background: '#fdf4ff', // fuchsia-50
    border: '#c026d3', // fuchsia-600
    text: '#86198f', // fuchsia-800
  },
};

/**
 * Gets color scheme for a color identifier
 * If the identifier is already a hex color, returns it as both background and border
 * If it's a tailwind color name, returns the mapped pastel scheme
 */
export function getColorScheme(color: string): ColorScheme {
  // If it's already a hex color, use it
  if (color.startsWith('#')) {
    return {
      background: color,
      border: color,
    };
  }

  // Normalize color name (lowercase, trim)
  const normalized = color.toLowerCase().trim();
  
  // Check if it's in our map
  if (COLOR_MAP[normalized]) {
    return COLOR_MAP[normalized];
  }

  // Default fallback
  return {
    background: '#f9fafb', // gray-50
    border: '#6b7280', // gray-500
    text: '#1f2937', // gray-800
  };
}

/**
 * Gets the background color for a node
 */
export function getNodeBackgroundColor(color: string): string {
  return getColorScheme(color).background;
}

/**
 * Gets the border color for a node
 */
export function getNodeBorderColor(color: string): string {
  return getColorScheme(color).border;
}

/**
 * Gets the edge color (uses border color for edges)
 */
export function getEdgeColor(color: string): string {
  return getColorScheme(color).border;
}

function escapeSvgTextContent(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

type LucideIconNode = Array<[string, Record<string, string | number>]>;

const lucideIconNodeCache = new Map<string, LucideIconNode | null>();

function toLucideDynamicName(iconName: string): string {
  const trimmed = iconName.trim();
  if (!trimmed) return trimmed;
  if (trimmed.includes('-') && trimmed === trimmed.toLowerCase()) {
    return trimmed;
  }
  return trimmed
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

function escapeXmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function resolveLucideIconNode(iconName?: string): LucideIconNode | null {
  if (!iconName) return null;
  if (lucideIconNodeCache.has(iconName)) {
    return lucideIconNodeCache.get(iconName) ?? null;
  }
  const key = toLucideDynamicName(iconName);
  if (!key) {
    lucideIconNodeCache.set(iconName, null);
    return null;
  }
  // Load one icon module (resolvable .js path). Avoids lucide-react/dynamicIconImports.mjs.
  void import(
    /* webpackInclude: /icons\/[a-z0-9-]+\.js$/ */
    `lucide-react/dist/esm/icons/${key}.js`
  )
    .then((mod: { __iconNode?: LucideIconNode }) => {
      lucideIconNodeCache.set(iconName, Array.isArray(mod.__iconNode) ? mod.__iconNode : null);
    })
    .catch(() => {
      lucideIconNodeCache.set(iconName, null);
    });
  return null;
}

/** True when the name looks like a Lucide icon id (used for top-left type chip). */
export function hasLucideIconRenderable(iconName?: string): boolean {
  if (!iconName) return false;
  return Boolean(toLucideDynamicName(iconName));
}

function toIconToken(iconName?: string): string {
  if (!iconName) return '?';
  const clean = iconName.replace(/[^a-zA-Z0-9]/g, '');
  if (!clean) return '?';
  const capitalsAndDigits = clean.match(/[A-Z0-9]/g)?.join('') ?? '';
  if (capitalsAndDigits.length >= 2) return capitalsAndDigits.slice(0, 2);
  if (capitalsAndDigits.length === 1) return capitalsAndDigits;
  return clean.slice(0, 2).toUpperCase();
}

function renderLucideIconSvg(
  iconName: string | undefined,
  x: number,
  y: number,
  size: number,
  color: string
): string {
  const iconNode = resolveLucideIconNode(iconName);
  if (!iconNode) return '';
  const children = iconNode
    .map(([tag, attrs]) => {
      const attrsText = Object.entries(attrs ?? {})
        .map(([key, value]) => ` ${key}="${escapeXmlAttr(String(value))}"`)
        .join('');
      return `<${tag}${attrsText}/>`;
    })
    .join('');

  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${escapeXmlAttr(color)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${children}</svg>`;
}

/** Matches graph node body in `cytoscape-styles-config` (used to align overlay on the node). */
const NODE_BODY_W = 104;
const NODE_BODY_H = 52;

const BADGE_FONT_PX = 8;
/** Horizontal padding inside the pill (each side) — keep tight so pill width tracks label length. */
const BADGE_PAD_X = 7;
/** Minimum pill inner width so very short labels still look like a pill, not a dot. */
const BADGE_PILL_MIN_W = 28;

/** Approximate pill width for full label (no truncation); tuned to ~600 weight 6px Estedad/Latin. */
function measureCenterPillWidthPx(label: string): number {
  const len = Math.max(1, [...label].length);
  const approxChar = BADGE_FONT_PX * 0.72;
  return Math.ceil(len * approxChar + BADGE_PAD_X * 2);
}

function centerPillWidth(centerBadgeLabel: string): number {
  return Math.max(BADGE_PILL_MIN_W, measureCenterPillWidthPx(centerBadgeLabel));
}

export interface NodeOverlaySvgResult {
  dataUri: string;
  width: number;
  height: number;
  /** Cytoscape `background-position-x` (px). */
  bgPosX: number;
  /** Cytoscape `background-position-y` (px). */
  bgPosY: number;
}

/**
 * Node overlay: optional top-left circular **Lucide icon** chip (type colors) + optional center pill (text only).
 * Pill is drawn above the node body; title stays vertically centered in the node (no extra label offset).
 * Intended with Cytoscape `background-image-containment: over` + negative position so the chip sits on the corner.
 */
export function composeNodeOverlaySvg(options: {
  colorName: string;
  /** Lucide icon name for the corner circle (paths rendered inside the chip). */
  topLeftIconName?: string;
  /** Center pill: schema / entity text only (full string; width grows with text). */
  centerBadgeLabel?: string;
  /** When true (no corner icon), draw the pill on the top edge of the node like Graph Designer. */
  badgeOnTop?: boolean;
}): NodeOverlaySvgResult {
  const { colorName, topLeftIconName, centerBadgeLabel, badgeOnTop = false } = options;
  const nodeBackgroundColor = getNodeBackgroundColor(colorName);
  const borderColor = getNodeBorderColor(colorName);
  const textColor = COLOR_MAP[colorName]?.text || '#1e293b';
  const badgeBackground = '#ffffff';
  const badgeFontStack = "Estedad,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif";

  let W: number;
  let H: number;
  let bgPosX: number;
  let bgPosY: number;

  if (topLeftIconName && centerBadgeLabel) {
    const pillW = centerPillWidth(centerBadgeLabel);
    const badgeX = 38;
    // Overlay width = icon column + pill + small right margin (no fixed min so short labels stay narrow).
    W = badgeX + pillW + 8;
    H = 58;
    bgPosX = -22 + (104 - W) / 2;
    bgPosY = -22 + (58 - H) / 2;
  } else if (topLeftIconName) {
    W = 104;
    H = 58;
    bgPosX = -22;
    bgPosY = -22;
  } else if (centerBadgeLabel) {
    const pillW = centerPillWidth(centerBadgeLabel);
    W = pillW + 12;
    if (badgeOnTop) {
      H = 58;
      bgPosX = (NODE_BODY_W - W) / 2;
      bgPosY = -22;
    } else {
      H = 46;
      bgPosX = (NODE_BODY_W - W) / 2;
      bgPosY = (NODE_BODY_H - H) / 2;
    }
  } else {
    W = 82;
    H = 46;
    bgPosX = (NODE_BODY_W - W) / 2;
    bgPosY = (NODE_BODY_H - H) / 2;
  }

  let body = `<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`;

  if (topLeftIconName) {
    const cx = 20;
    const cy = 20;
    const r = 13;
    const iconSize = 15;
    const lucideSvg = renderLucideIconSvg(
      topLeftIconName,
      cx - iconSize / 2 + 0.75,
      cy - iconSize / 2 + 0.75,
      iconSize - 1.5,
      borderColor
    );
    const token = toIconToken(topLeftIconName);
    body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${nodeBackgroundColor}" stroke="${borderColor}" stroke-width="1.15"/>`;
    body += lucideSvg
      ? lucideSvg
      : `<text x="${cx}" y="${cy + 2.8}" text-anchor="middle" font-family="${badgeFontStack}" font-size="8px" font-weight="700" fill="${textColor}">${escapeSvgTextContent(token)}</text>`;
  }

  if (centerBadgeLabel) {
    const safeLabel = escapeSvgTextContent(centerBadgeLabel);
    const pillW = centerPillWidth(centerBadgeLabel);
    const badgeHeight = 17;
    const badgeX = topLeftIconName ? 38 : (W - pillW) / 2;
    const badgeY = 5;
    const badgeTextCy = badgeY + badgeHeight / 2;
    const badgeDir = /[\u0590-\u08FF]/.test(centerBadgeLabel) ? ' direction="rtl"' : '';
    body += `<rect x="${badgeX}" y="${badgeY}" width="${pillW}" height="${badgeHeight}" rx="8" fill="${badgeBackground}" stroke="${borderColor}" stroke-width="1.15"/>`;
    body += `<text x="${badgeX + pillW / 2}" y="${badgeTextCy}" text-anchor="middle" dominant-baseline="middle" font-family="${badgeFontStack}" font-size="${BADGE_FONT_PX}px" font-weight="600" fill="${textColor}"${badgeDir}>${safeLabel}</text>`;
  }

  const svg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      ${body}
    </svg>
  `.trim();

  const dataUri = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;

  return { dataUri, width: W, height: H, bgPosX, bgPosY };
}

/**
 * Generates an info icon SVG data URI for nodes with payload data
 * @returns Data URI string for the info icon SVG
 */
export function generateInfoIconSvg(): string {
  const nodeWidth = 82;
  const nodeHeight = 46;
  const iconSize = 10;
  const iconX = nodeWidth - iconSize - 2; // Position at top-right with 2px margin from edge
  const iconY = 2 + iconSize / 2; // Position higher up, near the top edge
  
  // Info icon (circle with 'i')
  const svg = `
    <svg width="${nodeWidth}" height="${nodeHeight}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <style>
          .info-icon-circle {
            fill: #3b82f6;
            stroke: #ffffff;
            stroke-width: 1;
          }
          .info-icon-text {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 7px;
            font-weight: 700;
            fill: #ffffff;
            text-anchor: middle;
            dominant-baseline: central;
          }
        </style>
      </defs>
      <!-- Transparent background for positioning -->
      <rect x="0" y="0" width="${nodeWidth}" height="${nodeHeight}" fill="transparent"/>
      <!-- Info icon circle at top-right -->
      <circle cx="${iconX}" cy="${iconY}" r="${iconSize / 2}" class="info-icon-circle"/>
      <text x="${iconX}" y="${iconY}" class="info-icon-text">i</text>
    </svg>
  `.trim();
  
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}


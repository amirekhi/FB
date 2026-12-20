'use client';

import React, { useEffect, useState } from 'react';
import { Box, type LucideProps } from 'lucide-react';

export interface IconRendererProps {
  iconName?: string;
  className?: string;
  style?: React.CSSProperties;
}

type LucideIconComponent = React.ComponentType<LucideProps>;

/** Resolved icon components — remounts (e.g. notebook maximize) reuse without re-fetch. */
const resolvedIconComponentCache = new Map<string, LucideIconComponent>();
const resolvedIconPromiseCache = new Map<string, Promise<LucideIconComponent>>();

function loadIconComponent(name: string): Promise<LucideIconComponent> {
  const cached = resolvedIconComponentCache.get(name);
  if (cached) return Promise.resolve(cached);

  let pending = resolvedIconPromiseCache.get(name);
  if (!pending) {
    pending = import(
      /* webpackInclude: /icons\/[a-z0-9-]+\.js$/ */
      `lucide-react/dist/esm/icons/${name}.js`
    )
      .then((mod: { default: LucideIconComponent }) => {
        const Comp = mod.default;
        resolvedIconComponentCache.set(name, Comp);
        return Comp;
      })
      .catch(() => {
        resolvedIconComponentCache.set(name, Box);
        return Box;
      })
      .finally(() => {
        resolvedIconPromiseCache.delete(name);
      });
    resolvedIconPromiseCache.set(name, pending);
  }
  return pending;
}

/**
 * Legacy / non-Lucide names stored in app/schema data → Lucide per-icon module keys.
 * Lucide renames (e.g. Globe2→Earth) still work via kebab conversion once
 * PascalCase+digits convert correctly (Globe2 → globe-2).
 */
const LEGACY_ICON_ALIASES: Record<string, string> = {
  bacteria: 'biohazard',
  nodes: 'network',
  'puzzle-piece': 'puzzle',
  'x-mark': 'x',
  yen: 'japanese-yen',
};

/**
 * PascalCase Lucide export name or kebab-case dynamic import key → kebab-case.
 * Must hyphenate trailing digits: Globe2 → globe-2 (not globe2).
 * Also strips Lucide* / *Icon export aliases used in some stored configs.
 */
export function toLucideDynamicName(iconName: string): string {
  let trimmed = iconName.trim();
  if (!trimmed) return trimmed;

  if (/^Lucide[A-Z]/.test(trimmed)) {
    trimmed = trimmed.slice('Lucide'.length);
  }
  if (trimmed.endsWith('Icon') && trimmed.length > 4) {
    trimmed = trimmed.slice(0, -4);
  }

  if (trimmed.includes('-') && trimmed === trimmed.toLowerCase()) {
    return LEGACY_ICON_ALIASES[trimmed] ?? trimmed;
  }

  const kebab = trimmed
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-zA-Z])(\d+)/g, '$1-$2')
    .toLowerCase();

  return LEGACY_ICON_ALIASES[kebab] ?? kebab;
}

export const isValidLucideIcon = (iconName?: string): boolean => {
  if (!iconName) return false;
  const name = toLucideDynamicName(iconName);
  if (!name) return false;
  const resolved = resolvedIconComponentCache.get(name);
  if (resolved === Box) return false;
  // Optimistic until the icon module loads — invalid names fall back to Box after load.
  return true;
};

function LucideIconByName({
  name,
  className,
  style,
  ...rest
}: Omit<LucideProps, 'ref'> & { name: string }) {
  const [Icon, setIcon] = useState<LucideIconComponent | null>(
    () => resolvedIconComponentCache.get(name) ?? null,
  );

  useEffect(() => {
    const warm = resolvedIconComponentCache.get(name);
    if (warm) {
      setIcon(() => warm);
      return;
    }
    let cancelled = false;
    void loadIconComponent(name).then((Comp) => {
      if (!cancelled) setIcon(() => Comp);
    });
    return () => {
      cancelled = true;
    };
  }, [name]);

  const Resolved = Icon ?? Box;
  return <Resolved className={className} style={style} {...rest} />;
}

export const getIconComponent = (iconName?: string): React.ComponentType<any> => {
  if (!iconName || !isValidLucideIcon(iconName)) return Box;
  const name = toLucideDynamicName(iconName);
  const Comp = (props: Omit<LucideProps, 'ref'>) => <LucideIconByName {...props} name={name} />;
  Comp.displayName = `LucideDynamic(${name})`;
  return Comp;
};

export const IconRenderer: React.FC<IconRendererProps> = ({
  iconName,
  className = 'h-4 w-4',
  style,
}) => {
  if (!iconName || !isValidLucideIcon(iconName)) {
    return <Box className={className} style={style} />;
  }
  const name = toLucideDynamicName(iconName);
  return <LucideIconByName name={name} className={className} style={style} />;
};

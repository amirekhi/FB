'use client';

import {
  useSetLayoutProps,
  type LayoutPropsState,
} from '@/gradian-ui/layout/contexts/LayoutPropsContext';
import { builderBrowserTabTitle } from '@/domains/builder/utils/builder-layout-title.util';

export function useBuilderLayoutProps(props: Partial<LayoutPropsState>) {
  const { title, browserTabTitle, ...rest } = props;
  const trimmedTitle = title?.trim();
  const resolvedBrowserTabTitle =
    browserTabTitle?.trim() ||
    (trimmedTitle ? builderBrowserTabTitle(trimmedTitle) : undefined);

  useSetLayoutProps({
    ...rest,
    ...('title' in props ? { title: title ?? '' } : {}),
    ...(resolvedBrowserTabTitle ? { browserTabTitle: resolvedBrowserTabTitle } : {}),
  });
}

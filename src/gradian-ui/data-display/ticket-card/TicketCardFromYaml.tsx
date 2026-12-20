'use client';

import React from 'react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import {
  TicketCardWrapper,
  TicketCardHeader,
  TicketCardContent,
  TicketCardBadge,
  TicketCardFooter,
} from './index';
import type { TicketCardYamlConfig } from './parse-ticket-card-yaml.util';

export type TicketCardFromYamlProps = {
  config: TicketCardYamlConfig;
  className?: string;
};

export function TicketCardFromYaml({ config, className }: TicketCardFromYamlProps) {
  const headerIconName = 'CheckCircle2';
  const headerIconColor = 'bg-primary/10 text-primary';

  return (
    <div className={className}>
      <TicketCardWrapper
        showCutouts={config.showCutouts ?? true}
        showPrintButton={config.showPrintButton ?? true}
        orientation={config.orientation ?? 'portrait'}
        cutoutClassName={config.cutoutClassName ?? 'bg-white dark:bg-slate-800'}
      >
        {config.header?.title || config.header?.description ? (
          <TicketCardHeader
            icon={<IconRenderer iconName={headerIconName} className="h-6 w-6" />}
            iconColor={headerIconColor}
            title={config.header?.title}
            description={config.header?.description}
          />
        ) : null}
        {config.badge ? (
          <div className="flex justify-center pb-2">
            <TicketCardBadge>
              <IconRenderer iconName="CheckCircle2" className="h-3.5 w-3.5 shrink-0" />
              {config.badge}
            </TicketCardBadge>
          </div>
        ) : null}
        <TicketCardContent
          items={config.items}
          colspan={config.colspan ?? 2}
          mobileColspan={config.mobileColspan}
        />
        {config.footer ? (
          <TicketCardFooter
            barcodeValue={config.footer.barcodeValue}
            barcodeType={config.footer.barcodeType}
          />
        ) : null}
      </TicketCardWrapper>
    </div>
  );
}

TicketCardFromYaml.displayName = 'TicketCardFromYaml';

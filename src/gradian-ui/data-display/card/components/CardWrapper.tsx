// Card Wrapper Component

import React from 'react';
import { Card as RadixCard, CardContent, CardHeader, CardTitle, CardFooter } from '../../../../components/ui/card';
import { CardWrapperProps } from '../types';
import { cn } from '../../../shared/utils';
import { getInteractiveSurfaceHoverClasses, DYNAMIC_CARD_SURFACE_RADIUS } from '../../utils/interactive-surface-hover';

export const CardWrapper: React.FC<CardWrapperProps> = ({
  config,
  children,
  className,
  ...props
}) => {
  const {
    styling = {},
    behavior = {},
    layout = {},
  } = config;

  const hasBorderNone = className?.includes('border-none');
  const isInteractive = Boolean(behavior.hoverable || behavior.clickable);
  
  const cardClasses = cn(
    DYNAMIC_CARD_SURFACE_RADIUS,
    'group relative overflow-hidden bg-card text-card-foreground shadow-sm',
    'w-full h-full', // Ensure full width and height
    !hasBorderNone && 'border', // Only add border if border-none is not in className
    styling.variant === 'elevated' && 'shadow-lg',
    styling.variant === 'outlined' && 'border',
    styling.variant === 'filled' && 'bg-muted',
    styling.rounded && DYNAMIC_CARD_SURFACE_RADIUS,
    styling.shadow === 'sm' && 'shadow-sm',
    styling.shadow === 'md' && 'shadow-md',
    styling.shadow === 'lg' && 'shadow-lg',
    isInteractive && getInteractiveSurfaceHoverClasses(),
    behavior.clickable && 'cursor-pointer',
    className
  );

  return (
    <RadixCard className={cardClasses} {...props}>
      {children}
    </RadixCard>
  );
};

// Export sub-components for convenience
export { CardContent, CardHeader, CardTitle, CardFooter };

CardWrapper.displayName = 'CardWrapper';

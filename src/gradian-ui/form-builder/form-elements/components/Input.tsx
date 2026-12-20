// Input Component

import React from 'react';
import { Input as RadixInput } from '../../../../components/ui/input';
import { InputProps } from '../types';
import { cn } from '../../../shared/utils';
import { FONT_SIZE_FOR_TEXTS, FONT_SIZE_FOR_FILE_TEXTS } from '@/gradian-ui/shared/configs/ui-config';

export const Input: React.FC<InputProps> = ({
  variant = 'default',
  size = 'md',
  className,
  ...props
}) => {
  const variantClasses = {
    default: 'border-slate-300 focus:border-blue-500 focus:ring-blue-500',
    primary: 'border-blue-300 focus:border-blue-500 focus:ring-blue-500',
    secondary: 'border-slate-300 focus:border-slate-500 focus:ring-slate-500',
    success: 'border-green-300 focus:border-green-500 focus:ring-green-500',
    warning: 'border-yellow-300 focus:border-yellow-500 focus:ring-yellow-500',
    danger: 'border-red-300 focus:border-red-500 focus:ring-red-500',
  };

  const sizeClasses = {
    sm: cn('h-8 px-3', FONT_SIZE_FOR_TEXTS),
    md: cn('h-10 px-3', FONT_SIZE_FOR_TEXTS),
    lg: 'h-12 px-4 text-base',
  };

  const inputClasses = cn(
    'flex w-full rounded-md direction-auto border bg-background px-3 py-2 ring-offset-background file:border-0 file:bg-transparent file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
    FONT_SIZE_FOR_TEXTS,
    FONT_SIZE_FOR_FILE_TEXTS,
    variantClasses[variant],
    sizeClasses[size],
    className
  );

  return (
    <RadixInput className={inputClasses} {...props} />
  );
};

Input.displayName = 'Input';

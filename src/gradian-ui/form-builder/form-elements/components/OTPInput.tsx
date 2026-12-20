'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { CircularProgress } from '@/gradian-ui/analytics/indicators/kpi-list/components/CircularProgress';
import type { FormElementRef } from '../types';
import type { OTPInputProps } from '../types';
import { getLabelClasses } from '../utils/field-styles';
import { validateField } from '@/gradian-ui/shared/utils';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';

function OTPClearButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
        'border border-slate-200/90 bg-slate-100/90 text-slate-500',
        'shadow-none transition-all duration-200',
        'hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'active:scale-95 disabled:pointer-events-none disabled:opacity-40',
        'dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300',
        'dark:hover:border-white/16 dark:hover:bg-white/[0.1] dark:hover:text-white',
      )}
      aria-label="Clear code"
    >
      <X className="h-3.5 w-3.5" strokeWidth={2.25} />
    </button>
  );
}

// Context to coordinate OTP slots
type InputOTPContextValue = {
  slots: string[];
  maxLength: number;
  setSlots: (slots: string[]) => void;
  registerSlot: (index: number, ref: HTMLInputElement | null) => void;
  focusSlot: (index: number) => void;
  disabled?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  clearSlots: () => void;
};

const InputOTPContext = React.createContext<InputOTPContextValue | null>(null);

function useInputOTPContext(component: string) {
  const context = React.useContext(InputOTPContext);

  if (!context) {
    throw new Error(`${component} must be used within <OTPInput />`);
  }

  return context;
}

export interface InputOTPPrimitiveProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  maxLength: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  allowClear?: boolean;
  onClear?: () => void;
  resendDuration?: number;
  onResend?: () => Promise<void> | void;
  resendButtonLabel?: string;
  autoStartTimer?: boolean;
}

const InputOTPPrimitive = React.forwardRef<HTMLDivElement, InputOTPPrimitiveProps>(
  (
    {
      maxLength,
      value,
      defaultValue,
      className,
      onChange,
      disabled,
      inputMode = 'numeric',
      children,
      allowClear = true,
      onClear,
      resendDuration,
      onResend,
      resendButtonLabel = 'Send code',
      autoStartTimer = false,
      ...rest
    },
    ref
  ) => {
    const isControlled = value !== undefined;

    const toSlots = React.useCallback(
      (source?: string): string[] => {
        const initial = source ? source.split('').slice(0, maxLength) : [];
        return Array.from({ length: maxLength }, (_, idx) => initial[idx] ?? '');
      },
      [maxLength]
    );

    const [uncontrolledSlots, setUncontrolledSlots] = React.useState<string[]>(() =>
      toSlots(defaultValue)
    );

    const slots = React.useMemo(
      () => (isControlled ? toSlots(value) : uncontrolledSlots),
      [isControlled, toSlots, value, uncontrolledSlots]
    );

    const slotRefs = React.useRef<Array<HTMLInputElement | null>>([]);

    const setSlots = React.useCallback(
      (nextSlots: string[]) => {
        if (!isControlled) {
          setUncontrolledSlots(nextSlots);
        }
        const normalized = nextSlots.join('');
        onChange?.(normalized);
      },
      [isControlled, onChange]
    );

    const registerSlot = React.useCallback((index: number, slot: HTMLInputElement | null) => {
      slotRefs.current[index] = slot ?? null;
    }, []);

    const focusSlot = React.useCallback((index: number) => {
      const next = slotRefs.current[index];
      if (!next) return;

      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          next.focus();
          next.select();
        });
      } else {
        next.focus();
        next.select();
      }
    }, []);

    const clearSlots = React.useCallback(() => {
      const emptySlots = Array.from({ length: maxLength }, () => '');
      setSlots(emptySlots);
      onClear?.();
      focusSlot(0);
    }, [focusSlot, maxLength, onClear, setSlots]);

    const [timerKey, setTimerKey] = React.useState(0);
    const [isCounting, setIsCounting] = React.useState(Boolean(autoStartTimer && resendDuration));
    const [remainingTime, setRemainingTime] = React.useState(resendDuration ?? 0);
    const [resendLoading, setResendLoading] = React.useState(false);

    React.useEffect(() => {
      if (resendDuration && autoStartTimer) {
        setTimerKey((prev) => prev + 1);
        setRemainingTime(resendDuration);
        setIsCounting(true);
      }
    }, [autoStartTimer, resendDuration]);

    const handleTimerComplete = React.useCallback(() => {
      setIsCounting(false);
      setRemainingTime(0);
    }, []);

    const handleResend = React.useCallback(async () => {
      if (!resendDuration) {
        onResend?.();
        return;
      }

      try {
        setResendLoading(true);
        await Promise.resolve(onResend?.());
        setTimerKey((prev) => prev + 1);
        setRemainingTime(resendDuration);
        setIsCounting(true);
      } catch (error) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `[OTPInput] Resend error: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setResendLoading(false);
      }
    }, [onResend, resendDuration]);

    const contextValue = React.useMemo<InputOTPContextValue>(
      () => ({
        slots,
        maxLength,
        setSlots,
        registerSlot,
        focusSlot,
        disabled,
        inputMode,
        clearSlots,
      }),
      [slots, maxLength, setSlots, registerSlot, focusSlot, disabled, inputMode, clearSlots]
    );

    const disableResend = disabled || resendLoading || isCounting;
    const hasCustomChildren = React.Children.count(children) > 0;

    const defaultSlots = React.useMemo(() => {
      const slotElements = Array.from({ length: maxLength }, (_, index) => (
        <InputOTPSlot key={index} index={index} />
      ));
      if (maxLength > 3) {
        return (
          <>
            <InputOTPGroup>{slotElements.slice(0, 3)}</InputOTPGroup>
            <InputOTPSeparator />
            <InputOTPGroup>{slotElements.slice(3)}</InputOTPGroup>
          </>
        );
      }
      return <InputOTPGroup>{slotElements}</InputOTPGroup>;
    }, [maxLength]);

    return (
      <InputOTPContext.Provider value={contextValue}>
        <div
          ref={ref}
          dir="ltr"
          className={cn('flex w-full flex-col gap-4', className)}
          {...rest}
        >
          {resendDuration ? (
            <div
              className={cn(
                'flex flex-col gap-4 rounded-2xl px-4 py-4',
                'border border-[hsl(var(--primary)/0.14)]',
                'bg-gradient-to-b from-[hsl(var(--primary)/0.04)] to-transparent',
                'shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
                'dark:border-[hsl(var(--primary)/0.22)] dark:from-[hsl(var(--primary)/0.1)]',
                'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]',
              )}
            >
              <div className="flex items-center justify-center gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  {hasCustomChildren ? children : defaultSlots}
                </div>
                {allowClear && !disabled ? (
                  <OTPClearButton onClick={clearSlots} />
                ) : null}
              </div>

              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <CircularProgress
                  key={timerKey}
                  duration={resendDuration}
                  isPlaying={isCounting}
                  isTimer={true}
                  onUpdate={setRemainingTime}
                  onComplete={handleTimerComplete}
                  size={44}
                  strokeWidth={4}
                />

                <button
                  type="button"
                  onClick={handleResend}
                  disabled={disableResend}
                  className={cn(
                    'inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200',
                    'border border-[hsl(var(--primary)/0.28)] bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]',
                    'hover:bg-[hsl(var(--primary)/0.16)] hover:shadow-sm',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2',
                    'disabled:cursor-not-allowed disabled:opacity-55',
                    'dark:border-[hsl(var(--primary)/0.35)] dark:text-[hsl(var(--primary-foreground))] dark:bg-[hsl(var(--primary)/0.22)]',
                    resendLoading && 'animate-pulse',
                  )}
                >
                  {disableResend ? 'Wait to resend code' : resendButtonLabel}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {hasCustomChildren ? children : defaultSlots}
              </div>
              {allowClear && !disabled ? (
                <OTPClearButton onClick={clearSlots} />
              ) : null}
            </div>
          )}
        </div>
      </InputOTPContext.Provider>
    );
  }
);

InputOTPPrimitive.displayName = 'InputOTPPrimitive';

export const InputOTPGroup = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      dir="ltr"
      className={cn('inline-flex flex-nowrap items-center gap-1.5 sm:gap-2', className)}
      {...props}
    />
  )
);
InputOTPGroup.displayName = 'InputOTPGroup';

export const InputOTPSeparator = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ className, children = '–', ...props }, ref) => (
    <span
      ref={ref}
      role="presentation"
      aria-hidden
      className={cn(
        'mx-0.5 select-none text-sm font-medium text-slate-400 dark:text-slate-500',
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
);
InputOTPSeparator.displayName = 'InputOTPSeparator';

export interface InputOTPSlotProps extends React.InputHTMLAttributes<HTMLInputElement> {
  index: number;
}

export const InputOTPSlot = React.forwardRef<HTMLInputElement, InputOTPSlotProps>(
  ({ index, className, onChange, onKeyDown, onPaste, ...rest }, forwardedRef) => {
    const { slots, maxLength, setSlots, registerSlot, focusSlot, disabled, inputMode } =
      useInputOTPContext('InputOTPSlot');
    const localRef = React.useRef<HTMLInputElement>(null);

    React.useImperativeHandle(forwardedRef, () => localRef.current as HTMLInputElement);

    React.useEffect(() => {
      registerSlot(index, localRef.current);
    }, [index, registerSlot]);

    const safeValue = React.useMemo(() => slots[index] ?? '', [slots, index]);

    const updateValueAtIndex = React.useCallback(
      (nextChar: string, startIndex = index) => {
        const nextSlots = [...slots];

        if (startIndex >= 0 && startIndex < maxLength) {
          nextSlots[startIndex] = nextChar;
        }

        setSlots(nextSlots);
      },
      [slots, maxLength, setSlots, index]
    );

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const inputValue = event.target.value;
      const lastChar = inputValue.slice(-1);
      const sanitized = lastChar.replace(/\s+/g, '');

      if (!sanitized) {
        updateValueAtIndex('', index);
        onChange?.(event);
        return;
      }

      if (inputMode === 'numeric' && !/^\d$/.test(sanitized)) {
        event.preventDefault();
        return;
      }

      updateValueAtIndex(sanitized, index);
      onChange?.(event);

      if (index < maxLength - 1) {
        focusSlot(index + 1);
      }
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      const isShiftTab = event.key === 'Tab' && event.shiftKey;

      if (event.key === 'Backspace' && !safeValue && index > 0) {
        event.preventDefault();
        focusSlot(index - 1);
        return;
      }

      if (event.key === 'ArrowLeft' || isShiftTab) {
        if (index > 0) {
          event.preventDefault();
          focusSlot(index - 1);
        }
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'Tab') {
        if (index < maxLength - 1) {
          event.preventDefault();
          focusSlot(index + 1);
        }
        return;
      }

      onKeyDown?.(event);
    };

    const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
      const target = event.target;
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          target.select();
        });
      } else {
        target.select();
      }
    };

    const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
      const pasted = event.clipboardData.getData('text');
      if (!pasted) {
        return;
      }

      const sanitized = pasted.replace(/\s+/g, '');
      if (inputMode === 'numeric' && /\D/.test(sanitized)) {
        return;
      }

      event.preventDefault();

      const nextSlots = [...slots];
      let cursor = index;
      for (const char of sanitized) {
        if (cursor >= maxLength) break;
        nextSlots[cursor] = char;
        cursor += 1;
      }

      setSlots(nextSlots);
      onPaste?.(event);

      if (cursor <= maxLength - 1) {
        focusSlot(cursor);
      }
    };

    const isFilled = Boolean(safeValue);

    return (
      <input
        ref={localRef}
        inputMode={inputMode}
        type="text"
        autoComplete="one-time-code"
        maxLength={1}
        value={safeValue}
        disabled={disabled}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onPaste={handlePaste}
        className={cn(
          'h-11 w-9 shrink-0 rounded-xl text-center font-mono text-base font-semibold tabular-nums leading-none tracking-wide sm:h-12 sm:w-10 sm:text-lg',
          'border bg-gradient-to-b transition-all duration-200',
          'shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]',
          'placeholder:text-transparent caret-[hsl(var(--primary))]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          'disabled:cursor-not-allowed disabled:opacity-45',
          isFilled
            ? cn(
                'border-[hsl(var(--primary)/0.35)] from-[hsl(var(--primary)/0.08)] to-[hsl(var(--primary)/0.02)]',
                'text-slate-900 dark:border-[hsl(var(--primary)/0.45)] dark:from-[hsl(var(--primary)/0.22)] dark:to-[hsl(var(--primary)/0.08)] dark:text-white',
              )
            : cn(
                'border-slate-200/90 from-slate-50 to-white text-slate-900',
                'dark:border-white/12 dark:from-white/[0.05] dark:to-white/[0.02] dark:text-white',
              ),
          'focus-visible:border-[hsl(var(--primary)/0.55)] focus-visible:from-[hsl(var(--primary)/0.12)] focus-visible:to-[hsl(var(--primary)/0.04)]',
          className,
        )}
        dir="ltr"
        {...rest}
      />
    );
  }
);
InputOTPSlot.displayName = 'InputOTPSlot';

// Combined component for general usage & form builder integration
export const InputOTP = React.forwardRef<FormElementRef, OTPInputProps>((props, ref) => {
  const {
    config,
    label,
    description,
    error,
    required,
    className,
    value = '',
    onChange,
    disabled,
    resendDuration,
    resendButtonLabel,
    autoStartTimer,
    onResend,
    separatorIndex,
    maxLength,
    ...rest
  } = props;

  const resolvedLabel = label ?? config?.label;
  const resolvedDescription = description ?? config?.description;
  // Prefer required prop, else FormField validation.required
  const resolvedRequired =
    typeof required !== 'undefined'
      ? required
      : config?.validation?.required ?? false;
  const resolvedMaxLength = maxLength ?? config?.maxLength ?? config?.length ?? 6;
  const resolvedSeparator =
    typeof separatorIndex === 'number'
      ? separatorIndex
      : typeof config?.separatorIndex === 'number'
        ? config.separatorIndex
        : // Default: dash after the 3rd digit (e.g. 6-digit codes → 123 – 456)
          resolvedMaxLength > 3
          ? 3
          : undefined;

  const formRef = React.useRef<HTMLDivElement>(null);
  const primitiveRef = React.useRef<HTMLDivElement>(null);

  React.useImperativeHandle(ref, () => ({
    focus: () => {
      primitiveRef.current?.focus();
    },
    blur: () => {
      primitiveRef.current?.blur();
    },
    validate: () => {
      if (!config?.validation) {
        return resolvedRequired ? Boolean(value) : true;
      }
      const result = validateField(value, config.validation);
      return result.isValid;
    },
    reset: () => onChange?.(''),
    getValue: () => value,
    setValue: (newValue) => onChange?.(newValue),
  }));

  const generatedChildren = React.useMemo(() => {
    const splitIndex =
      typeof resolvedSeparator === 'number' && resolvedSeparator > 0 && resolvedSeparator < resolvedMaxLength
        ? resolvedSeparator
        : null;

    const slots = Array.from({ length: resolvedMaxLength }, (_, index) => (
      <InputOTPSlot key={index} index={index} />
    ));

    if (splitIndex) {
      return (
        <>
          <InputOTPGroup>{slots.slice(0, splitIndex)}</InputOTPGroup>
          <InputOTPSeparator />
          <InputOTPGroup>{slots.slice(splitIndex)}</InputOTPGroup>
        </>
      );
    }

    return <InputOTPGroup>{slots}</InputOTPGroup>;
  }, [resolvedSeparator, resolvedMaxLength]);

  return (
    <div ref={formRef} className={cn('w-full space-y-3', className)}>
      {resolvedLabel && (
        <label className={getLabelClasses({ required: resolvedRequired })}>
          {resolvedLabel}
        </label>
      )}

      <InputOTPPrimitive
        ref={primitiveRef}
        maxLength={resolvedMaxLength}
        value={value}
        onChange={onChange}
        disabled={disabled}
        resendDuration={resendDuration ?? config?.resendDuration}
        resendButtonLabel={resendButtonLabel ?? config?.resendButtonLabel}
        autoStartTimer={autoStartTimer ?? config?.autoStartTimer}
        onResend={onResend ?? config?.onResend}
        allowClear
        {...rest}
      >
        {React.Children.count(props.children) > 0 ? props.children : generatedChildren}
      </InputOTPPrimitive>

      {resolvedDescription && (
        <p className="text-xs text-slate-500 dark:text-slate-400">{resolvedDescription}</p>
      )}

      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

InputOTP.displayName = 'InputOTP';

export const OTPInput = InputOTP;

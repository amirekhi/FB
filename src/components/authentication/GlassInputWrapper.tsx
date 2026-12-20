interface GlassInputWrapperProps {
  children: React.ReactNode;
  /** Force direction for credential fields (e.g. always `"ltr"` in RTL shells). */
  dir?: 'ltr' | 'rtl';
}

/**
 * Quiet credential well — frosted on the PitchHero wash in light,
 * elevated translucent slate in dark (never a bright white pill).
 */
export function GlassInputWrapper({ children, dir }: GlassInputWrapperProps) {
  return (
    <div
      dir={dir}
      className="relative flex w-full items-stretch overflow-hidden rounded-full border border-slate-200/80 bg-white/65 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-[border-color,box-shadow,background-color] duration-200 focus-within:border-slate-300/90 focus-within:bg-white/90 focus-within:shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:border-white/[0.08] dark:bg-white/[0.055] dark:shadow-none dark:backdrop-blur-md dark:focus-within:border-white/18 dark:focus-within:bg-white/[0.09]"
    >
      {children}
    </div>
  );
}

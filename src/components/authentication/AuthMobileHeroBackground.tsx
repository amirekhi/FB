import {
  AURORA_WASH_DARK,
  AURORA_WASH_LIGHT,
} from '@/gradian-ui/shared/constants/aurora-theme';

/**
 * Auth page atmosphere — mood-board aurora wash on soft white / charcoal.
 */
export function AuthMobileHeroBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#fafafa] dark:hidden" />
      <div
        className="absolute inset-0 dark:hidden"
        style={{ background: AURORA_WASH_LIGHT }}
      />

      <div className="absolute inset-0 hidden bg-[#121214] dark:block" />
      <div
        className="absolute inset-0 hidden dark:block"
        style={{ background: AURORA_WASH_DARK }}
      />
    </div>
  );
}

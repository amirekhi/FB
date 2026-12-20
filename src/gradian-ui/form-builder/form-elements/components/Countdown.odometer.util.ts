/**
 * react-odometerjs drops leading zeros, so we feed `10^minDigits + value`
 * and mask the leading `1`. That only works while `value` stays within `minDigits`.
 * Days can exceed 99 — then `100 + 139 = 239` and hiding the first digit shows `39`.
 */
export function getOdometerPaddedDisplay(
  value: number,
  minDigits = 2,
): { odometerValue: number; hideLeadingFraction: number | null } {
  const floored = Math.max(0, Math.floor(value));
  const valueDigits = String(floored).length;
  if (valueDigits > minDigits) {
    return { odometerValue: floored, hideLeadingFraction: null };
  }
  const padBase = 10 ** minDigits;
  return {
    odometerValue: padBase + floored,
    hideLeadingFraction: 1 / (minDigits + 1),
  };
}

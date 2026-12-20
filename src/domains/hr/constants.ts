/** Org-chart hierarchy lookup (flat id / parent_id rows). */
export const HR_ORG_CHART_LOOKUP_ID = '01M2W8NYEP3JMKKPDV1R24WSW4';

/**
 * Distinct column values for org-chart filter pickers.
 * POST body: `{ ColumnTitle: 'CostCenter' | ... }` → rows `{ ColumnValue }`.
 */
export const HR_ORG_CHART_FILTER_LOOKUP_ID = '01M5XZ6WMW41Q8KJVH9TFVEW11';

export const HR_ORG_CHART_HREF = '/business/hr/chart';

export const HR_ORG_CHART_DEFAULT_LIMIT = 200;
export const HR_ORG_CHART_DEFAULT_PAGE = 1;

/**
 * Salary lookups never POST client Username/UserID.
 * Identity comes from JWT → BFF (force or strip) → SQL SESSION_CONTEXT where applicable.
 */
/** Distinct YearMonth values for the signed-in user. */
export const HR_SALARY_YEARS_LOOKUP_ID = '01M7YT51BBHHC9GNE3FJDJSXSG';

/** Pay elements for a selected YearMonth — POST `{ YearMonth }` only. */
export const HR_SALARY_SLIP_LOOKUP_ID = '01M7YSZA3S76CT3HYDAR2CTHFN';

/** Available pay-element factors for the signed-in user. */
export const HR_SALARY_ELEMENT_LIST_LOOKUP_ID = '01M7YZ5FWNDVGHRFGPTY71T23P';

/** Monthly series for one PayElementID — POST `{ PayElementID }`. */
export const HR_SALARY_TREND_LOOKUP_ID = '01M7YZHJD1CQANEHXJ0M5WN4Y1';

/** Default monthly-chart factor when it is present in the signed-in list. */
export const HR_SALARY_DEFAULT_PAY_ELEMENT_ID = '3';

/** Sum KPI for StartValue/EndValue YearMonth range. */
export const HR_SALARY_SUM_LOOKUP_ID = '01M7YZPZ2FAF9QKG5KNYFSTY3N';

/** Personnel statute periods picker — empty body (session identity). */
export const HR_SALARY_STATUTE_YEARS_LOOKUP_ID = '01M81RK4RFX99DZAP0PNB455B2';

/** Personnel statute (حکم پرسنلی) — POST `{ YearMonthID }` only. */
export const HR_SALARY_STATUTE_LOOKUP_ID = '01M818G5WG9KVNE2AC5AK32MEC';

/**
 * All salary-report lookup IDs. BFF must never trust client `Username` for these —
 * identity comes from the access token (force or strip).
 */
export const HR_SALARY_LOOKUP_IDS = [
  HR_SALARY_YEARS_LOOKUP_ID,
  HR_SALARY_SLIP_LOOKUP_ID,
  HR_SALARY_ELEMENT_LIST_LOOKUP_ID,
  HR_SALARY_TREND_LOOKUP_ID,
  HR_SALARY_SUM_LOOKUP_ID,
  HR_SALARY_STATUTE_YEARS_LOOKUP_ID,
  HR_SALARY_STATUTE_LOOKUP_ID,
] as const;

export type HrSalaryLookupId = (typeof HR_SALARY_LOOKUP_IDS)[number];

export function isHrSalaryLookupId(lookupId: string | null | undefined): boolean {
  const id = lookupId?.trim();
  if (!id) return false;
  return (HR_SALARY_LOOKUP_IDS as readonly string[]).includes(id);
}

/**
 * Slip uses SQL SESSION_CONTEXT only — never forward `Username` upstream.
 * Other salary lookups may still declare Username; BFF forces JWT value.
 */
export function isHrSalarySlipLookupId(lookupId: string | null | undefined): boolean {
  return lookupId?.trim() === HR_SALARY_SLIP_LOOKUP_ID;
}

export const HR_SALARY_HREF = '/business/hr/salary';

/** Zones rendered in the classic 4-column payslip grid. */
export const HR_SALARY_PRIMARY_ZONES = [1, 2, 3, 4, 7, 8, 9, 12] as const;

/** Zones rendered in the overflow section when they have rows. */
export const HR_SALARY_OVERFLOW_ZONES = [5, 6, 10, 11, 99] as const;

export const SCM_INQUIRY_INBOX_LOOKUP_ID = '01M0A848N50009MGVXFMRPM8RQ';
export const SCM_INQUIRY_DETAIL_LOOKUP_ID = '01M05DN2EHDPG4SA6F0AHE0VR8';
export const SCM_INQUIRY_COMMENTS_LOOKUP_ID = '01M0AED5SS000DX1R8HXGSB5T6';

export const SCM_INQUIRY_DEFAULT_SERVICE_CATEGORY_ID = '159';

export const SCM_PURCHASE_INQUIRY_DASHBOARD_ID = 'scm-purchase-inquiry';

export const SCM_INQUIRIES_LIST_HREF = '/business/scm/inquiries';
export const SCM_PARTS_LIST_HREF = '/business/scm/parts';

/** Part profile multi-chartKey lookup (`entPartProfileBalance` / Purchase / Consume). */
export const SCM_PART_PROFILE_LOOKUP_ID = '01M43ABW1A6CGD8TPKT5SSTFZG';
export const SCM_PART_PROFILE_DASHBOARD_ID = 'part-profile';

/** Parts picker for profile filter (`targetSchema: lookups` → Enterprise Part Data). */
export const SCM_PART_LOOKUP_REFERENCE_ENTITY_ID = '01KTGJ940W1VSFT6NTKCGQPQRJ';

/** Client-side rolling window for purchase/consume KPIs (extendible). */
export const PART_PROFILE_PERIOD_MONTHS = 18;

export const SCM_PART_PROFILE_BALANCE_CHART_KEY = 'entPartProfileBalance';
export const SCM_PART_PROFILE_PURCHASE_CHART_KEY = 'entPartProfilePurchase';
export const SCM_PART_PROFILE_PURCHASE_WEIGHTED_RATE_CHART_KEY =
  'entPartProfilePurchaseWeightedRate';
export const SCM_PART_PROFILE_CONSUME_CHART_KEY = 'entPartProfileConsume';
export const SCM_PART_PROFILE_OPEN_ORDER_CHART_KEY = 'entPartProfileOpenOrder';

export const SCM_PART_PROFILE_INVENTORY_KPI_KEY = 'partProfileInventoryKpi';
/** Inventory days of cover using last-6-month average daily consume. */
export const SCM_PART_PROFILE_COVERAGE_DAYS_6M_KPI_KEY = 'partProfileCoverageDays6mKpi';
/** Inventory days of cover using last-12-month average daily consume. */
export const SCM_PART_PROFILE_COVERAGE_DAYS_12M_KPI_KEY = 'partProfileCoverageDays12mKpi';
/** Inventory movement class from 18-month turnover. */
export const SCM_PART_PROFILE_MOVEMENT_CLASS_KPI_KEY = 'partProfileMovementClassKpi';
export const SCM_PART_PROFILE_PURCHASE_KPI_KEY = 'partProfilePurchaseKpi';
export const SCM_PART_PROFILE_PURCHASE_QTY_KPI_KEY = 'partProfilePurchaseQtyKpi';
export const SCM_PART_PROFILE_CONSUME_KPI_KEY = 'partProfileConsumeKpi';
export const SCM_PART_PROFILE_OPEN_ORDER_COUNT_KPI_KEY = 'partProfileOpenOrderCountKpi';
export const SCM_PART_PROFILE_OPEN_ORDER_REQUEST_QTY_KPI_KEY =
  'partProfileOpenOrderRequestQtyKpi';
export const SCM_PART_PROFILE_OPEN_ORDER_REMAINING_QTY_KPI_KEY =
  'partProfileOpenOrderRemainingQtyKpi';
export const SCM_PART_PROFILE_OPEN_ORDERS_TAB_ID = 'open-orders';

/** Rolling windows for inventory coverage-days indicators. */
export const PART_PROFILE_COVERAGE_MONTHS_6M = 6;
export const PART_PROFILE_COVERAGE_MONTHS_12M = 12;

/**
 * 18-month turnover thresholds (= annual 6 / 2 scaled to 18m).
 * Fast ≥ 9; Medium ≥ 3 and < 9; Slow > 0 and < 3.
 */
export const PART_PROFILE_TURNOVER_FAST_MIN = 9;
export const PART_PROFILE_TURNOVER_MEDIUM_MIN = 3;

/** Default agent for inquiry AI glance card (`AiResponseSummary` decision helper). */
export const SCM_INQUIRY_SUMMARY_AGENT_ID =
  (typeof process !== 'undefined'
    ? process.env.NEXT_PUBLIC_SCM_INQUIRY_SUMMARY_AGENT_ID
    : undefined
  )?.trim() || 'ai-suggestor';

/** Full committee pack agent for the analytics tab (`summary: false`). */
export const SCM_INQUIRY_COMMITTEE_AGENT_ID =
  (typeof process !== 'undefined'
    ? process.env.NEXT_PUBLIC_SCM_INQUIRY_COMMITTEE_AGENT_ID
    : undefined
  )?.trim() || 'supply-chain-committee';

/** Visible part chips before the remainder accordion. */
export const SCM_INQUIRY_PARTS_PREVIEW_LIMIT = 20;

export function scmInquiryDetailHref(inquiryId: string): string {
  return `${SCM_INQUIRIES_LIST_HREF}/${encodeURIComponent(inquiryId)}`;
}

/** Compact YAML RAG endpoint for AI summary. */
export function scmInquirySummaryHref(inquiryId: string): string {
  return `${scmInquiryDetailHref(inquiryId)}/summary`;
}

export function scmPartProfileHref(partId: string): string {
  return `${SCM_PARTS_LIST_HREF}/${encodeURIComponent(partId)}`;
}

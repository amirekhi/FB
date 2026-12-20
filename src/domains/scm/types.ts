export type PurchaseInquiryRow = {
  InquiryID?: string | number;
  SupplierName?: string;
  SupplierCode?: string | number;
  SupplierLocation?: string;
  SupplierAddress?: string;
  SupplierPhone?: string;
  PartName?: string;
  PartNameMain?: string;
  QuotationItemDescription?: string;
  QuotationItemState?: string;
  TransportType?: string;
  QuotationNo?: string | number;
  QuotationState?: string;
  QuotationCalendarDate?: string;
  QuotationItemRate?: string | number;
  QuotationItemRateRial?: string | number;
  QuotationItemRateNet?: string | number;
  QuotationItemRateNetRial?: string | number;
  LastRateCurrency?: string | number;
  LastRateRial?: string | number;
  QuotationItemNetPriceTotal?: string | number;
  QuotationItemNetPriceRialTotal?: string | number;
  IsExpertProposed?: string | number | boolean;
  CurrencyTitle?: string;
  QuotationItemQuantity?: string | number;
  RequestNo?: string;
  PartRequestRequesterTitle?: string;
  CostCenterTitle?: string;
  DL5Title?: string;
  PartRequestDescription?: string;
  Discount?: string | number;
  RateChangeValue?: string;
  QuotationItemPrice?: string | number;
  TotalNetPrice?: string | number;
  TotalDiscount?: string | number;
  TransportationCost?: string | number;
  MiscellaneousAdditions?: string | number;
  RateChangePercentSymbol?: string;
  RateChangePercentRialSymbol?: string;
  PeriodPurchaseAmount?: string | number;
  PeriodPartCount?: string | number;
  PeriodPartsCount?: string | number;
  PeriodReturnAmount?: string | number;
  /** Distinct orders in the 18-month window (preferred over PeriodPurchaseCount). */
  PeriodOrderCount?: string | number;
  /** @deprecated Prefer PeriodOrderCount when the lookup exposes it. */
  PeriodPurchaseCount?: string | number;
  PeriodWeightedAmountReturnRatio?: string | number;
  PeriodWeightedQtyReturnRatio?: string | number;
};

export type SupplierQuote = {
  name: string;
  quote: string | number | undefined;
  date: string | undefined;
  rate: number;
  expert: boolean;
  qty: number;
  total: number;
  lowest: boolean;
  lines: PurchaseInquiryRow[];
};

export type InquiryItem = {
  key: string;
  id: string | number | undefined;
  name: string | undefined;
  code: string;
  last: number;
  qty: number;
  expert: string;
  sup: SupplierQuote[];
};

export type SupplierAccordionPart = {
  itemKey: string;
  name: string | undefined;
  code: string;
  last: number;
  quote: SupplierQuote;
};

export type PurchaseInquiryInboxRow = {
  ID?: string | number;
  ItemID?: string | number;
  RequestNo?: string;
  Description?: string;
  RequestDate?: string;
  RequestOwnerID?: string | number;
  RequesterName?: string;
  InquiryNo?: string;
  InquiryID?: string | number;
  RequestTypeID?: string | number;
  ProcessFlowID?: string | number;
  TaskID?: string | number;
  ListID?: string;
  ListUID?: string;
  ServiceCategoryID?: string | number;
  LastAssignedToID?: string | number;
  InstanceSubject?: string;
  InstanceDescription?: string | number;
  TaskTypeID?: string | number;
  StickyNoteQuestion?: string | null;
  TaskAssignedBy?: string | null;
  TaskAssignedTo?: string | null;
  StickyCreateDate?: string | null;
};

export type PurchaseInquiryInboxItem = {
  id: string;
  /** Process/document id for comments lookup — inbox response `ID` passed as `ItemID`. */
  itemId: string;
  requestNo: string;
  description: string;
  requestDate: string;
  requestOwnerId: string;
  requesterName: string;
  inquiryNo: string;
  inquiryId: string;
  requestTypeId: string;
  processFlowId: string;
  taskId: string;
  /** SharePoint list GUID for ProcessAdvancement (`ListUID`). */
  listUid: string;
  serviceCategoryId: string;
  /** Inbox assignee EmpCode from `LastAssignedToID`. */
  lastAssignedToEmpCode: number | null;
  /** Process instance subject for NexxFlow ProcessAdvancement (`Subject`). */
  instanceSubject: string;
  /** Process instance description for NexxFlow ProcessAdvancement. */
  instanceDescription: string;
  /** Genora task type; `3` is a sticky-note task. */
  taskTypeId: number | null;
  stickyNoteQuestion: string;
  taskAssignedBy: string;
  /** Display name of the current assignee (`TaskAssignedTo`). */
  taskAssignedTo: string;
  stickyCreateDate: string;
};

export type InquiryComment = {
  ResponseDate?: string;
  FromEmployee?: string;
  FromEmployeeLoginName?: string;
  ToEmployee?: string;
  ToEmployeeLoginName?: string;
  TaskComment?: string;
};

export type SupplierAccordionEntry = {
  name: string;
  expert: boolean;
  lowest: boolean;
  /** Highest period weighted amount return ratio among suppliers on this inquiry (ties included). */
  mostReturns: boolean;
  /** Lowest period weighted amount return ratio among suppliers on this inquiry (ties included). */
  leastReturns: boolean;
  avgChangePct: number | null;
  parts: SupplierAccordionPart[];
  totalAmount: number;
  totalQty: number;
  code?: string;
  location?: string;
  address?: string;
  phone?: string;
  quoteNo?: string | number;
  quoteDate?: string;
  quoteState?: string;
  transportType?: string;
  currency?: string;
  discount?: string;
  totalDiscount?: string;
  transportationCost?: string;
  miscellaneousAdditions?: string;
  rateChangeValue?: string;
  periodPurchaseAmount?: number | null;
  periodPartCount?: number | null;
  periodReturnAmount?: number | null;
  periodPurchaseCount?: number | null;
  periodWeightedAmountReturnRatio?: number | null;
  periodWeightedQtyReturnRatio?: number | null;
  requestDescriptions: string[];
  itemDescriptions: string[];
  itemStates: string[];
};

export type DefaultSupplierPick = {
  name: string;
  reason: 'expert' | 'fallback' | '';
};

export type PartProfileBalanceRow = {
  PartID?: string | number;
  PartName?: string;
  PartNameMain?: string;
  StoreID?: string | number;
  StoreCode?: string | number;
  StoreTitle?: string;
  BatchNumber?: string | number;
  ExpirationDate?: string;
  AvailableQuantity?: string | number;
  /** Optional ERP obsolete flag (Yes/No, boolean, 1/0). */
  IsObsolete?: string | number | boolean;
  Obsolete?: string | number | boolean;
  PartObsolete?: string | number | boolean;
  /** Derived: `BatchNumber | ExpirationDate`. */
  BatchExpirationLabel?: string;
};

/** Inventory movement class from 18-month turnover (see part-profile util). */
export type PartProfileMovementClass =
  | 'fast-moving'
  | 'medium-moving'
  | 'slow-moving'
  | 'non-moving'
  | 'obsolete'
  | 'needs-review'
  | 'insufficient-data';

export type PartProfileMovementClassification = {
  classification: PartProfileMovementClass;
  /** Localized display label for text KPI. */
  label: Array<{ en: string; fa: string }>;
  /** Consumption / average inventory; null when undefined. */
  turnover: number | null;
  consumeQty: number;
  averageInventory: number;
  /** Observed history span in whole months from earliest purchase/consume DateID. */
  historyMonths: number;
  color: string;
};

export type PartProfilePurchaseRow = {
  PartID?: string | number;
  PartName?: string;
  PartNameMain?: string;
  DateID?: string | number;
  /** Derived Shamsi calendar year from DateID (bar-race series). */
  CalendarYear?: string;
  DetailAccountCode?: string | number;
  DetailAccountTitle?: string;
  DetailAccountTitleCode?: string;
  SumQuantity?: string | number;
  SumPrice?: string | number;
};

/** Monthly quantity-weighted unit rate: Σ(SumPrice) / Σ(SumQuantity). */
export type PartProfileWeightedRateRow = {
  DateID: string;
  WeightedRate: number;
  SumQuantity: number;
  SumPrice: number;
};

export type PartProfileConsumeRow = {
  PartID?: string | number;
  PartName?: string;
  PartNameMain?: string;
  DateID?: string | number;
  /** Derived Shamsi calendar year from DateID (bar-race series). */
  CalendarYear?: string;
  DetailAccountCode?: string | number;
  DetailAccountTitle?: string;
  DetailAccountTitleCode?: string;
  StoreID?: string | number;
  StoreCode?: string | number;
  StoreTitle?: string;
  /** Derived: `StoreCode | StoreTitle` (or best available store label). */
  StoreTitleCode?: string;
  SumQuantity?: string | number;
  SumPrice?: string | number;
  /** Derived: `abs(SumQuantity)`. */
  AbsSumQuantity?: number;
};

export type PartProfileOpenOrderRow = {
  PartID?: string | number;
  PartCode?: string | number;
  PartName?: string;
  PartNameMain?: string;
  OrderNumber?: string | number;
  RequesterTitle?: string;
  PurchaseRequestDate?: string;
  PurchaseRequestQuantity?: string | number;
  InventoryQuantity?: string | number;
  PercentofQuantityReceived?: string | number;
  PurchaseRequestItemState?: string;
  /** API spelling; normalized onto `Remaining`. */
  Remainig?: string | number;
  Remaining?: string | number;
};

export type PartProfileOpenOrderKpis = {
  orderCount: number;
  requestQty: number;
  remainingQty: number;
};

export type PartProfileKpis = {
  totalInventory: number;
  storeCount: number;
  batchCount: number;
  periodPurchaseQty: number;
  periodPurchaseAmount: number;
  periodConsumeQty: number;
  /**
   * Days of inventory cover at the 6-month average daily consume rate.
   * `null` when consume in the window is zero (rate undefined).
   */
  coverageDays6m: number | null;
  /**
   * Days of inventory cover at the 12-month average daily consume rate.
   * `null` when consume in the window is zero (rate undefined).
   */
  coverageDays12m: number | null;
  /** 18-month inventory movement class (turnover buckets). */
  movement: PartProfileMovementClassification;
};

export type PartProfileUnifiedDataset = {
  entPartProfileBalance: { data: PartProfileBalanceRow[] };
  entPartProfilePurchase: { data: PartProfilePurchaseRow[] };
  entPartProfileConsume: { data: PartProfileConsumeRow[] };
  entPartProfileOpenOrder?: { data: PartProfileOpenOrderRow[] };
};

export type PartProfileResult = {
  unified: PartProfileUnifiedDataset;
  kpis: PartProfileKpis;
  openOrderKpis: PartProfileOpenOrderKpis;
  /** True when the lookup payload included `entPartProfileOpenOrder`. */
  hasOpenOrders: boolean;
  partName: string;
  partId: string;
};

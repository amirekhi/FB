/**
 * Batch barcode label page (`/barcode`) — translation keys and entries.
 */

import type { TranslationEntry } from './types';

export const barcodeBatchTranslationKeys = {
  BARCODE_BATCH_PAGE_TITLE: 'BARCODE_BATCH_PAGE_TITLE',
  BARCODE_BATCH_PAGE_SUBTITLE: 'BARCODE_BATCH_PAGE_SUBTITLE',
  BARCODE_BATCH_BADGE_LABEL_STUDIO: 'BARCODE_BATCH_BADGE_LABEL_STUDIO',
  BARCODE_BATCH_RECORDS_QUEUED: 'BARCODE_BATCH_RECORDS_QUEUED',
  BARCODE_BATCH_HERO_TITLE: 'BARCODE_BATCH_HERO_TITLE',
  BARCODE_BATCH_HERO_SUBTITLE: 'BARCODE_BATCH_HERO_SUBTITLE',
  BARCODE_BATCH_STEP_SCHEMA: 'BARCODE_BATCH_STEP_SCHEMA',
  BARCODE_BATCH_STEP_RECORDS: 'BARCODE_BATCH_STEP_RECORDS',
  BARCODE_BATCH_STEP_MAPPING: 'BARCODE_BATCH_STEP_MAPPING',
  BARCODE_BATCH_STEP_EXPORT: 'BARCODE_BATCH_STEP_EXPORT',
  BARCODE_BATCH_STEP1_EYEBROW: 'BARCODE_BATCH_STEP1_EYEBROW',
  BARCODE_BATCH_STEP1_TITLE: 'BARCODE_BATCH_STEP1_TITLE',
  BARCODE_BATCH_STEP1_DESC: 'BARCODE_BATCH_STEP1_DESC',
  BARCODE_BATCH_SOURCE_SCHEMA: 'BARCODE_BATCH_SOURCE_SCHEMA',
  BARCODE_BATCH_SOURCE_LOOKUP: 'BARCODE_BATCH_SOURCE_LOOKUP',
  BARCODE_BATCH_LOOKUP_ID_LABEL: 'BARCODE_BATCH_LOOKUP_ID_LABEL',
  BARCODE_BATCH_LOOKUP_ID_PLACEHOLDER: 'BARCODE_BATCH_LOOKUP_ID_PLACEHOLDER',
  BARCODE_BATCH_LOOKUP_PAYLOAD_LABEL: 'BARCODE_BATCH_LOOKUP_PAYLOAD_LABEL',
  BARCODE_BATCH_LOOKUP_PAYLOAD_PLACEHOLDER: 'BARCODE_BATCH_LOOKUP_PAYLOAD_PLACEHOLDER',
  BARCODE_BATCH_LOOKUP_FETCH: 'BARCODE_BATCH_LOOKUP_FETCH',
  BARCODE_BATCH_LOOKUP_PREVIEW: 'BARCODE_BATCH_LOOKUP_PREVIEW',
  BARCODE_BATCH_LOOKUP_FETCHING: 'BARCODE_BATCH_LOOKUP_FETCHING',
  BARCODE_BATCH_LOOKUP_EMPTY_TITLE: 'BARCODE_BATCH_LOOKUP_EMPTY_TITLE',
  BARCODE_BATCH_LOOKUP_EMPTY_DESC: 'BARCODE_BATCH_LOOKUP_EMPTY_DESC',
  BARCODE_BATCH_LOOKUP_SAMPLE_HINT: 'BARCODE_BATCH_LOOKUP_SAMPLE_HINT',
  BARCODE_BATCH_STEP4_EYEBROW: 'BARCODE_BATCH_STEP4_EYEBROW',
  BARCODE_BATCH_STEP4_TITLE: 'BARCODE_BATCH_STEP4_TITLE',
  BARCODE_BATCH_STEP4_DESC: 'BARCODE_BATCH_STEP4_DESC',
  BARCODE_BATCH_MAPPING_TITLE: 'BARCODE_BATCH_MAPPING_TITLE',
  BARCODE_BATCH_MAPPING_DESC: 'BARCODE_BATCH_MAPPING_DESC',
  BARCODE_BATCH_MAPPING_KEY_PLACEHOLDER: 'BARCODE_BATCH_MAPPING_KEY_PLACEHOLDER',
  BARCODE_BATCH_MAPPING_LABEL_PLACEHOLDER: 'BARCODE_BATCH_MAPPING_LABEL_PLACEHOLDER',
  BARCODE_BATCH_MAPPING_EMPTY: 'BARCODE_BATCH_MAPPING_EMPTY',
  BARCODE_BATCH_INCLUDE_IN_BARCODE_TITLE: 'BARCODE_BATCH_INCLUDE_IN_BARCODE_TITLE',
  BARCODE_BATCH_INCLUDE_IN_BARCODE_DESC: 'BARCODE_BATCH_INCLUDE_IN_BARCODE_DESC',
  BARCODE_BATCH_INCLUDE_IN_BARCODE_EMPTY: 'BARCODE_BATCH_INCLUDE_IN_BARCODE_EMPTY',
  BARCODE_BATCH_INCLUDE_IN_BARCODE_COLUMN: 'BARCODE_BATCH_INCLUDE_IN_BARCODE_COLUMN',
  BARCODE_BATCH_FULL_WIDTH_COLUMN: 'BARCODE_BATCH_FULL_WIDTH_COLUMN',
  BARCODE_BATCH_EXCEL_SHEET_COLUMN: 'BARCODE_BATCH_EXCEL_SHEET_COLUMN',
  BARCODE_BATCH_LABEL_SCOPE_COLUMN: 'BARCODE_BATCH_LABEL_SCOPE_COLUMN',
  BARCODE_BATCH_LABEL_SCOPE_ALL: 'BARCODE_BATCH_LABEL_SCOPE_ALL',
  BARCODE_BATCH_LABEL_SCOPE_MAIN: 'BARCODE_BATCH_LABEL_SCOPE_MAIN',
  BARCODE_BATCH_LABEL_SCOPE_REPEAT: 'BARCODE_BATCH_LABEL_SCOPE_REPEAT',
  BARCODE_BATCH_EMPTY_PLACEHOLDER_TITLE: 'BARCODE_BATCH_EMPTY_PLACEHOLDER_TITLE',
  BARCODE_BATCH_EMPTY_PLACEHOLDER_DESC: 'BARCODE_BATCH_EMPTY_PLACEHOLDER_DESC',
  BARCODE_BATCH_VALUE_INLINE_TITLE: 'BARCODE_BATCH_VALUE_INLINE_TITLE',
  BARCODE_BATCH_VALUE_INLINE_DESC: 'BARCODE_BATCH_VALUE_INLINE_DESC',
  BARCODE_BATCH_HIDE_FOOTER_TITLE: 'BARCODE_BATCH_HIDE_FOOTER_TITLE',
  BARCODE_BATCH_HIDE_FOOTER_DESC: 'BARCODE_BATCH_HIDE_FOOTER_DESC',
  BARCODE_BATCH_SETTINGS_BUTTON: 'BARCODE_BATCH_SETTINGS_BUTTON',
  BARCODE_BATCH_SAVE_TEMPLATE: 'BARCODE_BATCH_SAVE_TEMPLATE',
  BARCODE_BATCH_SAVE_AS_TEMPLATE: 'BARCODE_BATCH_SAVE_AS_TEMPLATE',
  BARCODE_BATCH_SAVE_AS_TEMPLATE_TITLE: 'BARCODE_BATCH_SAVE_AS_TEMPLATE_TITLE',
  BARCODE_BATCH_TOAST_TEMPLATE_UPDATED: 'BARCODE_BATCH_TOAST_TEMPLATE_UPDATED',
  BARCODE_BATCH_LOAD_TEMPLATE: 'BARCODE_BATCH_LOAD_TEMPLATE',
  BARCODE_BATCH_SAVE_TEMPLATE_TITLE: 'BARCODE_BATCH_SAVE_TEMPLATE_TITLE',
  BARCODE_BATCH_SAVE_TEMPLATE_NAME: 'BARCODE_BATCH_SAVE_TEMPLATE_NAME',
  BARCODE_BATCH_SAVE_TEMPLATE_NAME_PLACEHOLDER: 'BARCODE_BATCH_SAVE_TEMPLATE_NAME_PLACEHOLDER',
  BARCODE_BATCH_SAVE_TEMPLATE_CONFIRM: 'BARCODE_BATCH_SAVE_TEMPLATE_CONFIRM',
  BARCODE_BATCH_TOAST_TEMPLATE_SAVED: 'BARCODE_BATCH_TOAST_TEMPLATE_SAVED',
  BARCODE_BATCH_TOAST_TEMPLATE_SAVE_FAILED: 'BARCODE_BATCH_TOAST_TEMPLATE_SAVE_FAILED',
  BARCODE_BATCH_TOAST_TEMPLATE_NAME_REQUIRED: 'BARCODE_BATCH_TOAST_TEMPLATE_NAME_REQUIRED',
  BARCODE_BATCH_TOAST_TEMPLATE_LOADED: 'BARCODE_BATCH_TOAST_TEMPLATE_LOADED',
  BARCODE_BATCH_TOAST_TEMPLATE_LOAD_FAILED: 'BARCODE_BATCH_TOAST_TEMPLATE_LOAD_FAILED',
  BARCODE_BATCH_TOAST_TEMPLATE_EMPTY: 'BARCODE_BATCH_TOAST_TEMPLATE_EMPTY',
  BARCODE_BATCH_SETTINGS_TITLE: 'BARCODE_BATCH_SETTINGS_TITLE',
  BARCODE_BATCH_SETTINGS_EXPORT_TAB: 'BARCODE_BATCH_SETTINGS_EXPORT_TAB',
  BARCODE_BATCH_SETTINGS_IMPORT_TAB: 'BARCODE_BATCH_SETTINGS_IMPORT_TAB',
  BARCODE_BATCH_SETTINGS_EXPORT_HINT: 'BARCODE_BATCH_SETTINGS_EXPORT_HINT',
  BARCODE_BATCH_SETTINGS_IMPORT_HINT: 'BARCODE_BATCH_SETTINGS_IMPORT_HINT',
  BARCODE_BATCH_SETTINGS_COPY: 'BARCODE_BATCH_SETTINGS_COPY',
  BARCODE_BATCH_SETTINGS_DOWNLOAD: 'BARCODE_BATCH_SETTINGS_DOWNLOAD',
  BARCODE_BATCH_SETTINGS_APPLY: 'BARCODE_BATCH_SETTINGS_APPLY',
  BARCODE_BATCH_TOAST_SETTINGS_COPIED: 'BARCODE_BATCH_TOAST_SETTINGS_COPIED',
  BARCODE_BATCH_TOAST_SETTINGS_IMPORTED: 'BARCODE_BATCH_TOAST_SETTINGS_IMPORTED',
  BARCODE_BATCH_TOAST_SETTINGS_INVALID: 'BARCODE_BATCH_TOAST_SETTINGS_INVALID',
  BARCODE_BATCH_TOAST_LOOKUP_ID_REQUIRED: 'BARCODE_BATCH_TOAST_LOOKUP_ID_REQUIRED',
  BARCODE_BATCH_TOAST_LOOKUP_PAYLOAD_INVALID: 'BARCODE_BATCH_TOAST_LOOKUP_PAYLOAD_INVALID',
  BARCODE_BATCH_TOAST_LOOKUP_FETCHED: 'BARCODE_BATCH_TOAST_LOOKUP_FETCHED',
  BARCODE_BATCH_TOAST_LOOKUP_PREVIEWED: 'BARCODE_BATCH_TOAST_LOOKUP_PREVIEWED',
  BARCODE_BATCH_TOAST_LOOKUP_EMPTY: 'BARCODE_BATCH_TOAST_LOOKUP_EMPTY',
  BARCODE_BATCH_TOAST_LOOKUP_FAILED: 'BARCODE_BATCH_TOAST_LOOKUP_FAILED',
  BARCODE_BATCH_TOAST_LOOKUP_EXPORT_READY: 'BARCODE_BATCH_TOAST_LOOKUP_EXPORT_READY',
  BARCODE_BATCH_COMPANY_ALL_COMPANIES: 'BARCODE_BATCH_COMPANY_ALL_COMPANIES',
  BARCODE_BATCH_COMPANY_SELECT: 'BARCODE_BATCH_COMPANY_SELECT',
  BARCODE_BATCH_SCHEMA_LABEL: 'BARCODE_BATCH_SCHEMA_LABEL',
  BARCODE_BATCH_SCHEMA_LOADING: 'BARCODE_BATCH_SCHEMA_LOADING',
  BARCODE_BATCH_SCHEMA_PLACEHOLDER: 'BARCODE_BATCH_SCHEMA_PLACEHOLDER',
  BARCODE_BATCH_SELECT_RECORDS: 'BARCODE_BATCH_SELECT_RECORDS',
  BARCODE_BATCH_ADD_TO_LIST: 'BARCODE_BATCH_ADD_TO_LIST',
  BARCODE_BATCH_EMPTY_SCHEMA_TITLE: 'BARCODE_BATCH_EMPTY_SCHEMA_TITLE',
  BARCODE_BATCH_EMPTY_SCHEMA_DESC: 'BARCODE_BATCH_EMPTY_SCHEMA_DESC',
  BARCODE_BATCH_PRINT_QUEUE: 'BARCODE_BATCH_PRINT_QUEUE',
  BARCODE_BATCH_QUEUE_ITEMS: 'BARCODE_BATCH_QUEUE_ITEMS',
  BARCODE_BATCH_QUEUE_HINT: 'BARCODE_BATCH_QUEUE_HINT',
  BARCODE_BATCH_REMOVE_ARIA: 'BARCODE_BATCH_REMOVE_ARIA',
  BARCODE_BATCH_STEP2_EYEBROW: 'BARCODE_BATCH_STEP2_EYEBROW',
  BARCODE_BATCH_STEP2_TITLE: 'BARCODE_BATCH_STEP2_TITLE',
  BARCODE_BATCH_STEP2_DESC: 'BARCODE_BATCH_STEP2_DESC',
  BARCODE_BATCH_SYMBOLOGY_LABEL: 'BARCODE_BATCH_SYMBOLOGY_LABEL',
  BARCODE_BATCH_SYMBOLOGY_PLACEHOLDER: 'BARCODE_BATCH_SYMBOLOGY_PLACEHOLDER',
  BARCODE_BATCH_LABEL_LANGUAGE_LABEL: 'BARCODE_BATCH_LABEL_LANGUAGE_LABEL',
  BARCODE_BATCH_LABEL_LANGUAGE_PLACEHOLDER: 'BARCODE_BATCH_LABEL_LANGUAGE_PLACEHOLDER',
  BARCODE_BATCH_STEP3_EYEBROW: 'BARCODE_BATCH_STEP3_EYEBROW',
  BARCODE_BATCH_STEP3_TITLE: 'BARCODE_BATCH_STEP3_TITLE',
  BARCODE_BATCH_STEP3_DESC: 'BARCODE_BATCH_STEP3_DESC',
  BARCODE_BATCH_LABEL_WIDTH: 'BARCODE_BATCH_LABEL_WIDTH',
  BARCODE_BATCH_LABEL_HEIGHT: 'BARCODE_BATCH_LABEL_HEIGHT',
  BARCODE_BATCH_HMI_COLUMNS: 'BARCODE_BATCH_HMI_COLUMNS',
  BARCODE_BATCH_HMI_COLUMNS_HINT: 'BARCODE_BATCH_HMI_COLUMNS_HINT',
  BARCODE_BATCH_HMI_ALIGN: 'BARCODE_BATCH_HMI_ALIGN',
  BARCODE_BATCH_ALIGN_LEFT: 'BARCODE_BATCH_ALIGN_LEFT',
  BARCODE_BATCH_ALIGN_CENTER: 'BARCODE_BATCH_ALIGN_CENTER',
  BARCODE_BATCH_ALIGN_RIGHT: 'BARCODE_BATCH_ALIGN_RIGHT',
  BARCODE_BATCH_BARCODE_POSITION: 'BARCODE_BATCH_BARCODE_POSITION',
  BARCODE_BATCH_POS_BARCODE_LEFT: 'BARCODE_BATCH_POS_BARCODE_LEFT',
  BARCODE_BATCH_POS_BARCODE_RIGHT: 'BARCODE_BATCH_POS_BARCODE_RIGHT',
  BARCODE_BATCH_POS_BARCODE_TOP: 'BARCODE_BATCH_POS_BARCODE_TOP',
  BARCODE_BATCH_POS_BARCODE_BOTTOM: 'BARCODE_BATCH_POS_BARCODE_BOTTOM',
  BARCODE_BATCH_LOGO_TITLE: 'BARCODE_BATCH_LOGO_TITLE',
  BARCODE_BATCH_LOGO_DESC: 'BARCODE_BATCH_LOGO_DESC',
  BARCODE_BATCH_LOGO_POSITION: 'BARCODE_BATCH_LOGO_POSITION',
  BARCODE_BATCH_LOGO_POS_TOP_RIGHT: 'BARCODE_BATCH_LOGO_POS_TOP_RIGHT',
  BARCODE_BATCH_LOGO_POS_TOP_LEFT: 'BARCODE_BATCH_LOGO_POS_TOP_LEFT',
  BARCODE_BATCH_LOGO_POS_BOTTOM_RIGHT: 'BARCODE_BATCH_LOGO_POS_BOTTOM_RIGHT',
  BARCODE_BATCH_LOGO_POS_BOTTOM_LEFT: 'BARCODE_BATCH_LOGO_POS_BOTTOM_LEFT',
  BARCODE_BATCH_LOGO_SIZE: 'BARCODE_BATCH_LOGO_SIZE',
  BARCODE_BATCH_BARCODE_SIZE: 'BARCODE_BATCH_BARCODE_SIZE',
  BARCODE_BATCH_FONT_SIZE: 'BARCODE_BATCH_FONT_SIZE',
  BARCODE_BATCH_LINE_HEIGHT: 'BARCODE_BATCH_LINE_HEIGHT',
  BARCODE_BATCH_BORDER_ROUNDNESS: 'BARCODE_BATCH_BORDER_ROUNDNESS',
  BARCODE_BATCH_CONTENT_REPEATS: 'BARCODE_BATCH_CONTENT_REPEATS',
  BARCODE_BATCH_CONTENT_REPEATS_HINT: 'BARCODE_BATCH_CONTENT_REPEATS_HINT',
  BARCODE_BATCH_PREVIEW_TITLE: 'BARCODE_BATCH_PREVIEW_TITLE',
  BARCODE_BATCH_PREVIEW_DESC: 'BARCODE_BATCH_PREVIEW_DESC',
  BARCODE_BATCH_PREVIEW_MAXIMIZE: 'BARCODE_BATCH_PREVIEW_MAXIMIZE',
  BARCODE_BATCH_PREVIEW_MAXIMIZE_TITLE: 'BARCODE_BATCH_PREVIEW_MAXIMIZE_TITLE',
  BARCODE_BATCH_PREVIEW_UNAVAILABLE: 'BARCODE_BATCH_PREVIEW_UNAVAILABLE',
  BARCODE_BATCH_PREVIEW_UNAVAILABLE_DESC: 'BARCODE_BATCH_PREVIEW_UNAVAILABLE_DESC',
  BARCODE_BATCH_GENERATE_ZIP: 'BARCODE_BATCH_GENERATE_ZIP',
  BARCODE_BATCH_EXPORT_EXCEL: 'BARCODE_BATCH_EXPORT_EXCEL',
  BARCODE_BATCH_DOWNLOAD_PACK_A4: 'BARCODE_BATCH_DOWNLOAD_PACK_A4',
  BARCODE_BATCH_DOWNLOAD_PACK_LABEL: 'BARCODE_BATCH_DOWNLOAD_PACK_LABEL',
  BARCODE_BATCH_DOWNLOADING_PACK: 'BARCODE_BATCH_DOWNLOADING_PACK',
  BARCODE_BATCH_TOAST_PACK_DOWNLOADED: 'BARCODE_BATCH_TOAST_PACK_DOWNLOADED',
  BARCODE_BATCH_EXPORTING_EXCEL: 'BARCODE_BATCH_EXPORTING_EXCEL',
  BARCODE_BATCH_TOAST_EXCEL_EXPORTED: 'BARCODE_BATCH_TOAST_EXCEL_EXPORTED',
  BARCODE_BATCH_EXCEL_ROW_NO: 'BARCODE_BATCH_EXCEL_ROW_NO',
  BARCODE_BATCH_TOAST_EXCEL_NO_COLUMNS: 'BARCODE_BATCH_TOAST_EXCEL_NO_COLUMNS',
  BARCODE_BATCH_TOAST_EXCEL_FAILED: 'BARCODE_BATCH_TOAST_EXCEL_FAILED',
  BARCODE_BATCH_BUILDING_ZIP: 'BARCODE_BATCH_BUILDING_ZIP',
  BARCODE_BATCH_PRINT_PREVIEW: 'BARCODE_BATCH_PRINT_PREVIEW',
  BARCODE_BATCH_EXPORT_HINT: 'BARCODE_BATCH_EXPORT_HINT',
  BARCODE_BATCH_PRINT_PREVIEW_ALL: 'BARCODE_BATCH_PRINT_PREVIEW_ALL',
  BARCODE_BATCH_PRINT_ITEM_COUNT: 'BARCODE_BATCH_PRINT_ITEM_COUNT',
  BARCODE_BATCH_PRINT_PAGE_LABEL: 'BARCODE_BATCH_PRINT_PAGE_LABEL',
  BARCODE_BATCH_PRINT_PAGE_OF: 'BARCODE_BATCH_PRINT_PAGE_OF',
  BARCODE_BATCH_PRINT_PREV_PAGE: 'BARCODE_BATCH_PRINT_PREV_PAGE',
  BARCODE_BATCH_PRINT_NEXT_PAGE: 'BARCODE_BATCH_PRINT_NEXT_PAGE',
  BARCODE_BATCH_PRINT_LABELS: 'BARCODE_BATCH_PRINT_LABELS',
  BARCODE_BATCH_PRINT_PAPER_TYPE: 'BARCODE_BATCH_PRINT_PAPER_TYPE',
  BARCODE_BATCH_PRINT_PAPER_LABEL: 'BARCODE_BATCH_PRINT_PAPER_LABEL',
  BARCODE_BATCH_PRINT_PAPER_A4: 'BARCODE_BATCH_PRINT_PAPER_A4',
  BARCODE_BATCH_PRINT_ORIENTATION: 'BARCODE_BATCH_PRINT_ORIENTATION',
  BARCODE_BATCH_PRINT_ORIENTATION_PORTRAIT: 'BARCODE_BATCH_PRINT_ORIENTATION_PORTRAIT',
  BARCODE_BATCH_PRINT_ORIENTATION_LANDSCAPE: 'BARCODE_BATCH_PRINT_ORIENTATION_LANDSCAPE',
  BARCODE_BATCH_PRINT_FILL_WIDTH_TITLE: 'BARCODE_BATCH_PRINT_FILL_WIDTH_TITLE',
  BARCODE_BATCH_PRINT_FILL_WIDTH_DESC: 'BARCODE_BATCH_PRINT_FILL_WIDTH_DESC',
  BARCODE_BATCH_PRINT_SAVE_PDF_HINT: 'BARCODE_BATCH_PRINT_SAVE_PDF_HINT',
  BARCODE_BATCH_PRINT_ACTION: 'BARCODE_BATCH_PRINT_ACTION',
  BARCODE_BATCH_PREPARING: 'BARCODE_BATCH_PREPARING',
  BARCODE_BATCH_RECORD_ID: 'BARCODE_BATCH_RECORD_ID',
  BARCODE_BATCH_RECORD: 'BARCODE_BATCH_RECORD',
  BARCODE_BATCH_RECORD_FALLBACK: 'BARCODE_BATCH_RECORD_FALLBACK',
  BARCODE_BATCH_TOAST_NOTHING_PRINT: 'BARCODE_BATCH_TOAST_NOTHING_PRINT',
  BARCODE_BATCH_TOAST_PRINT_FAILED: 'BARCODE_BATCH_TOAST_PRINT_FAILED',
  BARCODE_BATCH_TOAST_PICK_RECORDS: 'BARCODE_BATCH_TOAST_PICK_RECORDS',
  BARCODE_BATCH_TOAST_ALREADY_IN_LIST: 'BARCODE_BATCH_TOAST_ALREADY_IN_LIST',
  BARCODE_BATCH_TOAST_ADDED: 'BARCODE_BATCH_TOAST_ADDED',
  BARCODE_BATCH_TOAST_ADD_RECORDS: 'BARCODE_BATCH_TOAST_ADD_RECORDS',
  BARCODE_BATCH_TOAST_ZIP_PARTIAL: 'BARCODE_BATCH_TOAST_ZIP_PARTIAL',
  BARCODE_BATCH_TOAST_ZIP_SUCCESS: 'BARCODE_BATCH_TOAST_ZIP_SUCCESS',
  BARCODE_BATCH_TOAST_ZIP_FAILED: 'BARCODE_BATCH_TOAST_ZIP_FAILED',
} as const;

const L = barcodeBatchTranslationKeys;

/** Replace `{{name}}` placeholders in a translated template. */
export function formatBarcodeBatchMessage(
  template: string,
  replacements: Record<string, string | number>
): string {
  return Object.entries(replacements).reduce(
    (message, [key, value]) => message.replaceAll(`{{${key}}}`, String(value)),
    template
  );
}

export const barcodeBatchTranslations: TranslationEntry[] = [
  { key: L.BARCODE_BATCH_PAGE_TITLE, translations: [{ en: 'Barcode Management' }, { fa: 'مدیریت بارکد' }] },
  {
    key: L.BARCODE_BATCH_PAGE_SUBTITLE,
    translations: [
      { en: 'Queue schema records, configure symbology and layout, then export or print labels.' },
      { fa: 'رکوردها را از فرم انتخاب کنید، سمبولوژی و چیدمان را تنظیم کنید، سپس برچسب‌ها را خروجی یا چاپ کنید.' },
    ],
  },
  { key: L.BARCODE_BATCH_BADGE_LABEL_STUDIO, translations: [{ en: 'Label studio' }, { fa: 'استودیو برچسب' }] },
  {
    key: L.BARCODE_BATCH_RECORDS_QUEUED,
    translations: [{ en: '{{count}} records queued' }, { fa: '{{count}} رکورد در صف' }],
  },
  { key: L.BARCODE_BATCH_HERO_TITLE, translations: [{ en: 'Batch barcode labels' }, { fa: 'برچسب‌های بارکد گروهی' }] },
  {
    key: L.BARCODE_BATCH_HERO_SUBTITLE,
    translations: [
      { en: 'Pick a schema, queue records, tune the layout, then export a ZIP or send labels straight to print.' },
      { fa: 'فرم را انتخاب کنید، رکوردها را به صف اضافه کنید، چیدمان را تنظیم کنید و ZIP بگیرید یا مستقیم چاپ کنید.' },
    ],
  },
  { key: L.BARCODE_BATCH_STEP_SCHEMA, translations: [{ en: 'Source' }, { fa: 'منبع' }] },
  { key: L.BARCODE_BATCH_STEP_RECORDS, translations: [{ en: 'Records' }, { fa: 'رکوردها' }] },
  { key: L.BARCODE_BATCH_STEP_MAPPING, translations: [{ en: 'Mapping' }, { fa: 'نگاشت' }] },
  { key: L.BARCODE_BATCH_STEP_EXPORT, translations: [{ en: 'Export' }, { fa: 'خروجی' }] },
  { key: L.BARCODE_BATCH_STEP1_EYEBROW, translations: [{ en: 'Step 1' }, { fa: 'مرحله ۱' }] },
  { key: L.BARCODE_BATCH_STEP1_TITLE, translations: [{ en: 'Data source & records' }, { fa: 'منبع داده و رکوردها' }] },
  {
    key: L.BARCODE_BATCH_STEP1_DESC,
    translations: [
      { en: 'Choose schema records or a lookup fetch, then add rows to the print queue.' },
      { fa: 'رکوردهای فرم یا نتیجه lookup را انتخاب کنید و به صف چاپ اضافه کنید.' },
    ],
  },
  { key: L.BARCODE_BATCH_SOURCE_SCHEMA, translations: [{ en: 'Schema & records' }, { fa: 'فرم و رکوردها' }] },
  { key: L.BARCODE_BATCH_SOURCE_LOOKUP, translations: [{ en: 'Lookup' }, { fa: 'Lookup' }] },
  { key: L.BARCODE_BATCH_LOOKUP_ID_LABEL, translations: [{ en: 'Lookup ID' }, { fa: 'شناسه Lookup' }] },
  {
    key: L.BARCODE_BATCH_LOOKUP_ID_PLACEHOLDER,
    translations: [{ en: 'e.g. 01M2WR47KN67EEBG8BMM2TECF4' }, { fa: 'e.g. 01M2WR47KN67EEBG8BMM2TECF4' }],
  },
  { key: L.BARCODE_BATCH_LOOKUP_PAYLOAD_LABEL, translations: [{ en: 'Payload (JSON)' }, { fa: 'بدنه درخواست (JSON)' }] },
  {
    key: L.BARCODE_BATCH_LOOKUP_PAYLOAD_PLACEHOLDER,
    translations: [
      { en: '{"Storeref":1000005012792,"limit":"50","page":"1"}' },
      { fa: '{"Storeref":1000005012792,"limit":"50","page":"1"}' },
    ],
  },
  { key: L.BARCODE_BATCH_LOOKUP_FETCH, translations: [{ en: 'Fetch lookup rows' }, { fa: 'دریافت ردیف‌های Lookup' }] },
  { key: L.BARCODE_BATCH_LOOKUP_PREVIEW, translations: [{ en: 'Preview label' }, { fa: 'پیش‌نمایش برچسب' }] },
  { key: L.BARCODE_BATCH_LOOKUP_FETCHING, translations: [{ en: 'Fetching…' }, { fa: 'در حال دریافت…' }] },
  {
    key: L.BARCODE_BATCH_LOOKUP_EMPTY_TITLE,
    translations: [{ en: 'Preview a sample label' }, { fa: 'یک برچسب نمونه را پیش‌نمایش کنید' }],
  },
  {
    key: L.BARCODE_BATCH_LOOKUP_EMPTY_DESC,
    translations: [
      { en: 'Enter lookup ID and payload, then preview (limit 1). ZIP / print-all use the limit in your payload.' },
      { fa: 'شناسه و بدنه Lookup را وارد کنید، سپس پیش‌نمایش بگیرید (حد ۱). ZIP و چاپ همه از limit بدنه استفاده می‌کنند.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_LOOKUP_SAMPLE_HINT,
    translations: [
      { en: 'Sample loaded (limit 1). Configure mapping and layout, then ZIP or print with your payload limit.' },
      { fa: 'نمونه بارگذاری شد (حد ۱). نگاشت و چیدمان را تنظیم کنید، سپس با limit بدنه ZIP بگیرید یا چاپ کنید.' },
    ],
  },
  { key: L.BARCODE_BATCH_STEP4_EYEBROW, translations: [{ en: 'Step 4' }, { fa: 'مرحله ۴' }] },
  { key: L.BARCODE_BATCH_STEP4_TITLE, translations: [{ en: 'HMI field mapping' }, { fa: 'نگاشت فیلدهای HMI' }] },
  {
    key: L.BARCODE_BATCH_STEP4_DESC,
    translations: [
      { en: 'Map data keys to label captions. Optionally include fields in the encoded barcode value.' },
      { fa: 'کلیدهای داده را به عناوین برچسب نگاشت کنید. در صورت نیاز فیلدها را در مقدار بارکد هم بگنجانید.' },
    ],
  },
  { key: L.BARCODE_BATCH_MAPPING_TITLE, translations: [{ en: 'Key → label' }, { fa: 'کلید ← برچسب' }] },
  {
    key: L.BARCODE_BATCH_MAPPING_DESC,
    translations: [
      { en: 'Key is the field from lookup/schema data (e.g. StoreCode). Value is the printed caption (e.g. کد انبار).' },
      { fa: 'کلید نام فیلد داده است (مثل StoreCode). مقدار، عنوان چاپ‌شده است (مثل کد انبار).' },
    ],
  },
  {
    key: L.BARCODE_BATCH_MAPPING_KEY_PLACEHOLDER,
    translations: [{ en: 'StoreCode' }, { fa: 'StoreCode' }],
  },
  {
    key: L.BARCODE_BATCH_MAPPING_LABEL_PLACEHOLDER,
    translations: [{ en: 'کد انبار' }, { fa: 'کد انبار' }],
  },
  {
    key: L.BARCODE_BATCH_MAPPING_EMPTY,
    translations: [
      { en: 'No mappings yet. Add optional key → label rows for the HMI text.' },
      { fa: 'هنوز نگاشتی نیست. ردیف‌های اختیاری کلید ← برچسب را برای متن HMI اضافه کنید.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_INCLUDE_IN_BARCODE_TITLE,
    translations: [{ en: 'Include in barcode value' }, { fa: 'گنجاندن در مقدار بارکد' }],
  },
  {
    key: L.BARCODE_BATCH_INCLUDE_IN_BARCODE_DESC,
    translations: [
      { en: 'Enabled fields are concatenated (|) into the DataMatrix / barcode payload.' },
      { fa: 'فیلدهای فعال با جداکننده | در مقدار DataMatrix / بارکد کنار هم قرار می‌گیرند.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_INCLUDE_IN_BARCODE_EMPTY,
    translations: [
      { en: 'Add mapping rows above to choose which values go into the barcode.' },
      { fa: 'ردیف‌های نگاشت را بالا اضافه کنید تا مشخص شود کدام مقادیر وارد بارکد شوند.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_INCLUDE_IN_BARCODE_COLUMN,
    translations: [{ en: 'In barcode' }, { fa: 'در بارکد' }],
  },
  {
    key: L.BARCODE_BATCH_FULL_WIDTH_COLUMN,
    translations: [{ en: 'Full width' }, { fa: 'تمام‌عرض' }],
  },
  {
    key: L.BARCODE_BATCH_EXCEL_SHEET_COLUMN,
    translations: [{ en: 'Excel sheet' }, { fa: 'برگه اکسل' }],
  },
  {
    key: L.BARCODE_BATCH_LABEL_SCOPE_COLUMN,
    translations: [{ en: 'Labels' }, { fa: 'برچسب‌ها' }],
  },
  {
    key: L.BARCODE_BATCH_LABEL_SCOPE_ALL,
    translations: [{ en: 'All Labels' }, { fa: 'همه برچسب‌ها' }],
  },
  {
    key: L.BARCODE_BATCH_LABEL_SCOPE_MAIN,
    translations: [{ en: 'Main Label' }, { fa: 'برچسب اصلی' }],
  },
  {
    key: L.BARCODE_BATCH_LABEL_SCOPE_REPEAT,
    translations: [{ en: 'Repeat Labels' }, { fa: 'برچسب‌های تکرار' }],
  },
  {
    key: L.BARCODE_BATCH_EMPTY_PLACEHOLDER_TITLE,
    translations: [{ en: 'Empty placeholder' }, { fa: 'جای‌خالی برای مقدار خالی' }],
  },
  {
    key: L.BARCODE_BATCH_EMPTY_PLACEHOLDER_DESC,
    translations: [
      { en: 'When on, empty values still show the caption with underscores (______). When off, empty fields are skipped.' },
      { fa: 'روشن: مقدار خالی با زیرخط (______) زیر عنوان نمایش داده می‌شود. خاموش: فیلدهای خالی حذف می‌شوند.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_VALUE_INLINE_TITLE,
    translations: [{ en: 'Value in front of label' }, { fa: 'مقدار جلوی عنوان' }],
  },
  {
    key: L.BARCODE_BATCH_VALUE_INLINE_DESC,
    translations: [
      { en: 'Show “Label: Value” on one line instead of stacking the value under the label.' },
      { fa: 'عنوان و مقدار را در یک خط («عنوان: مقدار») نشان بده، نه در دو سطر جدا.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_HIDE_FOOTER_TITLE,
    translations: [{ en: 'Hide footer data' }, { fa: 'مخفی‌کردن داده پاورقی' }],
  },
  {
    key: L.BARCODE_BATCH_HIDE_FOOTER_DESC,
    translations: [
      { en: 'Remove schema id and record id from the bottom of the label.' },
      { fa: 'شناسه اسکیما و شناسه رکورد را از پایین برچسب حذف کن.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_BUTTON,
    translations: [{ en: 'Export / Import' }, { fa: 'خروجی / ورودی' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_TEMPLATE,
    translations: [{ en: 'Save template' }, { fa: 'ذخیره قالب' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_AS_TEMPLATE,
    translations: [{ en: 'Save as' }, { fa: 'ذخیره به‌عنوان' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_AS_TEMPLATE_TITLE,
    translations: [{ en: 'Save into template' }, { fa: 'ذخیره در قالب' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_UPDATED,
    translations: [{ en: 'Template updated' }, { fa: 'قالب به‌روزرسانی شد' }],
  },
  {
    key: L.BARCODE_BATCH_LOAD_TEMPLATE,
    translations: [{ en: 'Load template' }, { fa: 'بارگذاری قالب' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_TEMPLATE_TITLE,
    translations: [{ en: 'Save barcode template' }, { fa: 'ذخیره قالب بارکد' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_TEMPLATE_NAME,
    translations: [{ en: 'Template name' }, { fa: 'نام قالب' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_TEMPLATE_NAME_PLACEHOLDER,
    translations: [{ en: 'Warehouse label' }, { fa: 'برچسب انبار' }],
  },
  {
    key: L.BARCODE_BATCH_SAVE_TEMPLATE_CONFIRM,
    translations: [{ en: 'Save' }, { fa: 'ذخیره' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_SAVED,
    translations: [{ en: 'Template saved' }, { fa: 'قالب ذخیره شد' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_SAVE_FAILED,
    translations: [{ en: 'Could not save template' }, { fa: 'ذخیره قالب انجام نشد' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_NAME_REQUIRED,
    translations: [{ en: 'Enter a template name' }, { fa: 'نام قالب را وارد کنید' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_LOADED,
    translations: [{ en: 'Template loaded' }, { fa: 'قالب بارگذاری شد' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_LOAD_FAILED,
    translations: [{ en: 'Could not load template' }, { fa: 'بارگذاری قالب انجام نشد' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_TEMPLATE_EMPTY,
    translations: [{ en: 'This template has no saved settings' }, { fa: 'این قالب تنظیمات ذخیره‌شده ندارد' }],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_TITLE,
    translations: [{ en: 'Barcode wizard settings' }, { fa: 'تنظیمات ویزارد بارکد' }],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_EXPORT_TAB,
    translations: [{ en: 'Export' }, { fa: 'خروجی' }],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_IMPORT_TAB,
    translations: [{ en: 'Import' }, { fa: 'ورودی' }],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_EXPORT_HINT,
    translations: [
      { en: 'Copy or download JSON for data source, mapping, symbology, and label layout.' },
      { fa: 'JSON منبع داده، نگاشت، سمبولوژی و چیدمان برچسب را کپی یا دانلود کنید.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_IMPORT_HINT,
    translations: [
      { en: 'Paste a previously exported JSON, then apply to restore the wizard.' },
      { fa: 'JSON خروجی‌گرفته را بچسبانید و اعمال کنید تا ویزارد بازسازی شود.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_COPY,
    translations: [{ en: 'Copy JSON' }, { fa: 'کپی JSON' }],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_DOWNLOAD,
    translations: [{ en: 'Download JSON' }, { fa: 'دانلود JSON' }],
  },
  {
    key: L.BARCODE_BATCH_SETTINGS_APPLY,
    translations: [{ en: 'Apply import' }, { fa: 'اعمال ورودی' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_SETTINGS_COPIED,
    translations: [{ en: 'Settings copied.' }, { fa: 'تنظیمات کپی شد.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_SETTINGS_IMPORTED,
    translations: [{ en: 'Settings imported.' }, { fa: 'تنظیمات وارد شد.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_SETTINGS_INVALID,
    translations: [{ en: 'Invalid settings JSON.' }, { fa: 'JSON تنظیمات نامعتبر است.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_ID_REQUIRED,
    translations: [{ en: 'Enter a lookup ID before fetching.' }, { fa: 'قبل از دریافت، شناسه Lookup را وارد کنید.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_PAYLOAD_INVALID,
    translations: [{ en: 'Payload must be a valid JSON object.' }, { fa: 'بدنه باید یک آبجکت JSON معتبر باشد.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_FETCHED,
    translations: [{ en: 'Queued {{count}} lookup row(s).' }, { fa: '{{count}} ردیف Lookup به صف اضافه شد.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_PREVIEWED,
    translations: [{ en: 'Sample label loaded.' }, { fa: 'برچسب نمونه بارگذاری شد.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_EMPTY,
    translations: [{ en: 'Lookup returned no rows.' }, { fa: 'Lookup هیچ ردیفی برنگرداند.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_FAILED,
    translations: [{ en: 'Lookup fetch failed.' }, { fa: 'دریافت Lookup ناموفق بود.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_LOOKUP_EXPORT_READY,
    translations: [{ en: 'Loaded {{count}} row(s) for export.' }, { fa: '{{count}} ردیف برای خروجی بارگذاری شد.' }],
  },
  {
    key: L.BARCODE_BATCH_COMPANY_ALL_COMPANIES,
    translations: [
      {
        en: 'This schema is company-scoped. "All companies" is selected — pick a single company in the header so APIs receive companyIds.',
      },
      {
        fa: 'این فرم به شرکت وابسته است. «همه شرکت‌ها» انتخاب شده — یک شرکت در سربرگ انتخاب کنید تا companyIds به API ارسال شود.',
      },
    ],
  },
  {
    key: L.BARCODE_BATCH_COMPANY_SELECT,
    translations: [
      { en: 'This schema is company-scoped. Select a company in the app header so requests include companyIds.' },
      { fa: 'این فرم به شرکت وابسته است. یک شرکت در سربرگ برنامه انتخاب کنید تا companyIds در درخواست‌ها ارسال شود.' },
    ],
  },
  { key: L.BARCODE_BATCH_SCHEMA_LABEL, translations: [{ en: 'Route (schema)' }, { fa: 'مسیر (فرم)' }] },
  { key: L.BARCODE_BATCH_SCHEMA_LOADING, translations: [{ en: 'Loading schemas…' }, { fa: 'در حال بارگذاری فرم‌ها…' }] },
  { key: L.BARCODE_BATCH_SCHEMA_PLACEHOLDER, translations: [{ en: 'Choose a schema' }, { fa: 'یک فرم انتخاب کنید' }] },
  { key: L.BARCODE_BATCH_SELECT_RECORDS, translations: [{ en: 'Select records' }, { fa: 'انتخاب رکوردها' }] },
  { key: L.BARCODE_BATCH_ADD_TO_LIST, translations: [{ en: 'Add to list' }, { fa: 'افزودن به لیست' }] },
  { key: L.BARCODE_BATCH_EMPTY_SCHEMA_TITLE, translations: [{ en: 'Start with a schema' }, { fa: 'با انتخاب فرم شروع کنید' }] },
  {
    key: L.BARCODE_BATCH_EMPTY_SCHEMA_DESC,
    translations: [{ en: 'Select a route above to unlock the record picker.' }, { fa: 'مسیر را بالا انتخاب کنید تا انتخابگر رکورد فعال شود.' }],
  },
  { key: L.BARCODE_BATCH_PRINT_QUEUE, translations: [{ en: 'Print queue' }, { fa: 'صف چاپ' }] },
  { key: L.BARCODE_BATCH_QUEUE_ITEMS, translations: [{ en: '{{count}} items' }, { fa: '{{count}} مورد' }] },
  {
    key: L.BARCODE_BATCH_QUEUE_HINT,
    translations: [
      { en: 'ZIP and print-all include every queued record with the selected symbology.' },
      { fa: 'ZIP و چاپ همه شامل تمام رکوردهای صف با سمبولوژی انتخاب‌شده است.' },
    ],
  },
  { key: L.BARCODE_BATCH_REMOVE_ARIA, translations: [{ en: 'Remove {{id}}' }, { fa: 'حذف {{id}}' }] },
  { key: L.BARCODE_BATCH_STEP2_EYEBROW, translations: [{ en: 'Step 2' }, { fa: 'مرحله ۲' }] },
  { key: L.BARCODE_BATCH_STEP2_TITLE, translations: [{ en: 'Symbology' }, { fa: 'سمبولوژی' }] },
  {
    key: L.BARCODE_BATCH_STEP2_DESC,
    translations: [
      { en: 'Pick the barcode standard that matches your scanners and regulatory requirements.' },
      { fa: 'استاندارد بارکد متناسب با اسکنرها و الزامات نظارتی را انتخاب کنید.' },
    ],
  },
  { key: L.BARCODE_BATCH_SYMBOLOGY_LABEL, translations: [{ en: 'Symbology' }, { fa: 'سمبولوژی' }] },
  { key: L.BARCODE_BATCH_SYMBOLOGY_PLACEHOLDER, translations: [{ en: 'Choose symbology' }, { fa: 'سمبولوژی را انتخاب کنید' }] },
  { key: L.BARCODE_BATCH_LABEL_LANGUAGE_LABEL, translations: [{ en: 'Label language' }, { fa: 'زبان برچسب' }] },
  {
    key: L.BARCODE_BATCH_LABEL_LANGUAGE_PLACEHOLDER,
    translations: [{ en: 'Choose label language' }, { fa: 'زبان برچسب را انتخاب کنید' }],
  },
  { key: L.BARCODE_BATCH_STEP3_EYEBROW, translations: [{ en: 'Step 3' }, { fa: 'مرحله ۳' }] },
  { key: L.BARCODE_BATCH_STEP3_TITLE, translations: [{ en: 'Label layout' }, { fa: 'چیدمان برچسب' }] },
  {
    key: L.BARCODE_BATCH_STEP3_DESC,
    translations: [
      { en: 'Dimensions, alignment, and branding for every label in the batch.' },
      { fa: 'ابعاد، تراز و برند برای هر برچسب در این گروه.' },
    ],
  },
  { key: L.BARCODE_BATCH_LABEL_WIDTH, translations: [{ en: 'Width (px)' }, { fa: 'عرض (px)' }] },
  { key: L.BARCODE_BATCH_LABEL_HEIGHT, translations: [{ en: 'Height (px)' }, { fa: 'ارتفاع (px)' }] },
  { key: L.BARCODE_BATCH_HMI_COLUMNS, translations: [{ en: 'Text columns' }, { fa: 'ستون‌های متن' }] },
  {
    key: L.BARCODE_BATCH_HMI_COLUMNS_HINT,
    translations: [
      { en: 'HMI fields flow across a 1–4 column grid.' },
      { fa: 'فیلدهای HMI در یک شبکه ۱ تا ۴ ستونی چیده می‌شوند.' },
    ],
  },
  { key: L.BARCODE_BATCH_HMI_ALIGN, translations: [{ en: 'HMI text alignment' }, { fa: 'تراز متن HMI' }] },
  { key: L.BARCODE_BATCH_ALIGN_LEFT, translations: [{ en: 'Left' }, { fa: 'چپ' }] },
  { key: L.BARCODE_BATCH_ALIGN_CENTER, translations: [{ en: 'Center' }, { fa: 'وسط' }] },
  { key: L.BARCODE_BATCH_ALIGN_RIGHT, translations: [{ en: 'Right' }, { fa: 'راست' }] },
  { key: L.BARCODE_BATCH_BARCODE_POSITION, translations: [{ en: 'Barcode position' }, { fa: 'موقعیت بارکد' }] },
  {
    key: L.BARCODE_BATCH_POS_BARCODE_LEFT,
    translations: [{ en: 'Barcode left, text right' }, { fa: 'بارکد چپ، متن راست' }],
  },
  {
    key: L.BARCODE_BATCH_POS_BARCODE_RIGHT,
    translations: [{ en: 'Text left, barcode right' }, { fa: 'متن چپ، بارکد راست' }],
  },
  {
    key: L.BARCODE_BATCH_POS_BARCODE_TOP,
    translations: [{ en: 'Barcode top, text bottom' }, { fa: 'بارکد بالا، متن پایین' }],
  },
  {
    key: L.BARCODE_BATCH_POS_BARCODE_BOTTOM,
    translations: [{ en: 'Text top, barcode bottom' }, { fa: 'متن بالا، بارکد پایین' }],
  },
  { key: L.BARCODE_BATCH_LOGO_TITLE, translations: [{ en: 'Logo' }, { fa: 'لوگو' }] },
  {
    key: L.BARCODE_BATCH_LOGO_DESC,
    translations: [
      { en: 'Pick a company logo or custom URL — same options as print custom settings.' },
      { fa: 'لوگوی شرکت یا URL سفارشی — همان گزینه‌های تنظیمات چاپ سفارشی.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_LOGO_POSITION,
    translations: [{ en: 'Logo position' }, { fa: 'موقعیت لوگو' }],
  },
  {
    key: L.BARCODE_BATCH_LOGO_POS_TOP_RIGHT,
    translations: [{ en: 'Top right' }, { fa: 'بالا راست' }],
  },
  {
    key: L.BARCODE_BATCH_LOGO_POS_TOP_LEFT,
    translations: [{ en: 'Top left' }, { fa: 'بالا چپ' }],
  },
  {
    key: L.BARCODE_BATCH_LOGO_POS_BOTTOM_RIGHT,
    translations: [{ en: 'Bottom right' }, { fa: 'پایین راست' }],
  },
  {
    key: L.BARCODE_BATCH_LOGO_POS_BOTTOM_LEFT,
    translations: [{ en: 'Bottom left' }, { fa: 'پایین چپ' }],
  },
  {
    key: L.BARCODE_BATCH_LOGO_SIZE,
    translations: [{ en: 'Logo size' }, { fa: 'اندازه لوگو' }],
  },
  {
    key: L.BARCODE_BATCH_BARCODE_SIZE,
    translations: [{ en: 'Barcode size' }, { fa: 'اندازه بارکد' }],
  },
  {
    key: L.BARCODE_BATCH_FONT_SIZE,
    translations: [{ en: 'Font size' }, { fa: 'اندازه فونت' }],
  },
  {
    key: L.BARCODE_BATCH_LINE_HEIGHT,
    translations: [{ en: 'Line height' }, { fa: 'ارتفاع خط' }],
  },
  {
    key: L.BARCODE_BATCH_BORDER_ROUNDNESS,
    translations: [{ en: 'Border roundness' }, { fa: 'گردی حاشیه' }],
  },
  {
    key: L.BARCODE_BATCH_CONTENT_REPEATS,
    translations: [{ en: 'Repeats on label' }, { fa: 'تکرار روی برچسب' }],
  },
  {
    key: L.BARCODE_BATCH_CONTENT_REPEATS_HINT,
    translations: [
      {
        en: 'Stack identical copies in one sticker, separated by a perforated tear line.',
      },
      {
        fa: 'چند نسخه یکسان در یک استیکر با خط نقطهچین پاره شونده روی هم قرار می‌گیرند.',
      },
    ],
  },
  { key: L.BARCODE_BATCH_PREVIEW_TITLE, translations: [{ en: 'Live preview' }, { fa: 'پیش‌نمایش زنده' }] },
  {
    key: L.BARCODE_BATCH_PREVIEW_DESC,
    translations: [{ en: 'First queued record at current layout settings.' }, { fa: 'اولین رکورد صف با تنظیمات فعلی چیدمان.' }],
  },
  {
    key: L.BARCODE_BATCH_PREVIEW_MAXIMIZE,
    translations: [{ en: 'Maximize preview' }, { fa: 'بزرگ‌نمایی پیش‌نمایش' }],
  },
  {
    key: L.BARCODE_BATCH_PREVIEW_MAXIMIZE_TITLE,
    translations: [{ en: 'Label preview' }, { fa: 'پیش‌نمایش برچسب' }],
  },
  { key: L.BARCODE_BATCH_PREVIEW_UNAVAILABLE, translations: [{ en: 'Preview unavailable' }, { fa: 'پیش‌نمایش در دسترس نیست' }] },
  {
    key: L.BARCODE_BATCH_PREVIEW_UNAVAILABLE_DESC,
    translations: [
      { en: 'Add records and choose a symbology to see how labels will render.' },
      { fa: 'رکورد اضافه کنید و سمبولوژی انتخاب کنید تا نحوه رندر برچسب‌ها را ببینید.' },
    ],
  },
  { key: L.BARCODE_BATCH_GENERATE_ZIP, translations: [{ en: 'Generate barcodes (ZIP)' }, { fa: 'تولید بارکد (ZIP)' }] },
  { key: L.BARCODE_BATCH_EXPORT_EXCEL, translations: [{ en: 'Export Excel' }, { fa: 'خروجی اکسل' }] },
  {
    key: L.BARCODE_BATCH_DOWNLOAD_PACK_A4,
    translations: [{ en: 'Download A4 + Excel (ZIP)' }, { fa: 'دانلود A4 و اکسل (ZIP)' }],
  },
  {
    key: L.BARCODE_BATCH_DOWNLOAD_PACK_LABEL,
    translations: [{ en: 'Download labels + Excel (ZIP)' }, { fa: 'دانلود برچسب و اکسل (ZIP)' }],
  },
  {
    key: L.BARCODE_BATCH_DOWNLOADING_PACK,
    translations: [{ en: 'Building ZIP…' }, { fa: 'در حال ساخت ZIP…' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_PACK_DOWNLOADED,
    translations: [
      { en: 'Downloaded the print sheet and Excel in one ZIP.' },
      { fa: 'برگه چاپ و اکسل در یک ZIP دانلود شد.' },
    ],
  },
  { key: L.BARCODE_BATCH_EXPORTING_EXCEL, translations: [{ en: 'Exporting Excel…' }, { fa: 'در حال خروجی اکسل…' }] },
  {
    key: L.BARCODE_BATCH_TOAST_EXCEL_EXPORTED,
    translations: [{ en: 'Exported {{count}} row(s) to Excel.' }, { fa: '{{count}} ردیف به اکسل خروجی شد.' }],
  },
  {
    key: L.BARCODE_BATCH_EXCEL_ROW_NO,
    translations: [{ en: 'No.' }, { fa: 'ردیف' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_EXCEL_NO_COLUMNS,
    translations: [
      { en: 'Set HMI field labels before exporting Excel.' },
      { fa: 'قبل از خروجی اکسل، برچسب فیلدهای HMI را تنظیم کنید.' },
    ],
  },
  { key: L.BARCODE_BATCH_TOAST_EXCEL_FAILED, translations: [{ en: 'Excel export failed.' }, { fa: 'خروجی اکسل ناموفق بود.' }] },
  { key: L.BARCODE_BATCH_BUILDING_ZIP, translations: [{ en: 'Building ZIP…' }, { fa: 'در حال ساخت ZIP…' }] },
  { key: L.BARCODE_BATCH_PRINT_PREVIEW, translations: [{ en: 'Print preview' }, { fa: 'پیش‌نمایش چاپ' }] },
  {
    key: L.BARCODE_BATCH_EXPORT_HINT,
    translations: [
      {
        en: 'Schema: queue records and pick symbology. Lookup: set ID/payload and symbology — ZIP uses your payload limit.',
      },
      {
        fa: 'فرم: رکوردها را صف کنید و سمبولوژی بزنید. Lookup: شناسه/بدنه و سمبولوژی — ZIP از limit بدنه استفاده می‌کند.',
      },
    ],
  },
  {
    key: L.BARCODE_BATCH_PRINT_PREVIEW_ALL,
    translations: [{ en: 'Print preview — all records' }, { fa: 'پیش‌نمایش چاپ — همه رکوردها' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_ITEM_COUNT,
    translations: [{ en: '{{count}} items' }, { fa: '{{count}} مورد' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_PAGE_LABEL,
    translations: [{ en: 'Page {{page}}' }, { fa: 'صفحه {{page}}' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_PAGE_OF,
    translations: [{ en: 'Page {{page}} of {{total}}' }, { fa: 'صفحه {{page}} از {{total}}' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_PREV_PAGE,
    translations: [{ en: 'Previous page' }, { fa: 'صفحه قبل' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_NEXT_PAGE,
    translations: [{ en: 'Next page' }, { fa: 'صفحه بعد' }],
  },
  { key: L.BARCODE_BATCH_PRINT_LABELS, translations: [{ en: 'Print labels — {{title}}' }, { fa: 'چاپ برچسب — {{title}}' }] },
  {
    key: L.BARCODE_BATCH_PRINT_PAPER_TYPE,
    translations: [{ en: 'Paper type' }, { fa: 'نوع کاغذ' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_PAPER_LABEL,
    translations: [{ en: 'Label (custom size)' }, { fa: 'برچسب (اندازه سفارشی)' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_PAPER_A4,
    translations: [{ en: 'A4' }, { fa: 'A4' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_ORIENTATION,
    translations: [{ en: 'Orientation' }, { fa: 'جهت صفحه' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_ORIENTATION_PORTRAIT,
    translations: [{ en: 'Portrait' }, { fa: 'عمودی' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_ORIENTATION_LANDSCAPE,
    translations: [{ en: 'Landscape' }, { fa: 'افقی' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_FILL_WIDTH_TITLE,
    translations: [{ en: 'Pack across page width' }, { fa: 'چیدمان در عرض صفحه' }],
  },
  {
    key: L.BARCODE_BATCH_PRINT_FILL_WIDTH_DESC,
    translations: [
      {
        en: 'Place as many labels as fit across the page. Each label keeps its set size and is never split across pages.',
      },
      {
        fa: 'هر تعداد برچسب که در عرض صفحه جا شود کنار هم می‌آید. اندازه هر برچسب همان اندازه تنظیم‌شده می‌ماند و بین دو صفحه نصف نمی‌شود.',
      },
    ],
  },
  {
    key: L.BARCODE_BATCH_PRINT_SAVE_PDF_HINT,
    translations: [
      {
        en: 'Downloads an SVG of these labels. A4 packs multiple labels per page; Label uses one page per sticker.',
      },
      {
        fa: 'یک فایل SVG از همین برچسب‌ها دانلود می‌شود. A4 چند برچسب در هر صفحه می‌چیند؛ برچسب هر استیکر را یک صفحه می‌کند.',
      },
    ],
  },
  {
    key: L.BARCODE_BATCH_PRINT_ACTION,
    translations: [{ en: 'Download SVG' }, { fa: 'دانلود SVG' }],
  },
  { key: L.BARCODE_BATCH_PREPARING, translations: [{ en: 'Creating SVG…' }, { fa: 'در حال ساخت SVG…' }] },
  { key: L.BARCODE_BATCH_RECORD_ID, translations: [{ en: 'Record ID' }, { fa: 'شناسه رکورد' }] },
  { key: L.BARCODE_BATCH_RECORD, translations: [{ en: 'Record' }, { fa: 'رکورد' }] },
  { key: L.BARCODE_BATCH_RECORD_FALLBACK, translations: [{ en: 'Record' }, { fa: 'رکورد' }] },
  { key: L.BARCODE_BATCH_TOAST_NOTHING_PRINT, translations: [{ en: 'Nothing to print yet.' }, { fa: 'چیزی برای چاپ وجود ندارد.' }] },
  { key: L.BARCODE_BATCH_TOAST_PRINT_FAILED, translations: [{ en: 'Print failed.' }, { fa: 'چاپ ناموفق بود.' }] },
  {
    key: L.BARCODE_BATCH_TOAST_PICK_RECORDS,
    translations: [
      { en: 'Pick one or more records in the selector, then add them to the list.' },
      { fa: 'یک یا چند رکورد در انتخابگر برگزینید و به لیست اضافه کنید.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_TOAST_ALREADY_IN_LIST,
    translations: [{ en: 'Those records are already in the list.' }, { fa: 'این رکوردها از قبل در لیست هستند.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_ADDED,
    translations: [{ en: 'Added {{count}} record(s) to the list.' }, { fa: '{{count}} رکورد به لیست اضافه شد.' }],
  },
  {
    key: L.BARCODE_BATCH_TOAST_ADD_RECORDS,
    translations: [
      { en: 'Add at least one record, choose a symbology, then try again.' },
      { fa: 'حداقل یک رکورد اضافه کنید، سمبولوژی انتخاب کنید و دوباره تلاش کنید.' },
    ],
  },
  {
    key: L.BARCODE_BATCH_TOAST_ZIP_PARTIAL,
    translations: [
      { en: 'ZIP created; {{count}} render(s) skipped (encoder or timing).' },
      { fa: 'ZIP ساخته شد؛ {{count}} رندر رد شد (رمزگذار یا زمان‌بندی).' },
    ],
  },
  { key: L.BARCODE_BATCH_TOAST_ZIP_SUCCESS, translations: [{ en: 'ZIP downloaded.' }, { fa: 'ZIP دانلود شد.' }] },
  { key: L.BARCODE_BATCH_TOAST_ZIP_FAILED, translations: [{ en: 'ZIP export failed.' }, { fa: 'خروجی ZIP ناموفق بود.' }] },
];

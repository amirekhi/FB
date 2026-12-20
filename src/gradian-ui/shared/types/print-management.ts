/**
 * Print Management Types
 * Types for the general-purpose print management system
 */

import type { PrintFooterLogoConfig } from '@/gradian-ui/printout/shared/utils/print-footer-logo.util';

export type {
  PrintFooterLogoAlign,
  PrintFooterLogoConfig,
} from '@/gradian-ui/printout/shared/utils/print-footer-logo.util';

/**
 * Configuration for print header that appears on all pages
 */
export type PrintHeaderLayout = 'simple' | 'sop';

export interface PrintHeaderConfig {
  /**
   * Whether to include header on all pages
   */
  includeHeader: boolean;
  /**
   * Header layout: simple row or SOP table (logo, No., Effective Date, Page, Title)
   */
  headerLayout?: PrintHeaderLayout;
  /**
   * Document number to display in header
   */
  documentNumber?: string;
  /**
   * Reference document number (e.g. parent SOP / linked doc) for SOP header
   */
  referenceDocumentNumber?: string;
  /**
   * Document title to display in header
   */
  documentTitle?: string;
  /**
   * Pre-formatted effective date (e.g. 20.08.2023) for SOP layout
   */
  effectiveDate?: string;
  /**
   * URL of logo image to display in header
   */
  logoUrl?: string;
  /**
   * Horizontal rule below header content on each page (PDF export)
   */
  showHeaderSeparator?: boolean;
  /**
   * Horizontal rule above footer content on each page (PDF export)
   */
  showFooterSeparator?: boolean;
  /**
   * Show a red Confidential badge in the document header (PDF / Word export).
   */
  showConfidentialBadge?: boolean;
  /**
   * Localized Confidential badge label (resolved on the client before export).
   */
  confidentialLabel?: string;
  /**
   * Localized SOP header field labels (resolved on the client before export).
   * When omitted, English defaults are used.
   */
  sopLabels?: {
    no?: string;
    /** Label for reference document number, e.g. "Ref. No:" / "شماره مرجع:". */
    referenceNo?: string;
    effectiveDate?: string;
    title?: string;
    page?: string;
    /** Connector between page numbers, e.g. "of" / "از". */
    pageOf?: string;
  };
  /**
   * Logo appended at the end of document content (last page).
   */
  footerLogo?: PrintFooterLogoConfig;
  /**
   * Page orientation for PDF / Word export (and PDF-backed print).
   * @default 'portrait'
   */
  pageOrientation?: 'portrait' | 'landscape';
}

/** Page layout overrides for print (orientation, margins, scale). */
export interface PrintPageSettings {
  pageSize?: 'A4' | 'Letter';
  orientation?: 'portrait' | 'landscape';
  /** Uniform margin in mm for all sides. */
  margin?: number;
  margins?: {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
  };
  /** Content scale as a percentage (e.g. 90 = 90%). */
  scale?: number;
}

/**
 * Options for print functionality
 */
export interface PrintOptions {
  /**
   * Document title for print (meta title)
   */
  title?: string;
  /**
   * Header configuration
   */
  header?: PrintHeaderConfig;
  /**
   * CSS selectors to exclude from print
   */
  excludeSelectors?: string[];
  /**
   * Whether to include computed styles (default: true)
   */
  includeStyles?: boolean;
  /**
   * Custom print media query CSS (scoped rules only — do not include `@page` here)
   */
  printMediaQuery?: string;
  /**
   * Optional page layout overrides (orientation, margins, scale).
   * When omitted, browser print dialog defaults are used.
   */
  pageSettings?: PrintPageSettings;
  /**
   * When true, skips aggressive table/color overrides so cloned layout matches on-screen preview
   * (e.g. schema print pages with styled tables and badges).
   */
  preserveLayoutStyles?: boolean;
  /**
   * Callback before opening print dialog
   */
  onBeforePrint?: () => void;
  /**
   * Callback after print dialog closes
   */
  onAfterPrint?: () => void;
}


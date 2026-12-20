import {
  isSafePrintLogoUrl,
  normalizePrintLogoUrl,
} from '@/gradian-ui/printout/shared/hooks/use-company-print-logo';
import { resolvePrintAppLogoUrl } from '@/gradian-ui/printout/shared/utils/print-logo.utils';
import {
  formatPrintEffectiveDate,
} from '@/gradian-ui/printout/shared/utils/format-print-effective-date';
import type { SchemaPrintSettings } from '@/gradian-ui/printout/shared/types/schema-print-settings';
import type { PrintHeaderConfig } from '@/gradian-ui/shared/types/print-management';
import { clampPrintFooterLogoWidth } from '@/gradian-ui/printout/shared/utils/print-footer-logo.util';

export interface BuildMarkdownExportPrintConfigInput {
  printSettings: SchemaPrintSettings;
  basePrintConfig?: PrintHeaderConfig;
  defaultTitle: string;
  companyLogoUrl?: string | null;
  /** Localized Confidential badge label (from client translation). */
  confidentialLabel?: string;
  /** Localized SOP header labels (from client translation). */
  sopLabels?: PrintHeaderConfig['sopLabels'];
}

function applyConfidentialFields(
  config: PrintHeaderConfig | undefined,
  printSettings: SchemaPrintSettings,
  confidentialLabel?: string,
): PrintHeaderConfig | undefined {
  if (!printSettings.showConfidentialBadge) {
    return config;
  }

  const label = confidentialLabel?.trim() || 'Confidential';

  if (!config) {
    return {
      includeHeader: true,
      showConfidentialBadge: true,
      confidentialLabel: label,
    };
  }

  return {
    ...config,
    showConfidentialBadge: true,
    confidentialLabel: label,
  };
}

function applyFooterLogoFields(
  config: PrintHeaderConfig | undefined,
  printSettings: SchemaPrintSettings,
): PrintHeaderConfig | undefined {
  if (!printSettings.useFooterLogo) {
    return config;
  }

  const url = printSettings.footerLogoUrl.trim();
  if (!url || !isSafePrintLogoUrl(url)) {
    return config;
  }

  const footerLogo = {
    url,
    align: printSettings.footerLogoAlign,
    widthPx: clampPrintFooterLogoWidth(printSettings.footerLogoWidthPx),
  };

  if (!config) {
    return { includeHeader: false, footerLogo };
  }

  return {
    ...config,
    footerLogo,
  };
}

function applySopLabels(
  config: PrintHeaderConfig | undefined,
  sopLabels?: PrintHeaderConfig['sopLabels'],
): PrintHeaderConfig | undefined {
  if (!sopLabels) return config;
  const cleaned: NonNullable<PrintHeaderConfig['sopLabels']> = {};
  if (sopLabels.no?.trim()) cleaned.no = sopLabels.no.trim();
  if (sopLabels.referenceNo?.trim()) cleaned.referenceNo = sopLabels.referenceNo.trim();
  if (sopLabels.effectiveDate?.trim()) cleaned.effectiveDate = sopLabels.effectiveDate.trim();
  if (sopLabels.title?.trim()) cleaned.title = sopLabels.title.trim();
  if (sopLabels.page?.trim()) cleaned.page = sopLabels.page.trim();
  if (sopLabels.pageOf?.trim()) cleaned.pageOf = sopLabels.pageOf.trim();
  if (Object.keys(cleaned).length === 0) return config;
  if (!config) {
    return { includeHeader: true, sopLabels: cleaned };
  }
  return { ...config, sopLabels: { ...config.sopLabels, ...cleaned } };
}

function finalizePrintConfig(
  config: PrintHeaderConfig | undefined,
  printSettings: SchemaPrintSettings,
  confidentialLabel?: string,
  sopLabels?: PrintHeaderConfig['sopLabels'],
): PrintHeaderConfig | undefined {
  const withExtras = applySopLabels(
    applyFooterLogoFields(
      applyConfidentialFields(config, printSettings, confidentialLabel),
      printSettings,
    ),
    sopLabels,
  );
  const pageOrientation = printSettings.pageOrientation ?? 'portrait';
  if (!withExtras) {
    return { includeHeader: false, pageOrientation };
  }
  return {
    ...withExtras,
    pageOrientation,
  };
}

/**
 * Merges markdown print settings with optional export header config for server PDF generation.
 */
export function buildMarkdownExportPrintConfig({
  printSettings,
  basePrintConfig,
  defaultTitle,
  companyLogoUrl,
  confidentialLabel,
  sopLabels,
}: BuildMarkdownExportPrintConfigInput): PrintHeaderConfig | undefined {
  if (printSettings.useCustomDocumentHeader) {
    const documentTitle = resolveDocumentTitle(printSettings, basePrintConfig, defaultTitle);
    const logoUrl = resolveLogoUrlForPrintSettings(printSettings, companyLogoUrl);
    const documentNumber =
      printSettings.documentNumber.trim() || basePrintConfig?.documentNumber?.trim();
    const referenceDocumentNumber =
      printSettings.referenceDocumentNumber.trim() ||
      basePrintConfig?.referenceDocumentNumber?.trim();
    const effectiveDate =
      formatPrintEffectiveDate(
        printSettings.effectiveDate,
        printSettings.documentDateFormat,
      ) || basePrintConfig?.effectiveDate;

    return finalizePrintConfig(
      {
        includeHeader: true,
        headerLayout: 'sop',
        documentNumber: documentNumber || undefined,
        referenceDocumentNumber: referenceDocumentNumber || undefined,
        documentTitle,
        effectiveDate: effectiveDate || undefined,
        logoUrl: logoUrl ?? basePrintConfig?.logoUrl,
        showHeaderSeparator: basePrintConfig?.showHeaderSeparator,
        showFooterSeparator: basePrintConfig?.showFooterSeparator,
      },
      printSettings,
      confidentialLabel,
      sopLabels,
    );
  }

  if (basePrintConfig?.includeHeader && basePrintConfig.headerLayout === 'sop') {
    const customTitle =
      printSettings.useCustomHeaderTitle && printSettings.customHeaderTitle.trim()
        ? printSettings.customHeaderTitle.trim()
        : '';
    return finalizePrintConfig(
      {
        ...basePrintConfig,
        documentTitle: customTitle || basePrintConfig.documentTitle?.trim() || defaultTitle,
        logoUrl: resolveLogoUrlForPrintSettings(printSettings, companyLogoUrl) ?? basePrintConfig.logoUrl,
      },
      printSettings,
      confidentialLabel,
      sopLabels,
    );
  }

  const documentTitle = resolveDocumentTitle(printSettings, basePrintConfig, defaultTitle);
  const logoUrl = resolveLogoUrlForPrintSettings(printSettings, companyLogoUrl);
  const documentNumber = basePrintConfig?.documentNumber?.trim();
  const referenceDocumentNumber = basePrintConfig?.referenceDocumentNumber?.trim();

  const includeHeader =
    Boolean(basePrintConfig?.includeHeader) ||
    Boolean(logoUrl) ||
    Boolean(documentTitle) ||
    Boolean(documentNumber) ||
    Boolean(referenceDocumentNumber) ||
    printSettings.showConfidentialBadge;

  if (!includeHeader) {
    return finalizePrintConfig(basePrintConfig, printSettings, confidentialLabel, sopLabels);
  }

  return finalizePrintConfig(
    {
      includeHeader: true,
      headerLayout: basePrintConfig?.headerLayout ?? 'simple',
      documentTitle,
      documentNumber: documentNumber || undefined,
      referenceDocumentNumber: referenceDocumentNumber || undefined,
      effectiveDate: basePrintConfig?.effectiveDate,
      logoUrl,
      showHeaderSeparator: basePrintConfig?.showHeaderSeparator,
      showFooterSeparator: basePrintConfig?.showFooterSeparator,
    },
    printSettings,
    confidentialLabel,
    sopLabels,
  );
}

function resolveDocumentTitle(
  printSettings: SchemaPrintSettings,
  basePrintConfig: PrintHeaderConfig | undefined,
  defaultTitle: string,
): string {
  if (printSettings.useCustomDocumentHeader && printSettings.customHeaderTitle.trim()) {
    return printSettings.customHeaderTitle.trim();
  }
  if (printSettings.useCustomHeaderTitle && printSettings.customHeaderTitle.trim()) {
    return printSettings.customHeaderTitle.trim();
  }
  return basePrintConfig?.documentTitle?.trim() || defaultTitle;
}

function resolveLogoUrlForPrintSettings(
  printSettings: SchemaPrintSettings,
  companyLogoUrl?: string | null,
): string | undefined {
  if (printSettings.logoMode === 'none') {
    return undefined;
  }

  if (printSettings.useCustomCompanyLogo) {
    const custom = normalizePrintLogoUrl(printSettings.customCompanyLogoUrl);
    if (custom && isSafePrintLogoUrl(custom)) {
      return custom;
    }
  }

  if (printSettings.logoMode === 'company' && companyLogoUrl) {
    return companyLogoUrl;
  }

  if (printSettings.logoMode === 'app') {
    return resolvePrintAppLogoUrl();
  }

  return undefined;
}

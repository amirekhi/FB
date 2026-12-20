/** Default SheetJS xlsx font is Calibri 12pt; table exports use a denser size. */
export const EXCEL_EXPORT_FONT_SIZE_PT = 8;
export const EXCEL_EXPORT_HEADER_ROW_HEIGHT_PT = 15;
export const EXCEL_EXPORT_BODY_ROW_HEIGHT_PT = 13;

const FONT_SIZE_RE = /<sz val="\d+(?:\.\d+)?"\/>/g;

function toUint8Array(bytes: ArrayBuffer | Uint8Array | number[]): Uint8Array {
  if (bytes instanceof Uint8Array) return bytes;
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
  return Uint8Array.from(bytes);
}

/**
 * SheetJS Community cannot write cell styles. Patch `xl/styles.xml` so the
 * workbook default font size matches dense table exports.
 */
export async function applyExcelWorkbookFontSize(
  xlsxBytes: ArrayBuffer | Uint8Array | number[],
  fontSizePt: number = EXCEL_EXPORT_FONT_SIZE_PT,
): Promise<Uint8Array> {
  const size = Number.isFinite(fontSizePt) && fontSizePt > 0 ? fontSizePt : EXCEL_EXPORT_FONT_SIZE_PT;
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(xlsxBytes);
  const stylesFile = zip.file('xl/styles.xml');
  if (!stylesFile) return toUint8Array(xlsxBytes);

  const xml = await stylesFile.async('string');
  const nextXml = xml.replace(FONT_SIZE_RE, `<sz val="${size}"/>`);
  zip.file('xl/styles.xml', nextXml);
  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

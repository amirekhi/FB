declare module '@opendocsg/pdf2md' {
  type Pdf2MdCallbacks = {
    metadataParsed?: (metadata: unknown) => void;
    pageParsed?: (page: unknown) => void;
    fontParsed?: (font: unknown) => void;
    documentParsed?: (document: unknown) => void;
  };

  function pdf2md(
    pdfBuffer: Buffer | ArrayBuffer | Uint8Array,
    callbacks?: Pdf2MdCallbacks,
  ): Promise<string>;

  export = pdf2md;
}

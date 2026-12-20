/**
 * Resolve a displayable image URL from file / signature-pad / image field values.
 * Accepts data URLs, http(s), blob, and root-relative paths.
 */
export function resolveFieldImageSrc(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('/')
    ) {
      return trimmed;
    }
    return '';
  }
  if (typeof value !== 'object') return '';
  if (Array.isArray(value) && value.length > 0) {
    return resolveFieldImageSrc(value[0]);
  }
  const obj = value as Record<string, unknown>;
  const candidates = [
    obj.signatureDataUrl,
    obj.dataUrl,
    obj.dataURL,
    obj.url,
    obj.src,
    obj.previewUrl,
    obj.path,
    obj.content,
    obj.b64_json != null ? `data:image/png;base64,${String(obj.b64_json)}` : undefined,
    Array.isArray(obj.files)
      ? (obj.files[0] as Record<string, unknown> | undefined)?.url ??
        (obj.files[0] as Record<string, unknown> | undefined)?.src
      : undefined,
  ];
  for (const candidate of candidates) {
    const resolved = resolveFieldImageSrc(candidate);
    if (resolved) return resolved;
  }
  return '';
}

export function isImageLikeFieldComponent(component: unknown): boolean {
  const key = String(component ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  return (
    key === 'file' ||
    key === 'file-input' ||
    key === 'image' ||
    key === 'image-input' ||
    key === 'signature-pad' ||
    key === 'signaturepad' ||
    key === 'image-viewer' ||
    key === 'imageviewer'
  );
}

export function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(file.name);
}

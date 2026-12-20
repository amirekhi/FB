/** Extract optional id from fence meta: ```webpage id=01ABC */
export function extractWebpageFenceMeta(
  metaOrNode: string | undefined | unknown,
): { webpageId?: string } {
  let meta: string | undefined;
  if (typeof metaOrNode === 'string') {
    meta = metaOrNode;
  } else if (metaOrNode && typeof metaOrNode === 'object') {
    const raw = (metaOrNode as { data?: { meta?: unknown } }).data?.meta;
    if (typeof raw === 'string') meta = raw;
  }
  if (!meta) return {};
  const match = meta.match(/(?:^|\s)id=([A-Za-z0-9_-]+)/);
  return match ? { webpageId: match[1] } : {};
}

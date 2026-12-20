/**
 * Extract {{formData.path}} placeholders from a template string.
 */
export function extractFormDataTemplatePaths(template: string): string[] {
  if (!template || typeof template !== 'string') return [];
  const paths: string[] = [];
  const regex = /\{\{formData\.([^}]+)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    const path = match[1]?.trim();
    if (path) paths.push(path);
  }
  return paths;
}

function getValueAtPath(obj: Record<string, unknown> | null | undefined, path: string): unknown {
  if (!obj || !path) return undefined;
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== 'object') return undefined;
    return (acc as Record<string, unknown>)[key];
  }, obj);
}

/**
 * Stable dependency key for templates that reference formData paths.
 */
export function buildFormDataTemplateDependencyKey(
  formData: Record<string, unknown> | null | undefined,
  template: string,
): string {
  const paths = extractFormDataTemplatePaths(template);
  if (paths.length === 0) {
    const id = formData?.id;
    return id != null ? `id:${String(id)}` : '';
  }
  const unique = [...new Set(paths)].sort();
  return JSON.stringify(unique.map((p) => [p, getValueAtPath(formData, p)]));
}

/**
 * Client storage budget — keep IndexedDB / localStorage from growing until
 * Chrome kills the tab (OOM) or QuotaExceededError. Clearing site data
 * "fixes" that class of crash because it drops the bloated blobs.
 */

/** Max JSON size we will encrypt into IndexedDB (pre-base64). */
export const CLIENT_IDB_MAX_JSON_BYTES = 1_500_000;

/** Skip decrypt when IndexedDB ciphertext (base64) is already this large. */
export const CLIENT_IDB_SKIP_DECRYPT_CHARS = 2_500_000;

/** Max serialized encrypted persist blob we write to localStorage per key. */
export const CLIENT_PERSIST_WRITE_MAX_CHARS = 400_000;

/** Drop persist keys without decrypting when the stored JSON is this large. */
export const CLIENT_PERSIST_SKIP_DECRYPT_CHARS = 1_000_000;

const DATA_URL_RE = /^data:/i;

export function isInlineDataUrl(value: string): boolean {
  return DATA_URL_RE.test(value.trim());
}

/** Keep http(s)/site paths; drop data-URL logos that explode persist size. */
export function slimMediaUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || isInlineDataUrl(trimmed)) return undefined;
  return trimmed;
}

/**
 * Keep string or compact multilingual labels (array/record). Dropping localized
 * labels caused org company pickers to fall back to the literal "Company".
 */
export function slimLocalizedText(
  value: unknown,
): string | Array<Record<string, string>> | Record<string, string> | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(value)) {
    const entries: Array<Record<string, string>> = [];
    for (const item of value) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const row: Record<string, string> = {};
      for (const [lang, text] of Object.entries(item as Record<string, unknown>)) {
        if (typeof text === 'string' && text.trim()) row[lang] = text.trim();
      }
      if (Object.keys(row).length > 0) entries.push(row);
    }
    return entries.length > 0 ? entries : undefined;
  }
  if (value && typeof value === 'object') {
    const row: Record<string, string> = {};
    for (const [lang, text] of Object.entries(value as Record<string, unknown>)) {
      if (typeof text === 'string' && text.trim()) row[lang] = text.trim();
    }
    return Object.keys(row).length > 0 ? row : undefined;
  }
  return undefined;
}

export type SlimRelatedCompany = {
  id: string;
  label?: string | Array<Record<string, string>> | Record<string, string>;
  logo?: string;
};

function slimRelatedCompany(entry: unknown): SlimRelatedCompany | null {
  if (!entry || typeof entry !== 'object') return null;
  const rec = entry as Record<string, unknown>;
  if (rec.id == null || rec.id === '') return null;
  const label = slimLocalizedText(rec.label) ?? slimLocalizedText(rec.name);
  const logo = slimMediaUrl(rec.logo) ?? slimMediaUrl(rec.logoUrl);
  return {
    id: String(rec.id),
    ...(label ? { label } : {}),
    ...(logo ? { logo } : {}),
  };
}

function slimRelatedList(value: unknown): SlimRelatedCompany[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const next = value.map(slimRelatedCompany).filter((row): row is SlimRelatedCompany => row != null);
  return next.length > 0 ? next : undefined;
}

export type SlimAvailableLanguage = {
  id: string;
  label?: string;
};

/** Keep compact language picker refs (`[{ id, label }]`) on persisted tenants. */
function slimAvailableLanguages(value: unknown): SlimAvailableLanguage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const next: SlimAvailableLanguage[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    let id = '';
    let label: string | undefined;
    if (typeof item === 'string') {
      id = item.trim().toLowerCase();
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      id = String(rec.id ?? '')
        .trim()
        .toLowerCase();
      if (typeof rec.label === 'string' && rec.label.trim()) {
        label = rec.label.trim();
      }
    }
    if (!id || seen.has(id)) continue;
    seen.add(id);
    next.push(label ? { id, label } : { id });
  }
  return next.length > 0 ? next : undefined;
}

export function slimPersistedCompany<T extends Record<string, unknown> | null | undefined>(
  company: T,
): T {
  if (!company || typeof company !== 'object') return company;
  const rec = company as Record<string, unknown>;
  const logo = slimMediaUrl(rec.logo) ?? slimMediaUrl(rec.logoUrl);
  const slim: Record<string, unknown> = {
    id: rec.id,
    name: slimLocalizedText(rec.name) ?? rec.name,
  };
  if (typeof rec.abbreviation === 'string' && rec.abbreviation.trim()) {
    slim.abbreviation = rec.abbreviation;
  }
  if (logo) slim.logo = logo;
  return slim as T;
}

export function slimPersistedCompanyMap(
  map: Record<string, Record<string, unknown> | null> | undefined,
): Record<string, Record<string, unknown> | null> {
  if (!map || typeof map !== 'object') return {};
  const next: Record<string, Record<string, unknown> | null> = {};
  for (const [key, value] of Object.entries(map)) {
    next[key] = value ? slimPersistedCompany(value) : null;
  }
  return next;
}

export function slimPersistedTenant<T extends Record<string, unknown> | null | undefined>(
  tenant: T,
): T {
  if (!tenant || typeof tenant !== 'object') return tenant;
  const rec = tenant as Record<string, unknown>;
  const related =
    slimRelatedList(rec.relatedCompanies) ?? slimRelatedList(rec.related_companies);
  const availableLanguages = slimAvailableLanguages(rec.availableLanguages);
  const slim: Record<string, unknown> = {
    id: rec.id,
    name: slimLocalizedText(rec.name) ?? rec.name,
  };
  if (rec.domain !== undefined) slim.domain = rec.domain;
  if (related) slim.relatedCompanies = related;
  if (availableLanguages) slim.availableLanguages = availableLanguages;
  return slim as T;
}

export function slimPersistedUser<T extends Record<string, unknown> | null | undefined>(
  user: T,
): T {
  if (!user || typeof user !== 'object') return user;
  const rec = user as Record<string, unknown>;
  const avatar = slimMediaUrl(rec.avatar);
  const relatedCompanies = slimRelatedList(rec.relatedCompanies);
  const relatedUserRoles = Array.isArray(rec.relatedUserRoles)
    ? rec.relatedUserRoles
        .map((row) => {
          if (!row || typeof row !== 'object') return null;
          const r = row as Record<string, unknown>;
          if (r.id == null) return null;
          const roleLabel = slimLocalizedText(r.label);
          return {
            id: String(r.id),
            ...(roleLabel ? { label: roleLabel } : {}),
          };
        })
        .filter(
          (row): row is {
            id: string;
            label?: string | Array<Record<string, string>> | Record<string, string>;
          } => row != null,
        )
    : undefined;

  const slim: Record<string, unknown> = {
    id: rec.id,
    email: rec.email,
    name: rec.name,
    role: rec.role,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
  if (typeof rec.username === 'string') slim.username = rec.username;
  if (rec.lastname !== undefined) slim.lastname = rec.lastname;
  if (typeof rec.department === 'string') slim.department = rec.department;
  if (avatar) slim.avatar = avatar;
  if (Array.isArray(rec.status)) slim.status = rec.status;
  if (Array.isArray(rec.entityType)) slim.entityType = rec.entityType;
  if (relatedCompanies) slim.relatedCompanies = relatedCompanies;
  if (relatedUserRoles && relatedUserRoles.length > 0) slim.relatedUserRoles = relatedUserRoles;
  if (typeof rec.profile_id === 'string') slim.profile_id = rec.profile_id;
  if (typeof rec.isAdmin === 'boolean') slim.isAdmin = rec.isAdmin;
  if (rec.creatorCostCenter && typeof rec.creatorCostCenter === 'object' && !Array.isArray(rec.creatorCostCenter)) {
    const cc = rec.creatorCostCenter as Record<string, unknown>;
    if (cc.id != null && String(cc.id).trim()) {
      slim.creatorCostCenter = {
        id: String(cc.id).trim(),
        label: cc.label ?? String(cc.id).trim(),
      };
    }
  }
  return slim as T;
}

/**
 * Drop inline data-URLs from nested objects so company/tenant caches stay small.
 * Does not truncate ordinary text (RAG / schemas).
 */
export function stripInlineDataUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return (isInlineDataUrl(value) ? '' : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripInlineDataUrls(item)) as T;
  }
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      next[key] = stripInlineDataUrls(nested);
    }
    return next as T;
  }
  return value;
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name ?? '';
  const message = String((error as { message?: string }).message ?? '');
  return name === 'QuotaExceededError' || /quotaexceeded|the quota has been exceeded/i.test(message);
}

/**
 * Normalize arbitrary text by trimming, removing diacritics, collapsing whitespace,
 * and optionally lowercasing.
 */
export const cleanText = (input: string | null | undefined, options?: { lowercase?: boolean }): string => {
  if (!input) return '';
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
  return options?.lowercase ? normalized.toLowerCase() : normalized;
};

const splitIntoWords = (input: string | null | undefined): string[] => {
  const cleaned = cleanText(input ?? '', { lowercase: true });
  if (!cleaned) return [];
  return cleaned
    .replace(/[^a-z0-9\s-]/gi, ' ')
    .split(/[\s_-]+/)
    .filter(Boolean);
};

export const toKebabCase = (input: string | null | undefined): string =>
  splitIntoWords(input).join('-');

export const toSnakeCase = (input: string | null | undefined): string =>
  splitIntoWords(input).join('_');

export const toCamelCase = (input: string | null | undefined): string => {
  const words = splitIntoWords(input);
  if (words.length === 0) return '';
  return words
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join('');
};

export const toPascalCase = (input: string | null | undefined): string =>
  splitIntoWords(input)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

export type NameCaseStyle = 'kebab' | 'camel' | 'snake' | 'kebab-camel' | 'kebab-camel-snake';

/** Symbolic validation.pattern template for a given name case style. */
export function getNamePatternForCase(caseStyle: NameCaseStyle): string {
  switch (caseStyle) {
    case 'camel':
      return 'aA0';
    case 'snake':
      return 'a0_';
    case 'kebab-camel':
      return 'aA-0';
    case 'kebab-camel-snake':
      return 'aA-0_';
    case 'kebab':
    default:
      return 'a-';
  }
}

/** Convert a human-readable label into a sanitized field name using the given case style. */
export function labelToFieldName(
  label: string | null | undefined,
  caseStyle: NameCaseStyle = 'kebab',
  options?: { patternTemplate?: string },
): string {
  const patternTemplate = options?.patternTemplate ?? getNamePatternForCase(caseStyle);
  const charConfig = buildAllowedCharConfig(patternTemplate);

  let base: string;
  switch (caseStyle) {
    case 'camel':
      base = toCamelCase(label);
      break;
    case 'snake':
      base = toSnakeCase(label);
      break;
    case 'kebab-camel':
    case 'kebab-camel-snake':
      base = toKebabCase(label);
      break;
    case 'kebab':
    default:
      base = toKebabCase(label);
      break;
  }

  const isKebabLike =
    caseStyle === 'kebab' || caseStyle === 'kebab-camel' || caseStyle === 'kebab-camel-snake';

  return sanitizeByAllowedConfig(base, charConfig, {
    collapseWhitespaceToDash: isKebabLike,
    trimEdgeDashes: isKebabLike,
    normalizeCase: caseStyle === 'kebab' ? 'lower' : 'auto',
  });
}

export type AllowedCharConfig = {
  allowUpper: boolean;
  allowLower: boolean;
  allowDigits: boolean;
  allowUnderscore: boolean;
  allowDash: boolean;
  allowDot: boolean;
  allowAt: boolean;
  extraChars: string;
};

/**
 * Interpret a validation.pattern style value as a symbolic pattern template.
 * Supported symbols:
 * - A => uppercase A-Z (when only A: auto-uppercase input)
 * - a => lowercase a-z (when only a: auto-lowercase input)
 * - Aa or aA => both cases allowed (no auto-replace)
 * - 0 or 1 => digits 0-9
 * - _ => underscore
 * - - => hyphen/dash
 * - . => dot
 * - @ => at symbol
 *
 * If the pattern looks like a regex (e.g. "^A-.+$"), we derive a template
 * so the input allows the right characters (e.g. "^A-.+$" → "A-0" for uppercase, dash, digits).
 * Any other characters are treated as literal single allowed characters.
 * Non-string (e.g. RegExp) patterns return null.
 */
/** True when every character is a known symbolic pattern token (not a regex literal). */
const SYMBOLIC_PATTERN_CHARS = /^[Aa01_\-.@]+$/;

/** True when pattern is a symbolic template (e.g. "A-0"), not a regex literal. */
export function isSymbolicPatternTemplate(pattern: unknown): boolean {
  if (typeof pattern !== 'string') return false;
  const template = getPatternTemplate(pattern);
  return Boolean(template && SYMBOLIC_PATTERN_CHARS.test(template));
}

/**
 * Convert a validation.pattern string to a RegExp.
 * Symbolic templates (e.g. "A" → uppercase A–Z, "aA0" → mixed case + digits) use buildAllowedRegex.
 * Regex literals (e.g. "^[A-Z]{2,4}$") are passed to the RegExp constructor.
 */
export function patternToRegExp(pattern: string | undefined | null): RegExp | undefined {
  if (!pattern) return undefined;

  const template = getPatternTemplate(pattern);
  if (template && SYMBOLIC_PATTERN_CHARS.test(template)) {
    return buildAllowedRegex(buildAllowedCharConfig(template));
  }

  try {
    return new RegExp(pattern);
  } catch {
    return undefined;
  }
}

/** Recover a symbolic template from a char-class body produced by buildAllowedRegex. */
function symbolicTemplateFromCharClass(charClass: string): string | null {
  let template = '';
  if (charClass.includes('A-Z')) template += 'A';
  if (charClass.includes('a-z')) template += 'a';
  if (charClass.includes('0-9')) template += '0';
  const remainder = charClass
    .replace(/A-Z/g, '')
    .replace(/a-z/g, '')
    .replace(/0-9/g, '');
  if (remainder.includes('_')) template += '_';
  if (remainder.includes('-')) template += '-';
  if (remainder.includes('.')) template += '.';
  if (remainder.includes('@')) template += '@';
  return template || null;
}

export function getPatternTemplate(rawPattern: unknown): string | null {
  if (!rawPattern) return null;

  // Already-compiled regex from schema loaders: recover symbolic templates when possible.
  if (rawPattern instanceof RegExp) {
    const source = rawPattern.source;
    const classMatch = source.match(/^\^\[([^\]]+)\]\+?\$$/);
    if (classMatch) {
      return symbolicTemplateFromCharClass(classMatch[1]);
    }
    if (source.startsWith('^') && source.endsWith('$')) {
      const body = source.slice(1, -1);
      if (body === 'A-.+' || body === 'A-.*') return 'A-0';
    }
    return null;
  }

  const str = String(rawPattern).trim();
  if (!str) return null;
  // Regex-like pattern: derive a template so allowed-char config matches what the regex allows
  if (str.startsWith('^') && str.endsWith('$')) {
    const body = str.slice(1, -1);
    // "^A-.+$" or "^A-.*$" → allow uppercase, dash, digits → template "A-0"
    if (body === 'A-.+' || body === 'A-.*') return 'A-0';
    const classMatch = body.match(/^\[([^\]]+)\]\+?$/);
    if (classMatch) {
      const recovered = symbolicTemplateFromCharClass(classMatch[1]);
      if (recovered) return recovered;
    }
  }
  return str;
}

export function buildAllowedCharConfig(
  patternTemplate: string | null,
  defaultConfig?: AllowedCharConfig,
): AllowedCharConfig {
  if (!patternTemplate) {
    // Backward-compatible default when no template is provided.
    return (
      defaultConfig ?? {
        allowUpper: false,
        allowLower: true,
        allowDigits: true,
        allowUnderscore: true,
        allowDash: true,
        allowDot: true,
        allowAt: true,
        extraChars: '',
      }
    );
  }

  let allowUpper = false;
  let allowLower = false;
  let allowDigits = false;
  let allowUnderscore = false;
  let allowDash = false;
  let allowDot = false;
  let allowAt = false;
  const extraChars: string[] = [];

  for (const ch of patternTemplate) {
    switch (ch) {
      case 'A':
        allowUpper = true;
        break;
      case 'a':
        allowLower = true;
        break;
      case '0':
      case '1':
        allowDigits = true;
        break;
      case '_':
        allowUnderscore = true;
        break;
      case '-':
        allowDash = true;
        break;
      case '.':
        allowDot = true;
        break;
      case '@':
        allowAt = true;
        break;
      default:
        if (!extraChars.includes(ch)) {
          extraChars.push(ch);
        }
        break;
    }
  }

  return {
    allowUpper,
    allowLower,
    allowDigits,
    allowUnderscore,
    allowDash,
    allowDot,
    allowAt,
    extraChars: extraChars.join(''),
  };
}

export function buildAllowedRegex(config: AllowedCharConfig): RegExp {
  const parts: string[] = [];
  if (config.allowUpper) parts.push('A-Z');
  if (config.allowLower) parts.push('a-z');
  if (config.allowDigits) parts.push('0-9');
  if (config.allowUnderscore) parts.push('_');
  if (config.allowDash) parts.push('\\-');
  if (config.allowDot) parts.push('\\.');
  if (config.allowAt) parts.push('@');
  if (config.extraChars) {
    const escaped = config.extraChars.replace(/[-\\/^$*+?.()|[\]{}]/g, '\\$&');
    parts.push(escaped);
  }

  if (parts.length === 0) {
    // Fallback: disallow everything (sanitization will yield empty string).
    return /^$/;
  }

  return new RegExp(`^[${parts.join('')}]+$`);
}

export function buildHelperTextFromPattern(
  patternTemplate: string | null,
  fallbackMessage: string,
): string {
  if (!patternTemplate) {
    return fallbackMessage;
  }

  const descriptions: string[] = [];
  let hasUpper = false;
  let hasLower = false;
  let hasDigits = false;
  let hasUnderscore = false;
  let hasDash = false;
  let hasDot = false;
  let hasAt = false;
  const literals: string[] = [];

  for (const ch of patternTemplate) {
    switch (ch) {
      case 'A':
        if (!hasUpper) {
          descriptions.push('uppercase letters (A-Z)');
          hasUpper = true;
        }
        break;
      case 'a':
        if (!hasLower) {
          descriptions.push('lowercase letters (a-z)');
          hasLower = true;
        }
        break;
      case '0':
      case '1':
        if (!hasDigits) {
          descriptions.push('digits (0-9)');
          hasDigits = true;
        }
        break;
      case '_':
        if (!hasUnderscore) {
          descriptions.push('underscores (_)');
          hasUnderscore = true;
        }
        break;
      case '-':
        if (!hasDash) {
          descriptions.push('hyphens (-)');
          hasDash = true;
        }
        break;
      case '.':
        if (!hasDot) {
          descriptions.push('dots (.)');
          hasDot = true;
        }
        break;
      case '@':
        if (!hasAt) {
          descriptions.push('the @ symbol');
          hasAt = true;
        }
        break;
      default:
        if (!literals.includes(ch)) {
          literals.push(ch);
        }
        break;
    }
  }

  if (literals.length > 0) {
    descriptions.push(
      literals.length === 1
        ? `the "${literals[0]}" character`
        : `these characters: "${literals.join('')}"`
    );
  }

  if (descriptions.length === 0) {
    return fallbackMessage;
  }

  if (descriptions.length === 1) {
    return `${descriptions[0]} are allowed.`;
  }

  const last = descriptions.pop();
  return `${descriptions.join(', ')} and ${last} are allowed.`;
}

export function sanitizeByAllowedConfig(
  rawValue: string,
  config: AllowedCharConfig,
  options?: {
    collapseWhitespaceToDash?: boolean;
    trimEdgeDashes?: boolean;
    normalizeCase?: 'auto' | 'lower' | 'upper' | 'preserve';
  },
): string {
  const collapseWhitespaceToDash = options?.collapseWhitespaceToDash ?? true;
  const trimEdgeDashes = options?.trimEdgeDashes ?? true;
  const normalizeCase = options?.normalizeCase ?? 'auto';

  let value = String(rawValue ?? '');

  value = value.trim();
  if (collapseWhitespaceToDash) {
    value = value.replace(/\s+/g, '-');
  }

  // Case normalization strategy:
  // - 'lower' / 'upper' are explicit.
  // - 'auto': if only lower or only upper is allowed, normalize accordingly.
  // - 'preserve': do nothing.
  if (normalizeCase === 'lower') {
    value = value.toLowerCase();
  } else if (normalizeCase === 'upper') {
    value = value.toUpperCase();
  } else if (normalizeCase === 'auto') {
    if (config.allowLower && !config.allowUpper) {
      value = value.toLowerCase();
    } else if (config.allowUpper && !config.allowLower) {
      value = value.toUpperCase();
    }
  }

  const result: string[] = [];

  for (const ch of value) {
    if (config.allowLower && ch >= 'a' && ch <= 'z') {
      result.push(ch);
      continue;
    }
    if (config.allowUpper && ch >= 'A' && ch <= 'Z') {
      result.push(ch);
      continue;
    }
    if (config.allowDigits && ch >= '0' && ch <= '9') {
      result.push(ch);
      continue;
    }
    if (config.allowUnderscore && ch === '_') {
      result.push(ch);
      continue;
    }
    if (config.allowDash && ch === '-') {
      result.push(ch);
      continue;
    }
    if (config.allowDot && ch === '.') {
      result.push(ch);
      continue;
    }
    if (config.allowAt && ch === '@') {
      result.push(ch);
      continue;
    }
    if (config.extraChars && config.extraChars.includes(ch)) {
      result.push(ch);
    }
  }

  let sanitized = result.join('');

  if (trimEdgeDashes) {
    sanitized = sanitized
      .replace(/-+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '');
  }

  return sanitized;
}

function tryParseEmbeddedJsonString(str: string): unknown | null {
  if (typeof str !== 'string' || str.trim().length === 0) return null;
  const trimmed = str.trim();
  const first = trimmed[0];
  const last = trimmed[trimmed.length - 1];
  if ((first === '{' && last === '}') || (first === '[' && last === ']')) {
    try {
      return JSON.parse(str);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Recursively parse string values that contain JSON objects/arrays so nested
 * payloads (e.g. Redis decrypted strings) render as structured JSON.
 */
export function deepParseEmbeddedJsonStrings(data: unknown, maxDepth = 10): unknown {
  if (maxDepth <= 0) return data;

  if (typeof data === 'string') {
    const parsed = tryParseEmbeddedJsonString(data);
    return parsed !== null ? deepParseEmbeddedJsonStrings(parsed, maxDepth - 1) : data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => deepParseEmbeddedJsonStrings(item, maxDepth - 1));
  }

  if (data !== null && typeof data === 'object') {
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        deepParseEmbeddedJsonStrings(value, maxDepth - 1),
      ]),
    );
  }

  return data;
}

/**
 * Format JSON for markdown code blocks with proper indentation
 * Ensures consistent 2-space indentation and removes any formatting inconsistencies
 * Handles escaped JSON strings (strings containing \n, \", etc.)
 * 
 * @param data - Data to format (object, array, or JSON string)
 * @returns Properly formatted JSON string with 2-space indentation
 */
export function formatJsonForMarkdown(data: any): string {
  try {
    // If it's a string, check if it contains escaped JSON (like "{\n\"key\": \"value\"}")
    if (typeof data === 'string') {
      const trimmed = data.trim();
      
      // Check if it's an escaped JSON string (starts with " and contains \n or \" but not actual newlines)
      const isEscapedJsonString = trimmed.startsWith('"') && 
                                  trimmed.endsWith('"') && 
                                  (trimmed.includes('\\n') || trimmed.includes('\\"') || trimmed.includes('\\t')) && 
                                  !trimmed.includes('\n');
      
      if (isEscapedJsonString) {
        // This is a JSON-encoded string, parse it to get the actual JSON string
        try {
          const unescapedJsonString = JSON.parse(trimmed);
          // If the result is still a string, parse it again to get the object
          if (typeof unescapedJsonString === 'string') {
            try {
              const parsed = JSON.parse(unescapedJsonString);
              return JSON.stringify(parsed, null, 2);
            } catch {
              // If second parse fails, the string might not be JSON, return formatted first parse
              return JSON.stringify(unescapedJsonString, null, 2);
            }
          }
          // Otherwise, format the parsed object
          return JSON.stringify(unescapedJsonString, null, 2);
        } catch {
          // If parsing fails, it might not be valid JSON, return as-is
          return data;
        }
      } else {
        // Regular JSON string (not escaped), try to parse and format
        try {
          const parsed = JSON.parse(trimmed);
          return JSON.stringify(parsed, null, 2);
        } catch {
          // If parsing fails, it might be a template or invalid JSON, return as-is
          return data;
        }
      }
    }
    
    // If it's already an object/array, expand embedded JSON strings then format
    return JSON.stringify(deepParseEmbeddedJsonStrings(data), null, 2);
  } catch (error) {
    // If all parsing fails, return as string
    return String(data);
  }
}

export const ensureKebabCase = (input: string | null | undefined, fallbackPrefix = 'section'): string => {
  const result = toKebabCase(input);
  if (result) {
    return result;
  }
  return `${fallbackPrefix}-${Date.now()}`;
};

/**
 * Format data in TOON format
 * Example output:
 * users[3]{id,name,email}:
 *   1,Alice,alice@example.com
 *   2,Bob,bob@example.com
 *   3,Charlie,charlie@example.com
 * 
 * @param entityName - Name of the entity/collection (e.g., "users", "schemas")
 * @param data - Array of objects to format
 * @param fields - Array of field names to include in the format
 * @returns Formatted TOON string
 */
export const formatToToon = (
  entityName: string | null | undefined,
  data: any[],
  fields: string[]
): string => {
  if (!data || !Array.isArray(data) || data.length === 0) {
    return '';
  }

  if (!fields || fields.length === 0) {
    return '';
  }

  const cleanEntityName = cleanText(entityName || 'items');
  const count = data.length;
  const fieldsList = fields.join(',');
  
  // Build header: {entityName}[{count}]{field1,field2,...}:
  const header = `${cleanEntityName}[${count}]{${fieldsList}}:`;
  
  // Build rows: each row is comma-separated values
  const rows = data.map((item: any) => {
    const values = fields.map((field) => {
      const value = item?.[field];
      // Clean the value and handle null/undefined
      if (value === null || value === undefined) {
        return '';
      }
      // Convert to string, clean, and replace commas with dashes to avoid conflicts
      return cleanText(String(value)).replace(/,/g, '-');
    });
    return `  ${values.join(',')}`;
  });
  
  return `${header}\n\n${rows.join('\n')}`;
};

/**
 * Formats a key name to a human-readable label
 * Examples:
 * - "nodeTypeId" -> "Node Type Id"
 * - "dateCreated" -> "Date Created"
 * - "riskLevel" -> "Risk Level"
 * - "top10ProductsPercent" -> "Top 10 Products Percent"
 * - "node_type_id" -> "Node Type Id"
 * - "node-type-id" -> "Node Type Id"
 */
export function formatKeyToLabel(key: string): string {
  if (!key) return '';
  
  // First, handle snake_case and kebab-case by replacing with spaces
  let processed = key.replace(/[_-]/g, ' ');
  
  // Split camelCase and PascalCase by detecting capital letters and numbers
  // Insert a space before capital letters and numbers (but not at the start)
  processed = processed.replace(/([a-z])([A-Z])/g, '$1 $2'); // camelCase: lowercase followed by uppercase
  processed = processed.replace(/([A-Z])([A-Z][a-z])/g, '$1 $2'); // PascalCase: uppercase followed by uppercase+lowercase
  processed = processed.replace(/([a-zA-Z])(\d)/g, '$1 $2'); // Letter followed by number
  processed = processed.replace(/(\d)([a-zA-Z])/g, '$1 $2'); // Number followed by letter
  
  // Split by spaces and clean up
  const words = processed
    .split(/\s+/)
    .filter(word => word.length > 0)
    .map(word => word.toLowerCase());
  
  if (words.length === 0) return key;
  
  // Capitalize first letter of each word and join with spaces
  return words
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Formats a value for display in a card
 * Handles various types: strings, numbers, booleans, dates, arrays, objects, null, undefined
 * Returns formatted string for simple display, or returns special marker for complex types
 */
export function formatValueForDisplay(value: any): { display: string; isComplex: boolean } {
  if (value === null) return { display: '—', isComplex: false };
  if (value === undefined) return { display: '—', isComplex: false };
  
  if (typeof value === 'boolean') {
    return { display: value ? 'Yes' : 'No', isComplex: false };
  }
  
  if (typeof value === 'number') {
    // Format numbers with locale-aware formatting (e.g., 1000 -> 1,000)
    return { display: value.toLocaleString('en-US'), isComplex: false };
  }
  
  if (typeof value === 'string') {
    // Check if it's a date string (ISO format or common date formats)
    const dateMatch = value.match(/^\d{4}-\d{2}-\d{2}/);
    if (dateMatch) {
      try {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          // Format as readable date
          return { 
            display: date.toLocaleDateString('en-US', { 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            }), 
            isComplex: false 
          };
        }
      } catch {
        // Not a valid date, continue with string formatting
      }
    }
    
    // Empty string
    if (value.trim() === '') {
      return { display: '—', isComplex: false };
    }
    
    return { display: value, isComplex: false };
  }
  
  if (Array.isArray(value)) {
    if (value.length === 0) return { display: '—', isComplex: false };
    
    // Check if array contains complex objects
    const hasComplexItems = value.some(item => typeof item === 'object' && item !== null);
    if (hasComplexItems) {
      return { display: '', isComplex: true };
    }
    
    // Format simple array items
    const display = value.map(item => {
      if (item === null || item === undefined) return '—';
      return String(item);
    }).join(', ');
    
    return { display, isComplex: false };
  }
  
  if (typeof value === 'object') {
    // Objects are always complex
    return { display: '', isComplex: true };
  }
  
  return { display: String(value), isComplex: false };
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** Arabic thousands separator — sits tightly with Persian digits in RTL (unlike `,`). */
const PERSIAN_THOUSANDS_SEP = '\u066C';
/** Arabic decimal separator — sits tightly with Persian digits in RTL (unlike `.`). */
const PERSIAN_DECIMAL_SEP = '\u066B';
/** Arabic percent sign — matches Persian digit runs. */
const PERSIAN_PERCENT_SIGN = '\u066A';

/** Convert Persian numerals (۰-۹) and Persian numeric punctuation to Latin. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (c) => String(PERSIAN_DIGITS.indexOf(c)))
    .replace(new RegExp(PERSIAN_THOUSANDS_SEP, 'g'), ',')
    .replace(new RegExp(PERSIAN_DECIMAL_SEP, 'g'), '.')
    .replace(new RegExp(PERSIAN_PERCENT_SIGN, 'g'), '%');
}

/**
 * Convert Latin digits to Persian when requested.
 * Also swaps grouping/decimal/`%` punctuation to Persian forms so RTL fonts
 * do not insert wide gaps around Latin `,` / `.` inside number runs.
 */
export function toLocalizedDigits(value: unknown, usePersian: boolean): string {
  const text = String(value ?? '');
  if (!usePersian) return text;
  return text
    .replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit)
    .replace(/(?<=[۰-۹]),(?=[۰-۹])/g, PERSIAN_THOUSANDS_SEP)
    .replace(/(?<=[۰-۹])\.(?=[۰-۹])/g, PERSIAN_DECIMAL_SEP)
    .replace(/(?<=[۰-۹])%/g, PERSIAN_PERCENT_SIGN);
}

/** Parse numbers that may use Persian digits, grouping commas, or currency labels. */
export function parseLocalizedNumber(value: unknown): number {
  if (value == null || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  return Number(toLatinDigits(String(value)).replace(/[^\d.-]/g, '')) || 0;
}

/** Plain integer string for clipboard — Latin digits, no grouping separators. */
export function toCopyPlainNumber(value: unknown): string {
  const n = parseLocalizedNumber(value);
  if (!Number.isFinite(n)) return '';
  return String(Math.round(n));
}

/**
 * Convert Persian numerals to regular numbers in list markers
 * This ensures markdown parsers recognize list items correctly
 * Converts Persian numerals (۰-۹) to English numerals (0-9) in list markers
 * 
 * @param content - Markdown content that may contain Persian numerals in list markers
 * @returns Content with Persian numerals converted to English numerals in list markers
 */
export function convertPersianNumeralsInLists(content: string): string {
  if (!content || typeof content !== 'string') {
    return content;
  }

  // Map Persian numerals to regular numbers
  const persianToEnglish: Record<string, string> = {
    '۰': '0',
    '۱': '1',
    '۲': '2',
    '۳': '3',
    '۴': '4',
    '۵': '5',
    '۶': '6',
    '۷': '7',
    '۸': '8',
    '۹': '9',
  };

  // Convert Persian numerals in list markers (at start of line, followed by period and space)
  // Pattern: Start of line, optional whitespace, Persian numeral, period, space
  // This matches: "۱. ", "۲. ", etc.
  return content.replace(/^(\s*)([۰-۹]+)\.\s+/gm, (match, indent, persianNum) => {
    // Convert each Persian digit to English
    const englishNum = persianNum
      .split('')
      .map((digit: string) => persianToEnglish[digit] || digit)
      .join('');
    return `${indent}${englishNum}. `;
  });
}

/**
 * Text Utilities for Chat
 * Functions for extracting and processing hashtags and mentions
 */

/**
 * Extract hashtags from text (e.g., #hashtag, #my-tag)
 * Returns array of unique hashtag strings without the # symbol
 */
export function extractHashtags(text: string): string[] {
  if (!text) return [];
  
  // Match hashtags: # followed by alphanumeric characters, hyphens, and underscores
  // Exclude if preceded by a word character (to avoid matching in URLs like example.com#anchor)
  const hashtagRegex = /(?:^|\s)#([a-zA-Z0-9_-]+)/g;
  const matches = text.matchAll(hashtagRegex);
  const hashtags = new Set<string>();
  
  for (const match of matches) {
    if (match[1]) {
      hashtags.add(match[1].toLowerCase());
    }
  }
  
  return Array.from(hashtags);
}

/** @internal — same boundary rule as extractMentions (not inside email local-part). */
const MENTION_TOKEN_REGEX = /(^|[^A-Za-z0-9_])@([a-zA-Z0-9][a-zA-Z0-9_-]*)/g;

/**
 * Extract mentions from text (e.g., @agent-id, @user)
 * Returns array of unique mention strings without the @ symbol.
 * Does not treat @ inside email addresses (e.g. user@domain.com) as a mention: the @ must
 * follow start-of-string or a non-word character so the local-part cannot precede it.
 */
export function extractMentions(text: string): string[] {
  if (!text) return [];
  MENTION_TOKEN_REGEX.lastIndex = 0;

  const mentions = new Set<string>();
  for (const match of text.matchAll(MENTION_TOKEN_REGEX)) {
    if (match[2]) {
      mentions.add(match[2]);
    }
  }

  return Array.from(mentions);
}

/**
 * Returns the first @token that is both (1) not inside an email address (see extractMentions)
 * and (2) present in allowedAgentIds. Used by chat to route to a specific agent.
 */
export function extractFirstAllowedMention(
  text: string,
  allowedAgentIds: ReadonlySet<string>
): string | undefined {
  if (!text || allowedAgentIds.size === 0) return undefined;
  MENTION_TOKEN_REGEX.lastIndex = 0;
  for (const match of text.matchAll(MENTION_TOKEN_REGEX)) {
    const id = match[2];
    if (id && allowedAgentIds.has(id)) {
      return id;
    }
  }
  return undefined;
}

/**
 * Process text to replace hashtags and mentions with styled HTML
 * Returns HTML string with styled hashtags and mentions
 */
export function processTextWithStyledHashtagsAndMentions(text: string): string {
  if (!text) return text;
  
  // Replace hashtags with styled spans
  let processed = text.replace(
    /(?:^|\s)(#([a-zA-Z0-9_-]+))/g,
    (match, fullMatch, hashtag) => {
      const prefix = match.startsWith(' ') ? ' ' : '';
      return `${prefix}<span class="hashtag-inline">#${hashtag}</span>`;
    }
  );
  
  // Replace mentions with styled spans (same boundary as extractMentions — skip email @)
  MENTION_TOKEN_REGEX.lastIndex = 0;
  processed = processed.replace(
    MENTION_TOKEN_REGEX,
    (match, prefix: string, mention: string) => {
      return `${prefix}<span class="mention-inline">@${mention}</span>`;
    }
  );
  
  return processed;
}

/**
 * Helper to check if a position in text is inside HTML tags
 */
function isInsideHtmlTag(text: string, position: number): boolean {
  const before = text.substring(0, position);
  const openTags = (before.match(/<[^/][^>]*>/g) || []).length;
  const closeTags = (before.match(/<\/[^>]+>/g) || []).length;
  return openTags > closeTags;
}

/**
 * Process text to replace markdown syntax, hashtags and mentions with styled HTML
 * Returns HTML string with styled markdown, hashtags and mentions
 */
export function processTextWithMarkdownHashtagsAndMentions(text: string): string {
  if (!text) return text;
  
  // Escape HTML to prevent XSS
  let processed = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  
  // Process markdown syntax in order of priority
  // 1. Code blocks with triple backticks first (highest priority)
  processed = processed.replace(
    /```([\s\S]*?)```/g,
    (match, code) => {
      return `<pre><code class="block-code">${code.trim()}</code></pre>`;
    }
  );
  
  // 2. Inline code with single backticks (after code blocks)
  processed = processed.replace(
    /`([^`]+)`/g,
    '<code class="inline-code">$1</code>'
  );
  
  // 3. Bold: **text** (before single * for italic)
  processed = processed.replace(
    /\*\*([^*]+)\*\*/g,
    '<strong>$1</strong>'
  );
  
  // 4. Bold: __text__ (alternative syntax, but avoid matching single _)
  processed = processed.replace(
    /__([^_\n]+?)__/g,
    (match, content) => {
      // Only match if it's not already processed
      if (match.includes('<strong>') || match.includes('<code') || match.includes('<del>') || match.includes('<pre>')) {
        return match;
      }
      return `<strong>${content}</strong>`;
    }
  );
  
  // 5. Strikethrough: ~~text~~
  processed = processed.replace(
    /~~([^~]+)~~/g,
    '<del>$1</del>'
  );
  
  // 6. Italic: *text* (single asterisk, not part of **)
  processed = processed.replace(
    /([^*]|^)\*([^*\n]+?)\*([^*]|$)/g,
    (match, before, content, after) => {
      // Skip if already processed
      if (match.includes('<strong>') || match.includes('<code') || match.includes('<del>') || match.includes('<pre>')) {
        return match;
      }
      return `${before}<em>${content}</em>${after}`;
    }
  );
  
  // 7. Replace hashtags (after markdown to avoid conflicts)
  // Use matchAll to get positions
  const hashtagMatches: Array<{ match: string; index: number; hashtag: string; prefix: string }> = [];
  const hashtagRegex = /(?:^|\s)(#([a-zA-Z0-9_-]+))/g;
  let hashtagMatch;
  while ((hashtagMatch = hashtagRegex.exec(processed)) !== null) {
    const prefix = hashtagMatch[0].startsWith(' ') ? ' ' : '';
    hashtagMatches.push({
      match: hashtagMatch[0],
      index: hashtagMatch.index,
      hashtag: hashtagMatch[2],
      prefix,
    });
  }
  
  // Replace hashtags in reverse order to maintain indices
  for (let i = hashtagMatches.length - 1; i >= 0; i--) {
    const { match, index, hashtag, prefix } = hashtagMatches[i];
    if (!isInsideHtmlTag(processed, index)) {
      const replacement = `${prefix}<span class="hashtag-inline">#${hashtag}</span>`;
      processed = processed.substring(0, index) + replacement + processed.substring(index + match.length);
    }
  }
  
  // 8. Replace mentions (after markdown to avoid conflicts) — same boundary as extractMentions
  const mentionMatches: Array<{ match: string; index: number; prefix: string; mention: string }> = [];
  MENTION_TOKEN_REGEX.lastIndex = 0;
  let mentionMatch;
  while ((mentionMatch = MENTION_TOKEN_REGEX.exec(processed)) !== null) {
    mentionMatches.push({
      match: mentionMatch[0],
      index: mentionMatch.index,
      prefix: mentionMatch[1],
      mention: mentionMatch[2],
    });
  }

  // Replace mentions in reverse order to maintain indices
  for (let i = mentionMatches.length - 1; i >= 0; i--) {
    const { match, index, mention, prefix } = mentionMatches[i];
    if (!isInsideHtmlTag(processed, index)) {
      const replacement = `${prefix}<span class="mention-inline">@${mention}</span>`;
      processed = processed.substring(0, index) + replacement + processed.substring(index + match.length);
    }
  }
  
  // 9. Preserve line breaks
  processed = processed.replace(/\n/g, '<br>');
  
  return processed;
}

/**
 * Truncate text to a specified length and append truncation indicator
 * @param text - The text to truncate
 * @param maxLength - Maximum number of characters (default: 1000)
 * @param truncationIndicator - Text to append when truncated (default: "... (truncated)")
 * @returns Truncated text with indicator if text exceeds maxLength, otherwise original text
 * 
 * @example
 * truncateText("Very long text...", 10) // "Very long ... (truncated)"
 * truncateText("Short", 10) // "Short"
 */
export function truncateText(
  text: string,
  maxLength: number = 1000,
  truncationIndicator: string = '... (truncated)'
): string {
  if (!text || text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength) + truncationIndicator;
}

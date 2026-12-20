import yaml from 'js-yaml';
import { unwrapYamlCodeFence, type YamlFrontMatterData } from './parse-yaml-front-matter';

export type MarkdownBodySegment =
  | { type: 'markdown'; content: string }
  | { type: 'frontMatter'; data: YamlFrontMatterData };

/** Matches `---` YAML blocks inside markdown body (not document-level front matter). */
const EMBEDDED_FRONT_MATTER_RE = /(?:^|\n)---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/g;

function parseEmbeddedBlock(rawYaml: string): YamlFrontMatterData | null {
  const trimmed = unwrapYamlCodeFence(rawYaml);
  if (!trimmed) return null;
  try {
    const parsed = yaml.load(trimmed, { schema: yaml.FAILSAFE_SCHEMA });
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as YamlFrontMatterData;
  } catch {
    return null;
  }
}

/**
 * Split markdown body into alternating markdown segments and embedded YAML front matter panels.
 * Invalid blocks remain in markdown so authors can fix them.
 */
export function splitEmbeddedFrontMatterSegments(body: string): MarkdownBodySegment[] {
  if (!body?.trim()) {
    return [{ type: 'markdown', content: body ?? '' }];
  }

  const segments: MarkdownBodySegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  EMBEDDED_FRONT_MATTER_RE.lastIndex = 0;
  while ((match = EMBEDDED_FRONT_MATTER_RE.exec(body)) !== null) {
    const rawYaml = match[1] ?? '';
    if (!rawYaml.includes(':')) {
      continue;
    }
    const blockStart = match.index + (match[0].startsWith('\n') ? 1 : 0);
    const before = body.slice(lastIndex, blockStart).trimEnd();
    if (before.trim()) {
      segments.push({ type: 'markdown', content: before });
    }

    const data = parseEmbeddedBlock(match[1] ?? '');
    if (data && Object.keys(data).length > 0) {
      segments.push({ type: 'frontMatter', data });
    } else {
      segments.push({ type: 'markdown', content: match[0].trim() });
    }

    lastIndex = match.index + match[0].length;
  }

  const tail = body.slice(lastIndex).trimStart();
  if (tail.trim()) {
    segments.push({ type: 'markdown', content: tail });
  }

  if (segments.length === 0) {
    return [{ type: 'markdown', content: body }];
  }

  return segments;
}

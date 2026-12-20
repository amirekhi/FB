import { visit } from 'unist-util-visit';
import type { Image, Root } from 'mdast';
import { extractTextFromNode } from './headingExtractor';

export interface TableCaptionData {
  tableNumber: number;
  tableHeading?: string;
}

export interface FigureCaptionData {
  figureNumber: number;
  figureLabel?: string;
}

/**
 * Leading document section numbers before title text (dotted, dashed, or mixed).
 * URS/SOP use forms like "10-1- Title", "2- Scope", "3.2 Title", "10.1. Title".
 */
const SECTION_NUMBER_PREFIXES: RegExp[] = [
  /^\d+(?:-\d+)+-\s*/, // 10-1- , 4-1-
  /^\d+-\s+/, // 2- Objective, 5- Equipment
  /^\d+(?:\.\d+)*\.?\s+/, // 3.2 , 10.1. , 3.
];

/**
 * Strip document section numbering from heading text for table/figure captions.
 * e.g. "10-1- Engineering Standards" → "Engineering Standards"
 */
export function stripSectionNumberFromHeading(heading: string): string {
  let result = heading.trim();
  if (!result) return result;

  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of SECTION_NUMBER_PREFIXES) {
      const next = result.replace(pattern, '').trim();
      if (next !== result) {
        result = next;
        changed = true;
        break;
      }
    }
  }

  return result || heading.trim();
}

/**
 * Walk mdast in document order and annotate tables and images with sequential
 * numbers and the nearest preceding heading (images fall back to alt text).
 */
export function annotateMediaCaptions(tree: Root): void {
  let tableNumber = 0;
  let figureNumber = 0;
  let lastHeading = '';

  visit(tree, (node) => {
    if (node.type === 'heading') {
      const text = extractTextFromNode(node).trim();
      if (text) {
        lastHeading = text;
      }
      return;
    }

    if (node.type === 'table') {
      tableNumber += 1;
      const tableNode = node as typeof node & {
        data?: Record<string, unknown> & { hProperties?: Record<string, unknown> };
      };
      const existingHProps = tableNode.data?.hProperties ?? {};
      const tableHeading = lastHeading
        ? stripSectionNumberFromHeading(lastHeading)
        : undefined;

      tableNode.data = {
        ...tableNode.data,
        tableNumber,
        tableHeading,
        hProperties: {
          ...existingHProps,
          dataTableNumber: tableNumber,
          ...(tableHeading ? { dataTableHeading: tableHeading } : {}),
        },
      };
      return;
    }

    if (node.type === 'image') {
      figureNumber += 1;
      const imageNode = node as Image & {
        data?: Record<string, unknown> & { hProperties?: Record<string, unknown> };
      };
      const existingHProps = imageNode.data?.hProperties ?? {};
      const figureLabel = lastHeading
        ? stripSectionNumberFromHeading(lastHeading)
        : imageNode.alt?.trim() || undefined;

      imageNode.data = {
        ...imageNode.data,
        figureNumber,
        figureLabel,
        hProperties: {
          ...existingHProps,
          dataFigureNumber: figureNumber,
          ...(figureLabel ? { dataFigureLabel: figureLabel } : {}),
        },
      };
    }
  });
}

/** @deprecated Prefer annotateMediaCaptions — kept for existing call sites/tests */
export function annotateTablesWithCaptions(tree: Root): void {
  annotateMediaCaptions(tree);
}

export function remarkMediaCaptions() {
  return (tree: Root) => {
    annotateMediaCaptions(tree);
  };
}

export function remarkTableCaptions() {
  return remarkMediaCaptions();
}

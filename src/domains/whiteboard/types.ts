import type { SchemaAccessLevel } from '@/gradian-ui/shared/utils/schema-access-mappings.util';

/** Persisted Excalidraw scene JSON stored on `whiteboards.whiteboardJson`. */
export type WhiteboardSceneJson = {
  elements?: unknown[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
  /** Embedded PDF fonts from import (re-registered on load). */
  pdfFonts?: unknown[];
};

export type WhiteboardRecord = {
  id: string;
  label?: string | null;
  description?: string | null;
  whiteboardJson?: WhiteboardSceneJson | string | null;
  schemaAccessMappings?: unknown[];
  visibleToAllUsers?: boolean;
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type WhiteboardAccessLevel = SchemaAccessLevel;

export type WhiteboardAccessResult = {
  canView: boolean;
  canCollaborate: boolean;
  canManagePermissions: boolean;
  accessLevel: WhiteboardAccessLevel | null;
  isOwner: boolean;
};

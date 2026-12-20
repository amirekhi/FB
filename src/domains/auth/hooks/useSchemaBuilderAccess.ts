/* AUTO-GENERATED stand-in — third-app / host module excluded from form-builder extraction */
'use client';

import {
  resolveSchemaBuilderEditableTabs,
  type SchemaBuilderTabId,
} from '@/gradian-ui/schema-manager/constants/schema-builder-tab-access';

export type SchemaBuilderAccess = {
  loaded: boolean;
  isSystemAdmin: boolean;
  hasSchemaBuilderFeature: boolean;
  canEdit: boolean;
  canDeactivate: boolean;
  canSave: boolean;
  isPartialEdit: boolean;
  readonly: boolean;
  editableTabs: ReadonlySet<SchemaBuilderTabId>;
  canEditTab: (tabId: SchemaBuilderTabId) => boolean;
};

// The auth / feature-access stores are not extracted; the mock session is a demo-mode
// system admin with SCHEMA_BUILDER enabled, matching gradian-app with DEMO_MODE on.
const editableTabs = resolveSchemaBuilderEditableTabs({
  isSystemAdmin: true,
  hasSchemaBuilderFeature: true,
});

const FULL_ACCESS: SchemaBuilderAccess = {
  loaded: true,
  isSystemAdmin: true,
  hasSchemaBuilderFeature: true,
  canEdit: true,
  canDeactivate: true,
  canSave: true,
  isPartialEdit: false,
  readonly: false,
  editableTabs,
  canEditTab: (tabId) => editableTabs.has(tabId),
};

export function useSchemaBuilderAccess(): SchemaBuilderAccess {
  return FULL_ACCESS;
}

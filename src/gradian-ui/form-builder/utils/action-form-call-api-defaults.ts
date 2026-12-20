import type { QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';

/**
 * Genora sometimes strips callApi wiring from action-forms (submitRoute / payloadTemplate).
 * Keep known publish contracts working until the CRM schema is republished.
 */
const ACTION_FORM_CALL_API_DEFAULTS: Record<
  string,
  Pick<QuickAction, 'submitRoute' | 'submitMethod' | 'payloadTemplate'>
> = {
  'publish-process-version-form': {
    submitRoute: '/api/process-versions/{{referenceData.id}}/publish',
    submitMethod: 'POST',
    payloadTemplate: {
      confirmReady: '{{formData.confirmReady}}',
      description: '{{referenceData.description}}',
    },
  },
};

export function resolveActionFormCallApiQuickAction(
  schemaId: string | undefined,
  quickAction: QuickAction | null | undefined,
): QuickAction | null {
  if (!quickAction || quickAction.action !== 'callApi') {
    return null;
  }

  const defaults =
    typeof schemaId === 'string' && schemaId.trim()
      ? ACTION_FORM_CALL_API_DEFAULTS[schemaId.trim()]
      : undefined;

  if (!defaults) {
    return quickAction;
  }

  return {
    ...quickAction,
    submitRoute: quickAction.submitRoute?.trim() || defaults.submitRoute,
    submitMethod: quickAction.submitMethod || defaults.submitMethod,
    payloadTemplate: quickAction.payloadTemplate ?? defaults.payloadTemplate,
  };
}

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { FormSchema, FormData } from '@/gradian-ui/schema-manager/types/form-schema';
import { User } from '@/types';
import { sanitizeNestedData } from '@/gradian-ui/shared/utils/security.util';
import { getZustandDevToolsConfig } from '@/gradian-ui/shared/utils/zustand-devtools.util';

const FORM_DATA_DEBOUNCE_MS = 150;

/** Latest form values — updated synchronously on every publish (for imperative template resolution). */
let formDataLiveRef: FormData | null = null;
let formDataDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export function getFormDataLiveRef(): FormData | null {
  return formDataLiveRef;
}

function clearFormDataDebounceTimer(): void {
  if (formDataDebounceTimer != null) {
    clearTimeout(formDataDebounceTimer);
    formDataDebounceTimer = null;
  }
}

interface DynamicFormContextState {
  formSchema: FormSchema | null;
  /** Parent business schema when an action-form is opened from quick actions. */
  parentFormSchema: FormSchema | null;
  /** Immediate mirror — formulas, thresholds, dynamic field templates. */
  formData: FormData | null;
  /** Debounced mirror — option fetches and network-bound consumers. */
  formDataDebounced: FormData | null;
  userData: User | null;
  referenceData: Record<string, any> | null;
  setFormSchema: (schema: FormSchema | null) => void;
  setParentFormSchema: (schema: FormSchema | null) => void;
  /** @deprecated Prefer publishFormData */
  setFormData: (data: FormData | null) => void;
  publishFormData: (data: FormData | null) => void;
  setUserData: (user: User | null) => void;
  setReferenceData: (data: Record<string, any> | null) => void;
  reset: () => void;
}

export const useDynamicFormContextStore = create<DynamicFormContextState>()(
  devtools(
    (set) => ({
      formSchema: null,
      parentFormSchema: null,
      formData: null,
      formDataDebounced: null,
      userData: null,
      referenceData: null,
      setFormSchema: (schema) => set({ formSchema: schema }, false, 'setFormSchema'),
      setParentFormSchema: (schema) => set({ parentFormSchema: schema }, false, 'setParentFormSchema'),
      setFormData: (data) => {
        formDataLiveRef = data;
        clearFormDataDebounceTimer();
        set(
          { formData: data, formDataDebounced: data },
          false,
          'setFormData',
        );
      },
      publishFormData: (data) => {
        // Do not deep-sanitize on every keystroke — that clones the whole form and
        // forces every Zustand subscriber to re-render.
        formDataLiveRef = data;
        set({ formData: data }, false, 'publishFormData/immediate');
        clearFormDataDebounceTimer();
        formDataDebounceTimer = setTimeout(() => {
          set({ formDataDebounced: data }, false, 'publishFormData/debounced');
          formDataDebounceTimer = null;
        }, FORM_DATA_DEBOUNCE_MS);
      },
      setUserData: (user) => {
        const sanitizedUser = user ? sanitizeNestedData(user) : null;
        set({ userData: sanitizedUser }, false, 'setUserData');
      },
      setReferenceData: (data) => {
        const sanitized = data ? sanitizeNestedData(data) : null;
        set({ referenceData: sanitized }, false, 'setReferenceData');
      },
      reset: () => {
        formDataLiveRef = null;
        clearFormDataDebounceTimer();
        set(
          {
            formSchema: null,
            parentFormSchema: null,
            formData: null,
            formDataDebounced: null,
            userData: null,
            referenceData: null,
          },
          false,
          'resetDynamicFormContext',
        );
      },
    }),
    getZustandDevToolsConfig<DynamicFormContextState>('dynamic-form-context-store')
  )
);

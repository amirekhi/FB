import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { getZustandDevToolsConfig } from '@/gradian-ui/shared/utils/zustand-devtools.util';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';

type Language = string; // e.g., 'en', 'fr', 'es', etc.

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
  getLanguage: () => Language;
}

export const useLanguageStore = create<LanguageState>()(
  devtools(
    persist(
      (set, get) => ({
        language: getDefaultLanguage(),

        setLanguage: (language: Language) => {
          set({ language }, false, 'setLanguage');
        },

        getLanguage: () => {
          return get().language || getDefaultLanguage();
        },
      }),
      {
        name: 'language-store',
        // Avoid persist rehydrate microtasks updating subscribers mid-mount (React 19).
        skipHydration: true,
      }
    ),
    getZustandDevToolsConfig<LanguageState>('language-store')
  )
);


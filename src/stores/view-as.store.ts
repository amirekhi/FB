import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { getZustandDevToolsConfig } from '@/gradian-ui/shared/utils/zustand-devtools.util';

export type ViewAsSubjectSummary = {
  id: string;
  label: string;
  avatar?: string;
  /** Used to resolve avatar via NEXT_PUBLIC_URL_AVATAR when `avatar` is empty. */
  email?: string;
  username?: string;
  startedAt?: number;
};

type ViewAsState = {
  active: boolean;
  actor: ViewAsSubjectSummary | null;
  subject: ViewAsSubjectSummary | null;
  /**
   * True after the first `/api/auth/view-as` hydrate attempt finishes
   * (active or cleared). Prevents DEMO/admin ACL bypass before Redis session restores.
   */
  hydrated: boolean;
  setViewAs: (payload: {
    active: boolean;
    actor?: ViewAsSubjectSummary | null;
    subject?: ViewAsSubjectSummary | null;
  }) => void;
  clearViewAs: () => void;
  markHydrated: () => void;
};

export const useViewAsStore = create<ViewAsState>()(
  devtools(
    (set) => ({
      active: false,
      actor: null,
      subject: null,
      hydrated: false,
      setViewAs: ({ active, actor = null, subject = null }) =>
        set(
          {
            active: Boolean(active && subject?.id),
            actor: actor ?? null,
            subject: active ? subject ?? null : null,
            hydrated: true,
          },
          false,
          'setViewAs',
        ),
      clearViewAs: () =>
        set(
          { active: false, actor: null, subject: null, hydrated: true },
          false,
          'clearViewAs',
        ),
      markHydrated: () => set({ hydrated: true }, false, 'markHydrated'),
    }),
    getZustandDevToolsConfig<ViewAsState>('view-as-store'),
  ),
);

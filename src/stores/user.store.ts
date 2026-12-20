import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { User } from '@/types';
import { sanitizeNestedData } from '@/gradian-ui/shared/utils/security.util';
import { getZustandDevToolsConfig } from '@/gradian-ui/shared/utils/zustand-devtools.util';
import { createEncryptedStorage } from '@/gradian-ui/shared/utils/encrypted-local-storage';
import { slimPersistedUser } from '@/gradian-ui/shared/utils/client-storage-budget';

interface UserState {
  user: User | null;
  setUser: (user: User | null) => void;
  getUserId: () => string | null;
  clearUser: () => void;
}

export const useUserStore = create<UserState>()(
  devtools(
    persist(
      (set, get) => ({
        user: null,

        setUser: (user: User | null) => {
          const sanitizedUser = user ? sanitizeNestedData(user) : null;
          set({ user: sanitizedUser }, false, 'setUser');
        },

        getUserId: () => {
          const user = get().user;
          return user?.id || null;
        },

        clearUser: () => {
          set({ user: null }, false, 'clearUser');
        },
      }),
      {
        name: 'user-store',
        version: 1,
        storage: createEncryptedStorage(),
        partialize: (state) => ({
          user: slimPersistedUser(state.user as Record<string, unknown> | null) as User | null,
        }),
        migrate: (persistedState) => {
          const persisted = persistedState as { user?: Record<string, unknown> | null } | undefined;
          return {
            user: slimPersistedUser(persisted?.user ?? null) as User | null,
          };
        },
        // Async encrypted getItem must not update subscribers mid-mount (React 19).
        skipHydration: true,
      }
    ),
    getZustandDevToolsConfig<UserState>('user-store')
  )
);

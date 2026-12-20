'use client';

import { useEffect } from 'react';
import { useUserStore } from '@/stores/user.store';

export function SessionBootstrap() {
  const setUser = useUserStore((s) => s.setUser);

  useEffect(() => {
    void fetch('/api/auth/me')
      .then((r) => r.json())
      .then((json) => {
        const session = json?.data;
        if (!session?.user) return;
        setUser({
          id: session.user.id,
          username: session.user.username,
          displayName: session.user.displayName,
          email: session.user.email,
          roles: session.roles ?? [],
        } as any);
      })
      .catch(() => undefined);
  }, [setUser]);

  return null;
}

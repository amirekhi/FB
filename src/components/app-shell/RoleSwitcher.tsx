'use client';

import { useEffect, useState } from 'react';

type Role = { id: string; name: string };

export function RoleSwitcher() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [active, setActive] = useState<string[]>([]);

  useEffect(() => {
    void fetch('/api/auth/roles')
      .then((r) => r.json())
      .then((json) => {
        setRoles(json?.data?.available ?? []);
        setActive(json?.data?.session?.roleIds ?? []);
      })
      .catch(() => undefined);
  }, []);

  async function onChange(roleId: string) {
    const res = await fetch('/api/auth/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roleIds: [roleId] }),
    });
    const json = await res.json();
    setActive(json?.data?.roleIds ?? [roleId]);
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Role</span>
      <select
        className="rounded border bg-background px-2 py-1"
        value={active[0] ?? ''}
        onChange={(e) => void onChange(e.target.value)}
      >
        {roles.map((role) => (
          <option key={role.id} value={role.id}>
            {role.name}
          </option>
        ))}
      </select>
    </label>
  );
}

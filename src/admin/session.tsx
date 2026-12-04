/**
 * KJT CMS — administrator session.
 * The layout verifies the Supabase session with the Auth server (getUser)
 * and loads the caller's row from public.admin_profiles. Every database
 * call is ALSO checked by Row Level Security, so hiding a button here is a
 * convenience, never the security boundary.
 */
import { createContext, useContext } from 'react';

export type AdminRole = 'superadmin' | 'admin' | 'editor';

export interface AdminSession {
  userId: string;
  email: string;
  fullName: string;
  role: AdminRole;
  /** superadmin/admin: enquiries, newsletter, website content. */
  isManager: boolean;
}

export const AdminSessionContext = createContext<AdminSession | null>(null);

export function useAdminSession(): AdminSession {
  const s = useContext(AdminSessionContext);
  if (!s) throw new Error('useAdminSession must be used inside the admin layout');
  return s;
}

export const roleLabel: Record<AdminRole, string> = {
  superadmin: 'Super administrator',
  admin: 'Administrator',
  editor: 'Editor',
};

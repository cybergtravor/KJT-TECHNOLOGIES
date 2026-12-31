/**
 * KJT CMS — signed-in user and role capabilities.
 *
 * The layout verifies the Supabase session with the Auth server (getUser)
 * and loads the caller's row from public.admin_profiles. Every database
 * call is ALSO checked by Row Level Security, so hiding a button here is a
 * convenience, never the security boundary.
 *
 * Roles (database value → label):
 *   superadmin      → Super Administrator  everything, incl. users & roles
 *   admin           → Administrator        everything except user management
 *   finance         → Finance Officer      clients, all documents, payments
 *   editor          → Content Manager      website content, articles, media
 *   project_manager → Project Manager      clients, projects, tasks, non-financial documents
 *   staff           → Staff Member         read clients/projects, own tasks, notes
 */
import { createContext, useContext } from 'react';

export type AdminRole = 'superadmin' | 'admin' | 'editor' | 'finance' | 'project_manager' | 'staff';

export interface Capabilities {
  /** Super administrator: users, roles. */
  superadmin: boolean;
  /** superadmin/admin: settings, enquiries, newsletter, approvals. */
  manager: boolean;
  /** Website content (pages, articles, portfolio, media, solutions). */
  content: boolean;
  /** Financial documents, payments, receipts. */
  finance: boolean;
  /** Client projects, tasks, non-financial documents. */
  projects: boolean;
  /** Any business role: clients, projects (read), tasks. */
  business: boolean;
  /** Can open the Document Centre at all. */
  documents: boolean;
}

export interface AdminSession {
  userId: string;
  email: string;
  fullName: string;
  role: AdminRole;
  /** Kept for existing pages: superadmin/admin. */
  isManager: boolean;
  can: Capabilities;
}

export function capabilitiesFor(role: AdminRole): Capabilities {
  const manager = role === 'superadmin' || role === 'admin';
  const finance = manager || role === 'finance';
  const projects = manager || role === 'project_manager';
  return {
    superadmin: role === 'superadmin',
    manager,
    content: manager || role === 'editor',
    finance,
    projects,
    business: finance || projects || role === 'staff',
    documents: finance || projects,
  };
}

export const AdminSessionContext = createContext<AdminSession | null>(null);

export function useAdminSession(): AdminSession {
  const s = useContext(AdminSessionContext);
  if (!s) throw new Error('useAdminSession must be used inside the admin layout');
  return s;
}

export const roleLabel: Record<AdminRole, string> = {
  superadmin: 'Super Administrator',
  admin: 'Administrator',
  editor: 'Content Manager',
  finance: 'Finance Officer',
  project_manager: 'Project Manager',
  staff: 'Staff Member',
};

export const roleDescription: Record<AdminRole, string> = {
  superadmin: 'Full access, including CMS users and roles.',
  admin: 'Full access to website, business and settings. Approves documents.',
  finance: 'Clients, quotations, invoices, receipts and payments.',
  editor: 'Website pages, articles, portfolio, solutions and media.',
  project_manager: 'Clients, client projects, tasks and non-financial documents.',
  staff: 'Views clients and projects, updates assigned tasks and adds notes.',
};

export const ROLE_OPTIONS = (Object.keys(roleLabel) as AdminRole[]).map((r) => ({ value: r, label: roleLabel[r] }));

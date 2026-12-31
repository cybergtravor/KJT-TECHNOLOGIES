/**
 * KJT CMS — shared database helpers: client access and readable error messages.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

export function db(): SupabaseClient {
  if (!isSupabaseConfigured() || !supabase) {
    throw new Error('The CMS database is not configured for this deployment.');
  }
  return supabase;
}

/** Converts Postgres / PostgREST / Storage errors into plain-English messages. */
export function friendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = err as { code?: string; message?: string; details?: string; statusCode?: string | number } | null;
  const msg = e?.message || '';
  const code = e?.code || '';
  if (!e) return fallback;
  if (/media_in_use/.test(msg)) {
    return `This image is still used on the website (${msg.replace(/^.*media_in_use:\s*/, '')}). Replace it there first.`;
  }
  if (code === '23505' || /duplicate key/i.test(msg)) {
    if (/slug/i.test(msg)) return 'That URL slug is already used by another item. Choose a different slug.';
    return 'A record with the same unique value already exists.';
  }
  if (code === '42501' || /row-level security|permission denied|not_authorised/i.test(msg)) {
    // The business database raises its own readable 42501 messages
    // (e.g. "Only a manager can approve documents."); show those as-is.
    if (code === '42501' && msg && !/row-level security|permission denied|not_authorised/i.test(msg)) return msg;
    return 'Your account does not have permission to do this.';
  }
  if (code === 'PGRST116') {
    return fallback !== 'Something went wrong. Please try again.'
      ? fallback
      : 'The record was not found, or your account is not allowed to change it.';
  }
  if (code === '42P01' || code === 'PGRST205' || /does not exist|schema cache/i.test(msg)) {
    const business = /clients|engagements|tasks|documents|document_|payments|business_profile|workflow_stages|products|kjt_|cms_directory|record_payment|client_activities/i.test(msg);
    return business
      ? 'The business database is not installed yet. Run supabase/migration_business_v1.sql in the Supabase SQL editor.'
      : 'A required database table is missing. Run supabase/migration_cms_v2.sql in the Supabase SQL editor.';
  }
  if (code === '23514' || /check constraint/i.test(msg)) {
    return 'One of the values is not in an accepted format. Please review the highlighted fields.';
  }
  if (/mime type|invalid_mime_type/i.test(msg)) return 'This file type is not allowed. Use JPG, PNG, WebP, AVIF or GIF.';
  if (/maximum allowed size|payload too large|entity too large/i.test(msg)) return 'The file is larger than the 10 MB limit.';
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'Network error — check your internet connection and try again.';
  return msg || fallback;
}

/** Throws a friendly Error when a Supabase response contains an error. */
export function check<T>(res: { data: T; error: unknown }, fallback?: string): T {
  if (res.error) throw new Error(friendlyError(res.error, fallback));
  return res.data;
}

import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseServiceEnv, isSupabaseServerConfigured } from '../env';

export function createServiceSupabaseClient(): SupabaseClient {
  const { url, serviceRoleKey } = getSupabaseServiceEnv();

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function tryCreateServiceSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseServerConfigured()) {
    return null;
  }

  return createServiceSupabaseClient();
}

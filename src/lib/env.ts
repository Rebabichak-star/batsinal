import 'server-only';

import { GROUP_ACCESS_DEFAULT_CODE } from './constants';

const DEFAULT_VAPID_SUBJECT = 'mailto:gaypopdivertido@gmail.com';

function readEnv(name: string): string {
  return (process.env[name] ?? '').trim();
}

export function getGroupAccessCode(): string {
  return readEnv('GROUP_ACCESS_CODE') || GROUP_ACCESS_DEFAULT_CODE;
}

export function getOptionalSessionSecret(): string | null {
  const secret = readEnv('SESSION_SECRET');
  return secret.length > 0 ? secret : null;
}

export function getRequiredSessionSecret(): string {
  const secret = getOptionalSessionSecret();
  if (!secret) {
    throw new Error('SESSION_SECRET não está configurada no servidor.');
  }
  return secret;
}

export function isSupabaseServerConfigured(): boolean {
  return (
    readEnv('NEXT_PUBLIC_SUPABASE_URL').length > 0 &&
    readEnv('SUPABASE_SERVICE_ROLE_KEY').length > 0
  );
}

export function getSupabaseServiceEnv(): {
  url: string;
  serviceRoleKey: string;
  anonKey: string | null;
} {
  const url = readEnv('NEXT_PUBLIC_SUPABASE_URL');
  const serviceRoleKey = readEnv('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = readEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') || null;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'Variáveis do Supabase (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) não configuradas.',
    );
  }

  return {
    url,
    serviceRoleKey,
    anonKey,
  };
}

export function isVapidConfigured(): boolean {
  return (
    readEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY').length > 0 &&
    readEnv('VAPID_PRIVATE_KEY').length > 0
  );
}

export function getVapidEnv(): {
  publicKey: string;
  privateKey: string;
  subject: string;
} {
  const publicKey = readEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY');
  const privateKey = readEnv('VAPID_PRIVATE_KEY');
  const subject = readEnv('VAPID_SUBJECT') || DEFAULT_VAPID_SUBJECT;

  if (!publicKey || !privateKey) {
    throw new Error(
      'Chaves VAPID (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY) não configuradas.',
    );
  }

  return {
    publicKey,
    privateKey,
    subject,
  };
}

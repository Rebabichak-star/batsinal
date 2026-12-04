import { NextResponse } from 'next/server';

import { apiError, parseJsonBody, requireAccess } from '@/lib/api-auth';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type { Character, CharacterResponse } from '@/lib/types';
import { createCharacterSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const parsed = await parseJsonBody(request, createCharacterSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const supabase = tryCreateServiceSupabaseClient();
  if (!supabase) {
    return apiError(
      503,
      'MISCONFIGURED',
      'Supabase não está configurado no servidor.',
    );
  }

  const { memberId, name, avatar, catchphrase } = parsed.data;

  const { data, error } = await supabase
    .from('characters')
    .insert({
      member_id: memberId,
      name,
      avatar,
      catchphrase,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23503') {
      return apiError(404, 'NOT_FOUND', 'Membro não encontrado.');
    }
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao criar personagem no banco de dados.',
    );
  }

  return NextResponse.json<CharacterResponse>(
    { character: data as Character },
    { status: 201 },
  );
}

import { NextResponse } from 'next/server';

import {
  apiError,
  requireAccess,
  validateWithSchema,
} from '@/lib/api-auth';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type {
  Character,
  CharacterResponse,
  DeleteCharacterResponse,
} from '@/lib/types';
import {
  deleteCharacterSchema,
  updateCharacterSchema,
} from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(
      400,
      'VALIDATION_ERROR',
      'Corpo da requisição JSON inválido.',
    );
  }

  if (typeof rawBody !== 'object' || rawBody === null || Array.isArray(rawBody)) {
    return apiError(
      400,
      'VALIDATION_ERROR',
      'Corpo da requisição deve ser um objeto JSON.',
    );
  }

  const parsed = validateWithSchema(
    { ...(rawBody as Record<string, unknown>), characterId: id },
    updateCharacterSchema,
  );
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
  const updates: {
    updated_at: string;
    name?: string;
    avatar?: number;
    catchphrase?: string;
  } = {
    updated_at: new Date().toISOString(),
  };

  if (name !== undefined) {
    updates.name = name;
  }
  if (avatar !== undefined) {
    updates.avatar = avatar;
  }
  if (catchphrase !== undefined) {
    updates.catchphrase = catchphrase;
  }

  const { data, error } = await supabase
    .from('characters')
    .update(updates)
    .eq('id', id)
    .eq('member_id', memberId)
    .select('*')
    .maybeSingle();

  if (error) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao atualizar personagem no banco de dados.',
    );
  }

  if (!data) {
    return apiError(
      404,
      'NOT_FOUND',
      'Personagem não encontrado para este membro.',
    );
  }

  return NextResponse.json<CharacterResponse>(
    { character: data as Character },
    { status: 200 },
  );
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;

  let memberIdFromBody: unknown;
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    let rawBody: unknown;
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return apiError(
        400,
        'VALIDATION_ERROR',
        'Corpo da requisição JSON inválido.',
      );
    }

    if (
      typeof rawBody === 'object' &&
      rawBody !== null &&
      !Array.isArray(rawBody)
    ) {
      memberIdFromBody = (rawBody as Record<string, unknown>).memberId;
    }
  }

  const urlMemberId = new URL(request.url).searchParams.get('memberId');
  const memberIdInput = memberIdFromBody ?? urlMemberId ?? '';

  const parsed = validateWithSchema(
    { memberId: memberIdInput, characterId: id },
    deleteCharacterSchema,
  );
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

  const { error } = await supabase.rpc('delete_character_safe', {
    p_member_id: parsed.data.memberId,
    p_character_id: parsed.data.characterId,
  });

  if (error) {
    const message = error.message ?? '';
    if (message.includes('MIN_CHARACTERS')) {
      return apiError(
        400,
        'MIN_CHARACTERS',
        'Você precisa manter pelo menos 1 personagem ativo.',
      );
    }
    if (message.includes('CHARACTER_NOT_OWNED')) {
      return apiError(
        404,
        'CHARACTER_NOT_OWNED',
        'Personagem não encontrado para este membro.',
      );
    }
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao remover personagem no banco de dados.',
    );
  }

  return NextResponse.json<DeleteCharacterResponse>(
    { deletedId: id },
    { status: 200 },
  );
}

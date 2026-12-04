import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { requireAccessMock, tryCreateServiceSupabaseClientMock } = vi.hoisted(
  () => ({
    requireAccessMock: vi.fn(),
    tryCreateServiceSupabaseClientMock: vi.fn(),
  }),
);

vi.mock('@/lib/api-auth', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/api-auth')>('@/lib/api-auth');
  return {
    ...actual,
    requireAccess: requireAccessMock,
  };
});

vi.mock('@/lib/supabase/server', () => ({
  tryCreateServiceSupabaseClient: tryCreateServiceSupabaseClientMock,
}));

import { POST } from '@/app/api/signals/[id]/end/route';

const SIGNAL_ID = '11111111-1111-4111-8111-111111111111';
const MEMBER_ID = '22222222-2222-4222-8222-222222222222';

function makeRequest(memberId = MEMBER_ID) {
  return new Request(`http://localhost/api/signals/${SIGNAL_ID}/end`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberId }),
  });
}

describe('POST /api/signals/[id]/end', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAccessMock.mockResolvedValue({ ok: true });
  });

  it('returns 409 SIGNAL_INACTIVE when ending an already-expired signal', async () => {
    const expiredSignal = {
      id: SIGNAL_ID,
      member_id: MEMBER_ID,
      character_id: null,
      character_name: 'Morcego',
      character_avatar: 7,
      character_catchphrase: '',
      reason: 'jogar',
      message: '',
      created_at: '2026-01-01T10:00:00.000Z',
      expires_at: '2026-01-01T12:00:00.000Z',
      ended_at: null,
    };

    const updateMock = vi.fn();

    tryCreateServiceSupabaseClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: expiredSignal, error: null }),
          }),
        }),
        update: updateMock,
      }),
    });

    const response = await POST(makeRequest(), {
      params: Promise.resolve({ id: SIGNAL_ID }),
    });
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error?.code).toBe('SIGNAL_INACTIVE');
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('returns 200 idempotently when signal already has ended_at set', async () => {
    const endedSignal = {
      id: SIGNAL_ID,
      member_id: MEMBER_ID,
      character_id: null,
      character_name: 'Morcego',
      character_avatar: 7,
      character_catchphrase: '',
      reason: 'jogar',
      message: '',
      created_at: '2026-01-01T10:00:00.000Z',
      expires_at: '2026-01-01T12:00:00.000Z',
      ended_at: '2026-01-01T10:30:00.000Z',
    };

    tryCreateServiceSupabaseClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: endedSignal, error: null }),
          }),
        }),
      }),
    });

    const response = await POST(makeRequest(), {
      params: Promise.resolve({ id: SIGNAL_ID }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.signal?.id).toBe(SIGNAL_ID);
    expect(body.signal?.ended_at).toBe(endedSignal.ended_at);
  });

  it('updates ended_at and returns 200 for an active signal', async () => {
    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const activeSignal = {
      id: SIGNAL_ID,
      member_id: MEMBER_ID,
      character_id: null,
      character_name: 'Morcego',
      character_avatar: 7,
      character_catchphrase: '',
      reason: 'jogar',
      message: '',
      created_at: new Date().toISOString(),
      expires_at: futureIso,
      ended_at: null,
    };
    const updatedSignal = {
      ...activeSignal,
      ended_at: new Date().toISOString(),
    };

    tryCreateServiceSupabaseClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: activeSignal, error: null }),
          }),
        }),
        update: () => ({
          eq: () => ({
            is: () => ({
              gt: () => ({
                select: () => ({
                  maybeSingle: async () => ({
                    data: updatedSignal,
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const response = await POST(makeRequest(), {
      params: Promise.resolve({ id: SIGNAL_ID }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.signal?.ended_at).toBe(updatedSignal.ended_at);
  });
});

import type {
  AccessLoginResponse,
  CharacterResponse,
  CreateCharacterRequest,
  DeleteCharacterResponse,
  FireSignalRequest,
  PushDispatchSummary,
  PushSubscriptionInput,
  RespondSignalRequest,
  ResponseMutationResponse,
  SignalMutationResponse,
  SignalWithResponses,
  StateResponse,
  StatsData,
  StatsPeriod,
  UpdateCharacterRequest,
  ApiErrorCode,
  ApiErrorResponse,
} from './types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | string;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    code: ApiErrorCode | string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function requestJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  let data: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const parsedError = data as Partial<ApiErrorResponse> | null;
    const message =
      parsedError?.error?.message ??
      `Erro na requisição (status ${response.status}).`;
    const code = parsedError?.error?.code ?? 'INTERNAL_ERROR';

    let retryAfterSeconds: number | undefined;
    const detailRetry = parsedError?.error?.details?.retryAfterSeconds;
    if (typeof detailRetry === 'number' && Number.isFinite(detailRetry)) {
      retryAfterSeconds = detailRetry;
    } else {
      const retryHeader = response.headers.get('retry-after');
      if (retryHeader) {
        const parsedHeader = Number(retryHeader);
        if (Number.isFinite(parsedHeader) && parsedHeader > 0) {
          retryAfterSeconds = parsedHeader;
        }
      }
    }

    throw new ApiClientError(message, response.status, code, retryAfterSeconds);
  }

  return data as T;
}

export async function loginWithCode(code: string): Promise<AccessLoginResponse> {
  return requestJson<AccessLoginResponse>('/api/access', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function logoutAccess(): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/access', {
    method: 'DELETE',
  });
}

export async function createCharacter(
  input: CreateCharacterRequest,
): Promise<CharacterResponse> {
  return requestJson<CharacterResponse>('/api/characters', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateCharacter(
  characterId: string,
  input: Omit<UpdateCharacterRequest, 'characterId'>,
): Promise<CharacterResponse> {
  return requestJson<CharacterResponse>(`/api/characters/${characterId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteCharacter(
  characterId: string,
  memberId: string,
): Promise<DeleteCharacterResponse> {
  return requestJson<DeleteCharacterResponse>(
    `/api/characters/${characterId}`,
    {
      method: 'DELETE',
      body: JSON.stringify({ memberId }),
    },
  );
}

export async function fireSignal(
  input: FireSignalRequest,
): Promise<SignalMutationResponse> {
  return requestJson<SignalMutationResponse>('/api/signals', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function endSignal(
  signalId: string,
  memberId: string,
): Promise<SignalMutationResponse> {
  return requestJson<SignalMutationResponse>(`/api/signals/${signalId}/end`, {
    method: 'POST',
    body: JSON.stringify({ memberId }),
  });
}

export async function respondToSignal(
  signalId: string,
  input: Omit<RespondSignalRequest, 'signalId'>,
): Promise<ResponseMutationResponse> {
  return requestJson<ResponseMutationResponse>(
    `/api/signals/${signalId}/responses`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export async function subscribePush(
  memberId: string,
  subscription: PushSubscriptionInput,
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ memberId, subscription }),
  });
}

export async function unsubscribePush(
  memberId: string,
  endpoint: string,
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/push/subscribe', {
    method: 'DELETE',
    body: JSON.stringify({ memberId, endpoint }),
  });
}

export async function sendTestPush(
  memberId: string,
): Promise<PushDispatchSummary> {
  return requestJson<PushDispatchSummary>('/api/push/test', {
    method: 'POST',
    body: JSON.stringify({ memberId }),
  });
}

export async function fetchState(
  memberId?: string | null,
): Promise<StateResponse> {
  const query = memberId
    ? `?memberId=${encodeURIComponent(memberId)}`
    : '';
  return requestJson<StateResponse>(`/api/state${query}`, {
    method: 'GET',
  });
}

export async function fetchHistory(): Promise<{
  signals: SignalWithResponses[];
}> {
  return requestJson<{ signals: SignalWithResponses[] }>('/api/history', {
    method: 'GET',
  });
}

export async function fetchStats(period: StatsPeriod): Promise<StatsData> {
  return requestJson<StatsData>(
    `/api/stats?period=${encodeURIComponent(period)}`,
    {
      method: 'GET',
    },
  );
}

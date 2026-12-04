import type {
  RESPONSE_STATUSES,
  SIGNAL_REASONS,
  STATS_PERIODS,
} from './constants';

export type SignalReason = (typeof SIGNAL_REASONS)[number];
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number];
export type StatsPeriod = (typeof STATS_PERIODS)[number];
export type SignalLifecycleStatus = 'active' | 'ended' | 'expired';

export interface Member {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface Character {
  id: string;
  member_id: string;
  name: string;
  avatar: number;
  catchphrase: string;
  created_at: string;
  updated_at: string;
}

export interface Signal {
  id: string;
  member_id: string;
  character_id: string | null;
  character_name: string;
  character_avatar: number;
  character_catchphrase: string;
  reason: SignalReason;
  message: string;
  created_at: string;
  expires_at: string;
  ended_at: string | null;
}

export interface SignalResponse {
  id: string;
  signal_id: string;
  member_id: string;
  character_id: string | null;
  character_name: string;
  character_avatar: number;
  status: ResponseStatus;
  first_responded_at: string;
  updated_at: string;
}

export interface SignalWithResponses extends Signal {
  responses: SignalResponse[];
}

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: PushSubscriptionKeys;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  signalId?: string;
  reason?: SignalReason;
}

export interface PlatformInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isSafari: boolean;
  isStandalone: boolean;
  supportsPush: boolean;
  needsInstallForPush: boolean;
}

export interface MemberStats {
  memberId: string;
  memberName: string;
  signalsFired: number;
  responsesTotal: number;
  responsesChegando: number;
  responsesCinco: number;
  responsesNaoDa: number;
  /** Average response latency (ms) across all 3 response statuses, excluding self-responses. */
  avgResponseMs: number | null;
  /** Number of signals fired by other members during the period. */
  eligibleSignalsCount: number;
  /** Percentage (0–100) of eligible signals answered with chegando or cinco. */
  attendanceRate: number | null;
  lastFiredAt: string | null;
}

export type AwardKey =
  | 'topCaller'
  | 'fastestTrigger'
  | 'kingOfFive'
  | 'biggestFlaker'
  | 'mostPresent';

export interface AwardEntry {
  key: AwardKey;
  title: string;
  emoji: string;
  description: string;
  winner: MemberStats | null;
  valueLabel: string;
}

export interface StatsData {
  period: StatsPeriod;
  totalSignals: number;
  totalResponses: number;
  members: MemberStats[];
  awards: AwardEntry[];
  generatedAt: string;
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_CODE'
  | 'MISCONFIGURED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CHARACTER_NOT_OWNED'
  | 'MIN_CHARACTERS'
  | 'ACTIVE_SIGNAL'
  | 'COOLDOWN'
  | 'SIGNAL_INACTIVE'
  | 'SELF_RESPONSE_FORBIDDEN'
  | 'FORBIDDEN'
  | 'INTERNAL_ERROR';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: Record<string, unknown>;
  };
}

// API DTOs

export interface AccessLoginRequest {
  code: string;
}

export interface AccessLoginResponse {
  ok: true;
  expiresAt: string;
}

export interface CreateCharacterRequest {
  memberId: string;
  name: string;
  avatar: number;
  catchphrase?: string;
}

export interface UpdateCharacterRequest {
  memberId: string;
  characterId: string;
  name?: string;
  avatar?: number;
  catchphrase?: string;
}

export interface DeleteCharacterRequest {
  memberId: string;
  characterId: string;
}

export interface CharacterResponse {
  character: Character;
}

export interface DeleteCharacterResponse {
  deletedId: string;
}

export interface FireSignalRequest {
  memberId: string;
  characterId: string;
  reason: SignalReason;
  message?: string;
}

export interface EndSignalRequest {
  signalId: string;
  memberId: string;
}

export interface RespondSignalRequest {
  signalId: string;
  memberId: string;
  characterId: string;
  status: ResponseStatus;
}

export interface PushDispatchSummary {
  attempted: number;
  sent: number;
  removed: number;
  failed: number;
  skippedReason?: string;
}

export interface SignalMutationResponse {
  signal: Signal;
  push?: PushDispatchSummary;
}

export interface ResponseMutationResponse {
  response: SignalResponse;
}

export interface PushSubscribeRequest {
  memberId: string;
  subscription: PushSubscriptionInput;
}

export interface PushUnsubscribeRequest {
  memberId: string;
  endpoint: string;
}

export interface PushTestRequest {
  memberId: string;
}

export interface PushStatusResponse {
  vapidConfigured: boolean;
  vapidPublicKey: string | null;
  subscriptionCount: number;
}

export interface StateResponse {
  members: Member[];
  characters: Character[];
  activeSignal: SignalWithResponses | null;
  recentSignals: SignalWithResponses[];
  cooldownRemainingSeconds: number;
  serverTime: string;
}

export type StatsResponse = StatsData;

export interface HealthResponse {
  ok: boolean;
  supabaseConfigured: boolean;
  vapidConfigured: boolean;
  sessionConfigured: boolean;
  timestamp: string;
}

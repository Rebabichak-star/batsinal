export const GROUP_ACCESS_COOKIE_NAME = 'th_access';
export const GROUP_ACCESS_DEFAULT_CODE = 'timehumilde';
export const GROUP_ACCESS_MAX_AGE_SECONDS = 31536000;
export const ACCESS_ERROR_DELAY_MS = 600;

export const SIGNAL_TTL_HOURS = 2;
export const SIGNAL_TTL_MS = 7200000;
export const SIGNAL_COOLDOWN_SECONDS = 120;
export const HOLD_TO_FIRE_MS = 2000;
export const HISTORY_LIMIT = 30;

export const CHARACTER_NAME_MAX = 30;
export const CHARACTER_CATCHPHRASE_MAX = 80;
export const SIGNAL_MESSAGE_MAX = 80;
export const MIN_FASTEST_RESPONSES = 2;

export interface AvatarOption {
  id: number;
  emoji: string;
  label: string;
}

export const AVATAR_OPTIONS: readonly AvatarOption[] = [
  { id: 1, emoji: '😎', label: 'Estiloso' },
  { id: 2, emoji: '💪', label: 'Maromba' },
  { id: 3, emoji: '🌊', label: 'Marítimo' },
  { id: 4, emoji: '🍼', label: 'Bebezinho' },
  { id: 5, emoji: '🥛', label: 'Leitinho' },
  { id: 6, emoji: '🏍️', label: 'Piloto' },
  { id: 7, emoji: '🦇', label: 'Morcego' },
  { id: 8, emoji: '🎮', label: 'Gamer' },
  { id: 9, emoji: '🔥', label: 'Em Chamas' },
  { id: 10, emoji: '⚡', label: 'Relâmpago' },
  { id: 11, emoji: '🍕', label: 'Larica' },
  { id: 12, emoji: '🎧', label: 'Na Call' },
  { id: 13, emoji: '👑', label: 'Rei Humilde' },
  { id: 14, emoji: '🚀', label: 'Foguete' },
  { id: 15, emoji: '🐺', label: 'Lobo' },
  { id: 16, emoji: '🕶️', label: 'Noturno' },
] as const;

const AVATAR_BY_ID = new Map<number, string>(
  AVATAR_OPTIONS.map((option) => [option.id, option.emoji]),
);

export function getAvatarEmoji(avatarId: number): string {
  return AVATAR_BY_ID.get(avatarId) ?? '🦇';
}

export const SIGNAL_REASONS = ['jogar', 'call', 'role', 'emergencia'] as const;

export const SIGNAL_REASON_META: Record<
  (typeof SIGNAL_REASONS)[number],
  {
    emoji: string;
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  jogar: {
    emoji: '🎮',
    label: 'Hora de Jogar',
    shortLabel: 'Jogar',
    description: 'Bora fechar o squad e entrar no jogo.',
  },
  call: {
    emoji: '🎧',
    label: 'Bora pra Call',
    shortLabel: 'Call',
    description: 'Puxando a galera pro papo no Discord/voz.',
  },
  role: {
    emoji: '🍻',
    label: 'Rolê / Sair',
    shortLabel: 'Rolê',
    description: 'Chamado oficial pra sair da toca.',
  },
  emergencia: {
    emoji: '🚨',
    label: 'Emergência Humilde',
    shortLabel: 'Emergência',
    description: 'Assunto urgente pro Time Humilde resolver agora.',
  },
};

export const RESPONSE_STATUSES = ['chegando', 'cinco', 'nao_da'] as const;

export const RESPONSE_STATUS_META: Record<
  (typeof RESPONSE_STATUSES)[number],
  {
    emoji: string;
    label: string;
    shortLabel: string;
  }
> = {
  chegando: {
    emoji: '🏃',
    label: 'Tô chegando',
    shortLabel: 'Chegando',
  },
  cinco: {
    emoji: '⏳',
    label: '5 minutinhos',
    shortLabel: '5 min',
  },
  nao_da: {
    emoji: '🛌',
    label: 'Não dá hoje',
    shortLabel: 'Não dá',
  },
};

export const STATS_PERIODS = ['all', '30d'] as const;

export const LOCAL_STORAGE_KEYS = {
  selectedMemberId: 'th_member_id',
  selectedCharacterId: 'th_character_id',
  soundEnabled: 'th_sound_enabled',
  pwaDismissed: 'th_pwa_dismissed',
  pushLinkedMembers: 'th_push_linked_members',
} as const;

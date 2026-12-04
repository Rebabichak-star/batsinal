import { z } from 'zod';

import {
  CHARACTER_CATCHPHRASE_MAX,
  CHARACTER_NAME_MAX,
  RESPONSE_STATUSES,
  SIGNAL_MESSAGE_MAX,
  SIGNAL_REASONS,
  STATS_PERIODS,
} from './constants';

export const uuidSchema = z.string().trim().uuid('ID inválido.');

export const accessCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Informe o código de acesso.')
    .max(100, 'Código muito longo.'),
});

const avatarSchema = z
  .number()
  .int('Avatar inválido.')
  .min(1, 'Escolha um avatar entre 1 e 16.')
  .max(16, 'Escolha um avatar entre 1 e 16.');

const characterNameSchema = z
  .string()
  .trim()
  .min(1, 'Nome do personagem é obrigatório.')
  .max(
    CHARACTER_NAME_MAX,
    `Nome deve ter no máximo ${CHARACTER_NAME_MAX} caracteres.`,
  );

const characterCatchphraseSchema = z
  .string()
  .trim()
  .max(
    CHARACTER_CATCHPHRASE_MAX,
    `Frase de efeito deve ter no máximo ${CHARACTER_CATCHPHRASE_MAX} caracteres.`,
  );

export const createCharacterSchema = z.object({
  memberId: uuidSchema,
  name: characterNameSchema,
  avatar: avatarSchema,
  catchphrase: characterCatchphraseSchema.optional().default(''),
});

export const updateCharacterSchema = z
  .object({
    memberId: uuidSchema,
    characterId: uuidSchema,
    name: characterNameSchema.optional(),
    avatar: avatarSchema.optional(),
    catchphrase: characterCatchphraseSchema.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.avatar !== undefined ||
      data.catchphrase !== undefined,
    {
      message: 'Informe pelo menos um campo para atualizar.',
    },
  );

export const deleteCharacterSchema = z.object({
  memberId: uuidSchema,
  characterId: uuidSchema,
});

export const fireSignalSchema = z.object({
  memberId: uuidSchema,
  characterId: uuidSchema,
  reason: z.enum(SIGNAL_REASONS, {
    message: 'Motivo de chamado inválido.',
  }),
  message: z
    .string()
    .trim()
    .max(
      SIGNAL_MESSAGE_MAX,
      `Mensagem deve ter no máximo ${SIGNAL_MESSAGE_MAX} caracteres.`,
    )
    .optional()
    .default(''),
});

export const endSignalSchema = z.object({
  signalId: uuidSchema,
  memberId: uuidSchema,
});

export const respondSignalSchema = z.object({
  signalId: uuidSchema,
  memberId: uuidSchema,
  characterId: uuidSchema,
  status: z.enum(RESPONSE_STATUSES, {
    message: 'Status de resposta inválido.',
  }),
});

export const pushSubscribeSchema = z.object({
  memberId: uuidSchema,
  subscription: z.object({
    endpoint: z
      .string()
      .trim()
      .url('Endpoint de notificação inválido.')
      .refine((url) => url.startsWith('https://'), {
        message: 'Endpoint de notificação deve usar HTTPS.',
      }),
    keys: z.object({
      p256dh: z.string().trim().min(1, 'Chave p256dh obrigatória.'),
      auth: z.string().trim().min(1, 'Chave auth obrigatória.'),
    }),
  }),
});

export const pushUnsubscribeSchema = z.object({
  memberId: uuidSchema,
  endpoint: z.string().trim().url('Endpoint de notificação inválido.'),
});

export const pushTestSchema = z.object({
  memberId: uuidSchema,
});

export const statsPeriodSchema = z.enum(STATS_PERIODS).default('all');

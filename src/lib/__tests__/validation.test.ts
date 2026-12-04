import { describe, expect, it } from 'vitest';

import {
  CHARACTER_CATCHPHRASE_MAX,
  CHARACTER_NAME_MAX,
  SIGNAL_MESSAGE_MAX,
} from '@/lib/constants';
import {
  accessCodeSchema,
  createCharacterSchema,
  deleteCharacterSchema,
  endSignalSchema,
  fireSignalSchema,
  pushSubscribeSchema,
  pushTestSchema,
  pushUnsubscribeSchema,
  respondSignalSchema,
  statsPeriodSchema,
  updateCharacterSchema,
} from '@/lib/validation';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';

describe('accessCodeSchema', () => {
  it('trims valid codes and rejects empty or overly long codes', () => {
    expect(accessCodeSchema.parse({ code: '  timehumilde  ' })).toEqual({
      code: 'timehumilde',
    });
    expect(accessCodeSchema.safeParse({ code: '   ' }).success).toBe(false);
    expect(
      accessCodeSchema.safeParse({ code: 'x'.repeat(101) }).success,
    ).toBe(false);
  });
});

describe('character schemas', () => {
  it('validates createCharacterSchema bounds (name 1..30, avatar 1..16, catchphrase <=80)', () => {
    const valid = createCharacterSchema.parse({
      memberId: UUID_1,
      name: '  Morcego Humilde  ',
      avatar: 7,
    });
    expect(valid).toEqual({
      memberId: UUID_1,
      name: 'Morcego Humilde',
      avatar: 7,
      catchphrase: '',
    });

    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: 'a'.repeat(CHARACTER_NAME_MAX),
        avatar: 16,
        catchphrase: 'b'.repeat(CHARACTER_CATCHPHRASE_MAX),
      }).success,
    ).toBe(true);

    // Invalid cases
    expect(
      createCharacterSchema.safeParse({
        memberId: 'not-a-uuid',
        name: 'Hero',
        avatar: 1,
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: '   ',
        avatar: 1,
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: 'a'.repeat(CHARACTER_NAME_MAX + 1),
        avatar: 1,
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: 'Hero',
        avatar: 0,
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: 'Hero',
        avatar: 17,
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: 'Hero',
        avatar: 1.5,
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        memberId: UUID_1,
        name: 'Hero',
        avatar: 1,
        catchphrase: 'b'.repeat(CHARACTER_CATCHPHRASE_MAX + 1),
      }).success,
    ).toBe(false);
  });

  it('requires at least one editable field in updateCharacterSchema', () => {
    expect(
      updateCharacterSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
      }).success,
    ).toBe(false);

    expect(
      updateCharacterSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
        name: 'Novo Nome',
      }).success,
    ).toBe(true);

    expect(
      updateCharacterSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
        avatar: 10,
      }).success,
    ).toBe(true);

    expect(
      updateCharacterSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
        catchphrase: '',
      }).success,
    ).toBe(true);
  });

  it('validates deleteCharacterSchema UUIDs', () => {
    expect(
      deleteCharacterSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
      }).success,
    ).toBe(true);

    expect(
      deleteCharacterSchema.safeParse({
        memberId: UUID_1,
        characterId: 'bad',
      }).success,
    ).toBe(false);
  });
});

describe('signal schemas', () => {
  it('validates fireSignalSchema reasons and <=80 message', () => {
    for (const reason of ['jogar', 'call', 'role', 'emergencia'] as const) {
      const parsed = fireSignalSchema.parse({
        memberId: UUID_1,
        characterId: UUID_2,
        reason,
      });
      expect(parsed.message).toBe('');
      expect(parsed.reason).toBe(reason);
    }

    expect(
      fireSignalSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
        reason: 'jogar',
        message: 'm'.repeat(SIGNAL_MESSAGE_MAX),
      }).success,
    ).toBe(true);

    expect(
      fireSignalSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
        reason: 'dormir',
      }).success,
    ).toBe(false);

    expect(
      fireSignalSchema.safeParse({
        memberId: UUID_1,
        characterId: UUID_2,
        reason: 'call',
        message: 'm'.repeat(SIGNAL_MESSAGE_MAX + 1),
      }).success,
    ).toBe(false);
  });

  it('validates endSignalSchema and respondSignalSchema', () => {
    expect(
      endSignalSchema.safeParse({ signalId: UUID_1, memberId: UUID_2 }).success,
    ).toBe(true);
    expect(
      endSignalSchema.safeParse({ signalId: 'invalid', memberId: UUID_2 })
        .success,
    ).toBe(false);

    for (const status of ['chegando', 'cinco', 'nao_da'] as const) {
      expect(
        respondSignalSchema.safeParse({
          signalId: UUID_1,
          memberId: UUID_2,
          characterId: UUID_3,
          status,
        }).success,
      ).toBe(true);
    }

    expect(
      respondSignalSchema.safeParse({
        signalId: UUID_1,
        memberId: UUID_2,
        characterId: UUID_3,
        status: 'talvez',
      }).success,
    ).toBe(false);
  });
});

describe('push and stats schemas', () => {
  it('validates pushSubscribeSchema requiring HTTPS endpoint and non-empty keys', () => {
    expect(
      pushSubscribeSchema.safeParse({
        memberId: UUID_1,
        subscription: {
          endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
          keys: {
            p256dh: 'p256dh-key',
            auth: 'auth-key',
          },
        },
      }).success,
    ).toBe(true);

    // Rejects http://
    expect(
      pushSubscribeSchema.safeParse({
        memberId: UUID_1,
        subscription: {
          endpoint: 'http://example.com/push',
          keys: { p256dh: 'k', auth: 'a' },
        },
      }).success,
    ).toBe(false);

    // Rejects empty p256dh or auth
    expect(
      pushSubscribeSchema.safeParse({
        memberId: UUID_1,
        subscription: {
          endpoint: 'https://example.com/push',
          keys: { p256dh: '  ', auth: 'a' },
        },
      }).success,
    ).toBe(false);

    expect(
      pushSubscribeSchema.safeParse({
        memberId: UUID_1,
        subscription: {
          endpoint: 'https://example.com/push',
          keys: { p256dh: 'k', auth: '' },
        },
      }).success,
    ).toBe(false);
  });

  it('validates pushUnsubscribeSchema, pushTestSchema, and statsPeriodSchema', () => {
    expect(
      pushUnsubscribeSchema.safeParse({
        memberId: UUID_1,
        endpoint: 'https://example.com/push',
      }).success,
    ).toBe(true);
    expect(
      pushUnsubscribeSchema.safeParse({
        memberId: UUID_1,
        endpoint: 'not-a-url',
      }).success,
    ).toBe(false);

    expect(pushTestSchema.safeParse({ memberId: UUID_1 }).success).toBe(true);
    expect(pushTestSchema.safeParse({ memberId: 'bad' }).success).toBe(false);

    expect(statsPeriodSchema.parse(undefined)).toBe('all');
    expect(statsPeriodSchema.parse('all')).toBe('all');
    expect(statsPeriodSchema.parse('30d')).toBe('30d');
    expect(statsPeriodSchema.safeParse('7d').success).toBe(false);
  });
});

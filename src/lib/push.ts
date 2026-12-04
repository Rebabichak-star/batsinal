import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import webpush from 'web-push';

import { getVapidEnv, isVapidConfigured } from './env';
import type { PushDispatchSummary, PushPayload } from './types';

interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface SendPushToMembersInput {
  supabase: SupabaseClient;
  memberIds: string[];
  payload: PushPayload;
}

interface SendPushToMemberTestInput {
  supabase: SupabaseClient;
  memberId: string;
  payload: PushPayload;
}

export interface SendPushToMemberTestResult {
  hasSubscriptions: boolean;
  summary: PushDispatchSummary;
}

function getErrorStatusCode(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && 'statusCode' in error) {
    const statusCode = (error as { statusCode?: unknown }).statusCode;
    if (typeof statusCode === 'number') {
      return statusCode;
    }
  }
  return null;
}

async function dispatchToSubscriptions(
  supabase: SupabaseClient,
  subscriptions: PushSubscriptionRow[],
  payload: PushPayload,
): Promise<PushDispatchSummary> {
  if (subscriptions.length === 0) {
    return { attempted: 0, sent: 0, removed: 0, failed: 0 };
  }

  if (!isVapidConfigured()) {
    return {
      attempted: 0,
      sent: 0,
      removed: 0,
      failed: 0,
      skippedReason: 'VAPID_NOT_CONFIGURED',
    };
  }

  const vapid = getVapidEnv();
  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const serializedPayload = JSON.stringify(payload);
  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        serializedPayload,
        {
          TTL: 300,
          urgency: 'high',
        },
      ),
    ),
  );

  const succeededIds: string[] = [];
  const goneIds: string[] = [];
  let failed = 0;

  results.forEach((result, index) => {
    const subscription = subscriptions[index];
    if (!subscription) {
      return;
    }

    if (result.status === 'fulfilled') {
      succeededIds.push(subscription.id);
      return;
    }

    const statusCode = getErrorStatusCode(result.reason);
    if (statusCode === 404 || statusCode === 410) {
      goneIds.push(subscription.id);
    } else {
      failed += 1;
    }
  });

  if (goneIds.length > 0) {
    try {
      await supabase.from('push_subscriptions').delete().in('id', goneIds);
    } catch {
      // Nunca interrompe o fluxo principal por falha ao limpar inscrições expiradas.
    }
  }

  if (succeededIds.length > 0) {
    try {
      await supabase
        .from('push_subscriptions')
        .update({ last_used_at: new Date().toISOString() })
        .in('id', succeededIds);
    } catch {
      // Melhor esforço ao registrar último uso.
    }
  }

  return {
    attempted: subscriptions.length,
    sent: succeededIds.length,
    removed: goneIds.length,
    failed,
  };
}

export async function sendPushToMembers({
  supabase,
  memberIds,
  payload,
}: SendPushToMembersInput): Promise<PushDispatchSummary> {
  if (!isVapidConfigured()) {
    return {
      attempted: 0,
      sent: 0,
      removed: 0,
      failed: 0,
      skippedReason: 'VAPID_NOT_CONFIGURED',
    };
  }

  if (memberIds.length === 0) {
    return { attempted: 0, sent: 0, removed: 0, failed: 0 };
  }

  try {
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .in('member_id', memberIds);

    if (error || !data) {
      return {
        attempted: 0,
        sent: 0,
        removed: 0,
        failed: 0,
        skippedReason: 'SUBSCRIPTION_QUERY_ERROR',
      };
    }

    return await dispatchToSubscriptions(
      supabase,
      data as PushSubscriptionRow[],
      payload,
    );
  } catch {
    return {
      attempted: 0,
      sent: 0,
      removed: 0,
      failed: 0,
      skippedReason: 'PUSH_DISPATCH_ERROR',
    };
  }
}

export async function sendPushToMemberTest({
  supabase,
  memberId,
  payload,
}: SendPushToMemberTestInput): Promise<SendPushToMemberTestResult> {
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('member_id', memberId);

  if (error) {
    throw new Error(`Erro ao consultar inscrições de push: ${error.message}`);
  }

  const subscriptions = (data ?? []) as PushSubscriptionRow[];
  if (subscriptions.length === 0) {
    return {
      hasSubscriptions: false,
      summary: { attempted: 0, sent: 0, removed: 0, failed: 0 },
    };
  }

  const summary = await dispatchToSubscriptions(
    supabase,
    subscriptions,
    payload,
  );

  return {
    hasSubscriptions: true,
    summary,
  };
}

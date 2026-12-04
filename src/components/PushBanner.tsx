'use client';

import { useEffect, useState } from 'react';

import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import {
  ApiClientError,
  sendTestPush,
  subscribePush,
  unsubscribePush,
} from '@/lib/api-client';
import { detectPlatform, urlBase64ToUint8Array } from '@/lib/platform';
import {
  getStoredPushLinkedMemberId,
  getStoredPwaDismissed,
  setStoredPushLinkedMemberId,
  setStoredPwaDismissed,
} from '@/lib/session';
import type { Member, PlatformInfo } from '@/lib/types';

interface PushBannerProps {
  member: Member;
  vapidPublicKey: string | null;
}

interface MemberScopedMessage {
  memberId: string;
  text: string;
}

export function PushBanner({ member, vapidPublicKey }: PushBannerProps) {
  const [platform, setPlatform] = useState<PlatformInfo | null>(null);
  const [permission, setPermission] =
    useState<NotificationPermission>('default');
  const [hasBrowserSub, setHasBrowserSub] = useState(false);
  const [linkedMemberId, setLinkedMemberId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<MemberScopedMessage | null>(null);
  const [errorMessage, setErrorMessage] = useState<MemberScopedMessage | null>(
    null,
  );
  const [iosDismissed, setIosDismissed] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(false);

  const { canInstall, isInstalling, promptInstall } = useInstallPrompt();

  useEffect(() => {
    let active = true;

    async function inspectBrowserPush() {
      await Promise.resolve();
      if (!active) return;

      const detected = detectPlatform();
      setPlatform(detected);
      setIosDismissed(getStoredPwaDismissed());

      if (typeof Notification !== 'undefined') {
        setPermission(Notification.permission);
      }

      if (!detected.supportsPush) {
        setHasBrowserSub(false);
        setLinkedMemberId(null);
        return;
      }

      try {
        const reg =
          (await navigator.serviceWorker.getRegistration('/')) ??
          (await navigator.serviceWorker.ready);
        const sub = await reg.pushManager.getSubscription();
        if (active) {
          setHasBrowserSub(Boolean(sub));
          setLinkedMemberId(
            sub ? getStoredPushLinkedMemberId(sub.endpoint) : null,
          );
        }
      } catch {
        if (active) {
          setHasBrowserSub(false);
          setLinkedMemberId(null);
        }
      }
    }

    void inspectBrowserPush();

    return () => {
      active = false;
    };
  }, []);

  async function handleEnablePush() {
    if (!vapidPublicKey || loading) return;

    setLoading(true);
    setFeedback(null);
    setErrorMessage(null);

    try {
      if (typeof Notification === 'undefined') {
        throw new Error('Notificações não suportadas neste navegador.');
      }

      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== 'granted') {
        setErrorMessage({
          memberId: member.id,
          text: 'Permissão de notificação negada. Libere nas configurações do navegador.',
        });
        setLoading(false);
        return;
      }

      let reg = await navigator.serviceWorker.getRegistration('/');
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js');
      }
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const json = sub.toJSON();
      const endpoint = json.endpoint ?? sub.endpoint;
      const p256dh = json.keys?.p256dh ?? '';
      const auth = json.keys?.auth ?? '';

      if (!endpoint || !p256dh || !auth) {
        throw new Error('Assinatura push incompleta neste navegador.');
      }

      await subscribePush(member.id, {
        endpoint,
        keys: { p256dh, auth },
      });

      setStoredPushLinkedMemberId(endpoint, member.id);
      setHasBrowserSub(true);
      setLinkedMemberId(member.id);
      setFeedback({
        memberId: member.id,
        text: `Notificações ativadas para ${member.name}!`,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage({ memberId: member.id, text: error.message });
      } else if (error instanceof Error) {
        setErrorMessage({ memberId: member.id, text: error.message });
      } else {
        setErrorMessage({
          memberId: member.id,
          text: 'Erro ao ativar notificações push.',
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDisablePush() {
    if (loading) return;

    setLoading(true);
    setFeedback(null);
    setErrorMessage(null);

    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        try {
          await unsubscribePush(member.id, sub.endpoint);
        } catch {
          // Mesmo se já não existir no banco, remove no navegador
        }
        setStoredPushLinkedMemberId(sub.endpoint, null);
        await sub.unsubscribe();
      }
      setHasBrowserSub(false);
      setLinkedMemberId(null);
      setFeedback({
        memberId: member.id,
        text: 'Notificações desativadas neste aparelho.',
      });
    } catch {
      setErrorMessage({
        memberId: member.id,
        text: 'Não foi possível desativar as notificações.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleTestPush() {
    if (testing) return;
    setTesting(true);
    setFeedback(null);
    setErrorMessage(null);

    try {
      const summary = await sendTestPush(member.id);
      if (summary.sent > 0) {
        setFeedback({
          memberId: member.id,
          text: `Push de teste enviado (${summary.sent} dispositivo${summary.sent > 1 ? 's' : ''}).`,
        });
      } else if (summary.skippedReason) {
        setErrorMessage({ memberId: member.id, text: summary.skippedReason });
      } else {
        setErrorMessage({
          memberId: member.id,
          text: 'Nenhum dispositivo ativo encontrado para este membro. Clique em Ativar primeiro.',
        });
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage({ memberId: member.id, text: error.message });
      } else {
        setErrorMessage({
          memberId: member.id,
          text: 'Falha ao enviar push de teste.',
        });
      }
    } finally {
      setTesting(false);
    }
  }

  async function handleCopySafariLink() {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Ignorar se clipboard estiver indisponível
    }
  }

  if (!platform) {
    return null;
  }

  const visibleFeedback =
    feedback && feedback.memberId === member.id ? feedback.text : null;
  const visibleError =
    errorMessage && errorMessage.memberId === member.id
      ? errorMessage.text
      : null;

  // Mini-tutorial visual para iOS fora da Tela de Início
  if (platform.needsInstallForPush) {
    if (iosDismissed) {
      return (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setStoredPwaDismissed(false);
              setIosDismissed(false);
            }}
            className="min-h-[44px] rounded-full border border-[#FFE600]/30 bg-[#FFE600]/10 px-4 py-2 text-xs font-semibold text-[#FFE600] hover:bg-[#FFE600]/20"
          >
            📲 Como ativar push no iPhone
          </button>
        </div>
      );
    }

    return (
      <section className="rounded-3xl border border-[#FFE600]/35 bg-[#0c0e17]/90 p-4 backdrop-blur-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE600]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFE600]">
              iPhone / iPad
            </span>
            <h3 className="mt-1.5 text-sm font-black text-white">
              Instale o app para receber notificações
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setStoredPwaDismissed(true);
              setIosDismissed(true);
            }}
            className="min-h-[44px] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Ocultar
          </button>
        </div>

        {!platform.isSafari && (
          <div
            role="alert"
            className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-amber-400/45 bg-amber-500/15 p-3 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="leading-relaxed">
              <strong className="font-extrabold text-amber-300">
                ⚠️ Você não está no Safari.
              </strong>{' '}
              No iPhone/iPad, Chrome, Firefox e outros navegadores não permitem
              instalar o PWA com notificações push. Abra este link no{' '}
              <strong className="text-white">Safari</strong> primeiro.
            </p>
            <button
              type="button"
              onClick={() => void handleCopySafariLink()}
              className="min-h-[44px] shrink-0 rounded-xl border border-amber-300/40 bg-amber-400/20 px-3.5 py-2 text-xs font-extrabold text-amber-100 transition hover:bg-amber-400/30"
            >
              {copiedUrl ? 'Link copiado!' : 'Copiar link'}
            </button>
          </div>
        )}

        <ol className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-3">
          <li className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
            <span className="font-bold text-[#FFE600]">1. Safari:</span>{' '}
            {platform.isSafari
              ? 'você já está no Safari — siga os passos abaixo.'
              : 'copie o link acima e abra este site pelo navegador Safari.'}
          </li>
          <li className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
            <span className="font-bold text-[#FFE600]">2. Compartilhar:</span>{' '}
            toque no ícone de compartilhar (quadrado com seta pra cima).
          </li>
          <li className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
            <span className="font-bold text-[#FFE600]">
              3. Tela de Início:
            </span>{' '}
            toque em “Adicionar à Tela de Início” e abra por lá.
          </li>
        </ol>
      </section>
    );
  }

  const installBanner =
    canInstall && !platform.isStandalone && !installDismissed ? (
      <section className="rounded-3xl border border-[#FFE600]/35 bg-[#0c0e17]/90 p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE600]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFE600]">
              {platform.isAndroid ? 'Android App' : 'Instalar PWA'}
            </span>
            <h3 className="mt-1 text-sm font-extrabold text-white">
              Instale o Bat-Sinal TH na tela inicial
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Acesso em 1 toque como aplicativo e alertas mais confiáveis.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void promptInstall()}
              disabled={isInstalling}
              className="min-h-[56px] rounded-2xl bg-[#FFE600] px-4 py-3 text-xs font-extrabold text-[#05060a] transition hover:bg-[#fff04d] disabled:opacity-60"
            >
              {isInstalling ? 'Instalando...' : '📲 Instalar app'}
            </button>
            <button
              type="button"
              onClick={() => setInstallDismissed(true)}
              className="min-h-[56px] rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-xs font-semibold text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              Agora não
            </button>
          </div>
        </div>
      </section>
    ) : null;

  if (!vapidPublicKey || !platform.supportsPush) {
    return (
      <div className="space-y-3">
        {installBanner}
        <section className="rounded-2xl border border-white/10 bg-[#0c0e17]/75 px-4 py-3 text-xs text-slate-400">
          {!vapidPublicKey
            ? 'Notificações push aguardando configuração das chaves VAPID no servidor.'
            : 'Este navegador não suporta notificações Web Push.'}
        </section>
      </div>
    );
  }

  const isLinkedToCurrent = hasBrowserSub && linkedMemberId === member.id;

  return (
    <div className="space-y-3">
      {installBanner}

      <section className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base">{hasBrowserSub ? '🔔' : '🔕'}</span>
              <h3 className="text-sm font-extrabold text-white">
                {isLinkedToCurrent
                  ? `Push ativo para ${member.name}`
                  : hasBrowserSub
                    ? `Aparelho inscrito — vincule a ${member.name}`
                    : `Receber Bat-Sinal no aparelho (${member.name})`}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {permission === 'denied'
                ? 'As notificações estão bloqueadas nas permissões do navegador.'
                : hasBrowserSub
                  ? 'Você será avisado mesmo com o app fechado.'
                  : 'Ative para ser chamado na hora quando alguém acender o sinal.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(!hasBrowserSub || !isLinkedToCurrent) && (
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                disabled={loading || permission === 'denied'}
                className="min-h-[56px] rounded-2xl bg-[#FFE600] px-4 py-3 text-xs font-extrabold text-[#05060a] transition hover:bg-[#fff04d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading
                  ? 'Ativando...'
                  : hasBrowserSub
                    ? `Vincular a ${member.name}`
                    : 'Ativar Push'}
              </button>
            )}

            {hasBrowserSub && (
              <>
                <button
                  type="button"
                  onClick={() => void handleTestPush()}
                  disabled={testing || loading}
                  className="min-h-[56px] rounded-2xl border border-white/15 bg-white/5 px-3.5 py-3 text-xs font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
                >
                  {testing ? 'Enviando...' : 'Testar Push'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDisablePush()}
                  disabled={loading}
                  className="min-h-[56px] rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-xs font-bold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  Desativar
                </button>
              </>
            )}
          </div>
        </div>

        {visibleFeedback && (
          <p className="mt-2.5 text-xs font-semibold text-emerald-300">
            {visibleFeedback}
          </p>
        )}
        {visibleError && (
          <p className="mt-2.5 text-xs font-semibold text-rose-300">
            {visibleError}
          </p>
        )}
      </section>
    </div>
  );
}

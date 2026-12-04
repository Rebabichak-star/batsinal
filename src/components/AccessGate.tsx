'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { Searchlight } from '@/components/Searchlight';
import { ApiClientError, loginWithCode } from '@/lib/api-client';

interface AccessGateProps {
  sessionConfigured: boolean;
}

export function AccessGate({ sessionConfigured }: AccessGateProps) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [igniting, setIgniting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sessionConfigured || submitting || igniting) {
      return;
    }

    const trimmed = code.trim();
    if (!trimmed) {
      setErrorMessage('Digite o código secreto do grupo.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      await loginWithCode(trimmed);
      setIgniting(true);
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 420);
      });
      router.replace('/');
      router.refresh();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível validar o código. Tente novamente.');
      }
      setSubmitting(false);
    }
  }

  return (
    <>
      <Searchlight
        active={igniting}
        charging={!igniting && submitting}
        chargeProgress={submitting ? 0.65 : 0}
      />
      <main className="relative z-10 flex min-h-dvh w-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0c0e17]/90 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-8">
        {/* Emblema TH */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#FFE600] bg-[#FFE600]/15 shadow-[0_0_32px_rgba(255,230,0,0.35)]">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE600] text-[#05060a]">
              <span className="text-2xl font-black tracking-tighter">TH</span>
            </div>
          </div>

          <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#FFE600]/30 bg-[#FFE600]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#FFE600]">
            QG Privado
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            Bat-Sinal do Time Humilde
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Digite o código secreto do grupo para entrar no QG e receber os
            chamados.
          </p>
        </div>

        {!sessionConfigured ? (
          <div
            role="alert"
            className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <p className="font-bold text-amber-300">
              Configuração de servidor pendente
            </p>
            <p className="mt-1 leading-relaxed text-amber-100/90">
              A variável <code className="font-mono">SESSION_SECRET</code> ainda
              não foi definida no ambiente. Configure-a no{' '}
              <code className="font-mono">.env.local</code> ou na Vercel para
              liberar o acesso ao grupo.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="group-access-code"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Código de acesso
              </label>
              <div className="relative">
                <input
                  id="group-access-code"
                  type={showCode ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Digite o código do Time Humilde"
                  disabled={submitting}
                  className="w-full rounded-2xl border border-white/15 bg-[#05060a]/90 px-4 py-3.5 pr-20 text-base text-white placeholder:text-slate-500 focus:border-[#FFE600] focus:outline-none focus:ring-2 focus:ring-[#FFE600]/25 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((prev) => !prev)}
                  className="absolute right-2 top-1/2 min-h-[44px] -translate-y-1/2 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
                >
                  {showCode ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium text-rose-200"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || igniting}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFE600] px-5 py-3.5 text-base font-extrabold text-[#05060a] shadow-[0_0_28px_rgba(255,230,0,0.3)] transition hover:bg-[#fff04d] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {igniting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#05060a] border-t-transparent" />
                  Acendendo o QG...
                </>
              ) : submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#05060a] border-t-transparent" />
                  Verificando acesso...
                </>
              ) : (
                'Entrar no QG'
              )}
            </button>
          </form>
        )}
      </div>
    </main>
    </>
  );
}

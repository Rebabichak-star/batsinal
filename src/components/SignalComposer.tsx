'use client';

import { useState } from 'react';

import { CharacterSelector } from '@/components/CharacterSelector';
import { HoldToFireButton } from '@/components/HoldToFireButton';
import {
  SIGNAL_MESSAGE_MAX,
  SIGNAL_REASONS,
  SIGNAL_REASON_META,
} from '@/lib/constants';
import type { Character, Member, SignalReason } from '@/lib/types';

interface SignalComposerProps {
  selectedMember: Member;
  selectedCharacter: Character | null;
  memberCharacters: Character[];
  cooldownSeconds: number;
  soundEnabled: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSelectCharacter: (characterId: string) => void;
  onCreateCharacter: () => void;
  onEditCharacter: (character: Character) => void;
  onFireSignal: (input: {
    reason: SignalReason;
    message: string;
  }) => Promise<boolean>;
  onHoldStateChange?: (holding: boolean) => void;
  onHoldProgressChange?: (progress: number) => void;
}

export function SignalComposer({
  selectedMember,
  selectedCharacter,
  memberCharacters,
  cooldownSeconds,
  soundEnabled,
  isSubmitting,
  errorMessage,
  onSelectCharacter,
  onCreateCharacter,
  onEditCharacter,
  onFireSignal,
  onHoldStateChange,
  onHoldProgressChange,
}: SignalComposerProps) {
  const [reason, setReason] = useState<SignalReason>('jogar');
  const [message, setMessage] = useState('');

  const reasonMeta = SIGNAL_REASON_META[reason];

  async function handleTrigger() {
    const ok = await onFireSignal({
      reason,
      message: message.trim(),
    });
    if (ok) {
      setMessage('');
    }
  }

  return (
    <div className="space-y-4">
      <CharacterSelector
        characters={memberCharacters}
        selectedCharacterId={selectedCharacter?.id ?? null}
        onSelectCharacter={onSelectCharacter}
        onCreateNew={onCreateCharacter}
        onEditCharacter={onEditCharacter}
      />

      <section className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-white sm:text-lg">
              Acender o Bat-Sinal
            </h2>
            <p className="text-xs text-slate-400">
              Chamando como{' '}
              <span className="font-bold text-[#FFE600]">
                {selectedCharacter?.name ?? selectedMember.name}
              </span>
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
            Duração: 2h
          </span>
        </div>

        {/* Motivo do chamado */}
        <div className="mb-4">
          <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
            Qual é a boa?
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {SIGNAL_REASONS.map((key) => {
              const meta = SIGNAL_REASON_META[key];
              const isSelected = reason === key;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReason(key)}
                  disabled={isSubmitting}
                  className={`flex min-h-[56px] items-start gap-2.5 rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                    isSelected
                      ? 'border-[#FFE600] bg-[#FFE600]/14 shadow-[0_0_20px_rgba(255,230,0,0.16)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  <span className="text-xl leading-none">{meta.emoji}</span>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-extrabold ${
                        isSelected ? 'text-[#FFE600]' : 'text-white'
                      }`}
                    >
                      {meta.shortLabel}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                      {meta.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mensagem opcional */}
        <div className="mb-6">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="signal-message-input"
              className="text-xs font-bold uppercase tracking-wider text-slate-400"
            >
              Recado rápido (opcional)
            </label>
            <span className="text-[11px] tabular-nums text-slate-500">
              {message.length}/{SIGNAL_MESSAGE_MAX}
            </span>
          </div>
          <input
            id="signal-message-input"
            type="text"
            maxLength={SIGNAL_MESSAGE_MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ex.: Falta 1 pro squad / Barzinho às 21h"
            disabled={isSubmitting}
            className="w-full rounded-2xl border border-white/15 bg-[#05060a]/90 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#FFE600] focus:outline-none focus:ring-2 focus:ring-[#FFE600]/20"
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {!selectedCharacter ? (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-center text-sm text-amber-200">
            Crie ou selecione um personagem acima antes de acender o Bat-Sinal.
          </div>
        ) : (
          <HoldToFireButton
            disabled={!selectedCharacter}
            isSubmitting={isSubmitting}
            cooldownSeconds={cooldownSeconds}
            soundEnabled={soundEnabled}
            reasonEmoji={reasonMeta.emoji}
            reasonLabel={reasonMeta.label}
            onTrigger={handleTrigger}
            onHoldStateChange={onHoldStateChange}
            onHoldProgressChange={onHoldProgressChange}
          />
        )}
      </section>
    </div>
  );
}

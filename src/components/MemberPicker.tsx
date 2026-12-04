'use client';

import { getAvatarEmoji } from '@/lib/constants';
import type { Character, Member } from '@/lib/types';

interface MemberPickerProps {
  members: Member[];
  characters: Character[];
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
  isModal?: boolean;
  onClose?: () => void;
}

export function MemberPicker({
  members,
  characters,
  selectedMemberId,
  onSelectMember,
  isModal = false,
  onClose,
}: MemberPickerProps) {
  function getPrimaryCharacter(memberId: string): Character | undefined {
    return characters.find((c) => c.member_id === memberId);
  }

  const content = (
    <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0c0e17]/95 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFE600]/30 bg-[#FFE600]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FFE600]">
            Identidade no QG
          </span>
          <h2 className="mt-2 text-xl font-black tracking-tight text-white sm:text-2xl">
            Quem é você no Time Humilde?
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Escolha seu nome para acender o Bat-Sinal, responder chamados e
            receber notificações.
          </p>
        </div>

        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seleção de membro"
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            Fechar
          </button>
        )}
      </div>

      {members.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-center text-sm text-slate-400">
          Nenhum membro encontrado no banco de dados. Rode o{' '}
          <code className="font-mono text-slate-200">schema.sql</code> no
          Supabase para criar os 6 membros.
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3">
          {members.map((member) => {
            const isSelected = member.id === selectedMemberId;
            const previewChar = getPrimaryCharacter(member.id);

            return (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  onSelectMember(member.id);
                  onClose?.();
                }}
                className={`group flex flex-col items-start rounded-2xl border p-3.5 text-left transition active:scale-[0.98] ${
                  isSelected
                    ? 'border-[#FFE600] bg-[#FFE600]/12 shadow-[0_0_24px_rgba(255,230,0,0.18)]'
                    : 'border-white/10 bg-white/[0.03] hover:border-[#FFE600]/50 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#05060a]/80 text-xl ring-1 ring-white/10">
                    {previewChar ? getAvatarEmoji(previewChar.avatar) : '🦇'}
                  </span>
                  {isSelected && (
                    <span className="rounded-full bg-[#FFE600] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#05060a]">
                      Atual
                    </span>
                  )}
                </div>

                <span className="mt-3 text-base font-extrabold text-white group-hover:text-[#FFE600]">
                  {member.name}
                </span>
                <span className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                  {previewChar ? previewChar.name : 'Sem personagem'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Selecionar membro"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      >
        {content}
      </div>
    );
  }

  return (
    <div className="flex w-full items-center justify-center py-6">
      {content}
    </div>
  );
}

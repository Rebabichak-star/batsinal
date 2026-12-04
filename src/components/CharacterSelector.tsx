'use client';

import { getAvatarEmoji } from '@/lib/constants';
import type { Character } from '@/lib/types';

interface CharacterSelectorProps {
  characters: Character[];
  selectedCharacterId: string | null;
  onSelectCharacter: (characterId: string) => void;
  onCreateNew: () => void;
  onEditCharacter: (character: Character) => void;
}

export function CharacterSelector({
  characters,
  selectedCharacterId,
  onSelectCharacter,
  onCreateNew,
  onEditCharacter,
}: CharacterSelectorProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Seu personagem em cena
          </h3>
          <p className="text-xs text-slate-500">
            Aparece no Bat-Sinal, respostas e histórico.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#FFE600]/40 bg-[#FFE600]/10 px-3.5 py-2 text-xs font-bold text-[#FFE600] transition hover:bg-[#FFE600]/20 active:scale-[0.98]"
        >
          <span>+</span>
          <span>Novo</span>
        </button>
      </div>

      {characters.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center text-sm text-slate-400">
          Nenhum personagem cadastrado ainda.{' '}
          <button
            type="button"
            onClick={onCreateNew}
            className="font-bold text-[#FFE600] underline underline-offset-2"
          >
            Criar personagem
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {characters.map((character) => {
            const isSelected = character.id === selectedCharacterId;

            return (
              <div
                key={character.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                  isSelected
                    ? 'border-[#FFE600] bg-[#FFE600]/12 shadow-[0_0_20px_rgba(255,230,0,0.14)]'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCharacter(character.id)}
                  className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#05060a]/80 text-2xl ring-1 ring-white/10">
                    {getAvatarEmoji(character.avatar)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-white">
                        {character.name}
                      </span>
                      {isSelected && (
                        <span className="shrink-0 rounded-full bg-[#FFE600] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#05060a]">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-400">
                      {character.catchphrase || 'Sem frase de efeito'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onEditCharacter(character)}
                  aria-label={`Editar ${character.name}`}
                  className="min-h-[44px] shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  Editar
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

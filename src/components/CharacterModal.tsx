'use client';

import { useState, type FormEvent } from 'react';

import {
  ApiClientError,
  createCharacter,
  deleteCharacter,
  updateCharacter,
} from '@/lib/api-client';
import {
  AVATAR_OPTIONS,
  CHARACTER_CATCHPHRASE_MAX,
  CHARACTER_NAME_MAX,
} from '@/lib/constants';
import type { Character } from '@/lib/types';

interface CharacterModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  memberId: string;
  character: Character | null;
  canDelete: boolean;
  onClose: () => void;
  onSaved: (character: Character) => void;
  onDeleted: (deletedId: string) => void;
}

export function CharacterModal(props: CharacterModalProps) {
  if (!props.isOpen) {
    return null;
  }

  const formKey = `${props.mode}:${props.memberId}:${props.character?.id ?? 'new'}`;

  return <CharacterModalForm key={formKey} {...props} />;
}

function CharacterModalForm({
  mode,
  memberId,
  character,
  canDelete,
  onClose,
  onSaved,
  onDeleted,
}: CharacterModalProps) {
  const [name, setName] = useState(
    mode === 'edit' && character ? character.name : '',
  );
  const [avatar, setAvatar] = useState<number>(
    mode === 'edit' && character ? character.avatar : 7,
  );
  const [catchphrase, setCatchphrase] = useState(
    mode === 'edit' && character ? character.catchphrase : '',
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || deleting) return;

    const trimmedName = name.trim();
    const trimmedCatchphrase = catchphrase.trim();

    if (!trimmedName) {
      setErrorMessage('Informe o nome do personagem.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      if (mode === 'create') {
        const res = await createCharacter({
          memberId,
          name: trimmedName,
          avatar,
          catchphrase: trimmedCatchphrase,
        });
        onSaved(res.character);
      } else if (character) {
        const res = await updateCharacter(character.id, {
          memberId,
          name: trimmedName,
          avatar,
          catchphrase: trimmedCatchphrase,
        });
        onSaved(res.character);
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Erro ao salvar personagem. Tente novamente.');
      }
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (mode !== 'edit' || !character || !canDelete || saving || deleting) {
      return;
    }

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setErrorMessage(null);

    try {
      const res = await deleteCharacter(character.id, memberId);
      onDeleted(res.deletedId);
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível excluir o personagem.');
      }
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Criar personagem' : 'Editar personagem'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/15 bg-[#0c0e17] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black text-white sm:text-xl">
            {mode === 'create' ? 'Novo Personagem' : 'Editar Personagem'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || deleting}
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            Cancelar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Escolha de Avatar */}
          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-300">
              Avatar
            </span>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {AVATAR_OPTIONS.map((option) => {
                const selected = option.id === avatar;
                return (
                  <button
                    key={option.id}
                    type="button"
                    title={option.label}
                    aria-label={option.label}
                    onClick={() => setAvatar(option.id)}
                    className={`flex h-12 items-center justify-center rounded-xl border text-2xl transition active:scale-95 ${
                      selected
                        ? 'border-[#FFE600] bg-[#FFE600]/20 shadow-[0_0_16px_rgba(255,230,0,0.25)]'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    {option.emoji}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nome */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="character-name-input"
                className="text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                Nome do personagem
              </label>
              <span className="text-[11px] tabular-nums text-slate-500">
                {name.trim().length}/{CHARACTER_NAME_MAX}
              </span>
            </div>
            <input
              id="character-name-input"
              type="text"
              maxLength={CHARACTER_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Cavaleiro da Madrugada"
              disabled={saving || deleting}
              className="w-full rounded-2xl border border-white/15 bg-[#05060a] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#FFE600] focus:outline-none focus:ring-2 focus:ring-[#FFE600]/20"
            />
          </div>

          {/* Frase de efeito */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="character-catchphrase-input"
                className="text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                Frase de efeito (opcional)
              </label>
              <span className="text-[11px] tabular-nums text-slate-500">
                {catchphrase.trim().length}/{CHARACTER_CATCHPHRASE_MAX}
              </span>
            </div>
            <input
              id="character-catchphrase-input"
              type="text"
              maxLength={CHARACTER_CATCHPHRASE_MAX}
              value={catchphrase}
              onChange={(e) => setCatchphrase(e.target.value)}
              placeholder="Ex.: Só mais uma partida e eu juro que durmo."
              disabled={saving || deleting}
              className="w-full rounded-2xl border border-white/15 bg-[#05060a] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#FFE600] focus:outline-none focus:ring-2 focus:ring-[#FFE600]/20"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="submit"
              disabled={saving || deleting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FFE600] px-5 py-3.5 text-sm font-extrabold text-[#05060a] shadow-[0_0_24px_rgba(255,230,0,0.28)] transition hover:bg-[#fff04d] disabled:opacity-60"
            >
              {saving
                ? 'Salvando...'
                : mode === 'create'
                  ? 'Criar Personagem'
                  : 'Salvar Alterações'}
            </button>

            {mode === 'edit' && character && (
              <div className="pt-1">
                {canDelete ? (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={saving || deleting}
                    className={`w-full rounded-2xl border px-4 py-2.5 text-xs font-bold transition ${
                      confirmDelete
                        ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    }`}
                  >
                    {deleting
                      ? 'Excluindo...'
                      : confirmDelete
                        ? 'Confirmar exclusão definitiva'
                        : 'Excluir personagem'}
                  </button>
                ) : (
                  <p className="text-center text-xs text-slate-500">
                    Você precisa manter pelo menos 1 personagem ativo.
                  </p>
                )}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

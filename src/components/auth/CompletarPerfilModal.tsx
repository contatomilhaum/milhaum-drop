"use client";

import type { ProfileDetailDto } from "@/modules/auth/types";
import { ProfileForm } from "./ProfileForm";

interface CompletarPerfilModalProps {
  isOpen: boolean;
  initialProfile: ProfileDetailDto;
  reasonMessage?: string;
  onClose: () => void;
  onCompleted: (updated: ProfileDetailDto) => void;
}

export function CompletarPerfilModal({
  isOpen,
  initialProfile,
  reasonMessage,
  onClose,
  onCompleted,
}: CompletarPerfilModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="completar-perfil-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2
              id="completar-perfil-title"
              className="text-lg font-bold text-slate-900"
            >
              Complete seu perfil para continuar
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {reasonMessage ??
                "Para emitir pedidos junto aos fabricantes de dropshipping, precisamos do seu CPF, telefone, data de nascimento e endereço completo."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        <ProfileForm
          initialProfile={initialProfile}
          submitLabel="Salvar e continuar operação"
          onCancel={onClose}
          onSaved={onCompleted}
        />
      </div>
    </div>
  );
}

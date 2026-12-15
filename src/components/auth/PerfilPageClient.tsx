"use client";

import { useState } from "react";
import type { ProfileDetailDto } from "@/modules/auth/types";
import { ProfileForm } from "./ProfileForm";

interface PerfilPageClientProps {
  initialProfile: ProfileDetailDto;
}

export function PerfilPageClient({ initialProfile }: PerfilPageClientProps) {
  const [profile, setProfile] = useState(initialProfile);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-6 flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Meu Perfil e Dados Cadastrais
            </h1>
            <p className="text-sm text-slate-600">
              {profile.email} ·{" "}
              {profile.hasGoogle ? "Google vinculado" : "Acesso por e-mail/senha"}
            </p>
          </div>
          <span
            className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
              profile.profileCompleted
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {profile.profileCompleted ? "Perfil completo" : "Perfil incompleto"}
          </span>
        </div>

        <ProfileForm
          initialProfile={profile}
          submitLabel="Salvar alterações"
          onSaved={(updated) => setProfile(updated)}
        />
      </div>
    </div>
  );
}

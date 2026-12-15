"use client";

import { useState } from "react";
import type { ProfileDetailDto } from "@/modules/auth/types";

function formatCpfMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function formatZipMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return digits.replace(/(\d{5})(\d)/, "$1-$2");
}

function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 10) {
    return digits
      .replace(/(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }
  return digits
    .replace(/(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2");
}

interface ProfileFormProps {
  initialProfile: ProfileDetailDto;
  submitLabel: string;
  onSaved: (updated: ProfileDetailDto) => void;
  onCancel?: () => void;
}

export function ProfileForm({
  initialProfile,
  submitLabel,
  onSaved,
  onCancel,
}: ProfileFormProps) {
  const [name, setName] = useState(initialProfile.name);
  const [cpf, setCpf] = useState(
    initialProfile.cpf ? formatCpfMask(initialProfile.cpf) : ""
  );
  const [phone, setPhone] = useState(
    initialProfile.phone ? formatPhoneMask(initialProfile.phone) : ""
  );
  const [birthDate, setBirthDate] = useState(initialProfile.birthDate ?? "");
  const [zip, setZip] = useState(
    initialProfile.address.zip ? formatZipMask(initialProfile.address.zip) : ""
  );
  const [street, setStreet] = useState(initialProfile.address.street ?? "");
  const [number, setNumber] = useState(initialProfile.address.number ?? "");
  const [complement, setComplement] = useState(
    initialProfile.address.complement ?? ""
  );
  const [neighborhood, setNeighborhood] = useState(
    initialProfile.address.neighborhood ?? ""
  );
  const [city, setCity] = useState(initialProfile.address.city ?? "");
  const [stateUf, setStateUf] = useState(initialProfile.address.state ?? "");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{
    field?: string;
    message?: string;
  }>({});
  const [savedNotice, setSavedNotice] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setFieldError({});
    setSavedNotice(false);

    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          cpf,
          phone,
          birthDate,
          address: {
            zip,
            street,
            number,
            complement: complement || null,
            neighborhood,
            city,
            state: stateUf.toUpperCase(),
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        const msg =
          data?.error?.message ?? "Não foi possível salvar os dados do perfil.";
        if (data?.error?.field) {
          setFieldError({ field: data.error.field, message: msg });
        } else {
          setErrorMessage(msg);
        }
        return;
      }

      setSavedNotice(true);
      onSaved(data.profile as ProfileDetailDto);
    } catch {
      setErrorMessage("Erro de conexão ao salvar seu perfil.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {errorMessage}
        </div>
      ) : null}

      {savedNotice ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
        >
          Perfil atualizado e validado com sucesso.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="profile-name"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Nome completo *
          </label>
          <input
            id="profile-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
          {fieldError.field === "name" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="profile-cpf"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            CPF *
          </label>
          <input
            id="profile-cpf"
            type="text"
            inputMode="numeric"
            required
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => setCpf(formatCpfMask(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
          {fieldError.field === "cpf" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="profile-phone"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Telefone / WhatsApp *
          </label>
          <input
            id="profile-phone"
            type="tel"
            required
            placeholder="(11) 99999-9999"
            value={phone}
            onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
          {fieldError.field === "phone" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="profile-birthDate"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Data de nascimento *
          </label>
          <input
            id="profile-birthDate"
            type="date"
            required
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
          {fieldError.field === "birthDate" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="profile-zip"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            CEP *
          </label>
          <input
            id="profile-zip"
            type="text"
            inputMode="numeric"
            required
            placeholder="00000-000"
            value={zip}
            onChange={(e) => setZip(formatZipMask(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
          {fieldError.field === "address.zip" ? (
            <p className="mt-1 text-xs text-rose-600">{fieldError.message}</p>
          ) : null}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="profile-street"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Endereço (logradouro) *
          </label>
          <input
            id="profile-street"
            type="text"
            required
            placeholder="Rua, Avenida..."
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="profile-number"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Número *
          </label>
          <input
            id="profile-number"
            type="text"
            required
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="profile-complement"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Complemento
          </label>
          <input
            id="profile-complement"
            type="text"
            placeholder="Apto, bloco (opcional)"
            value={complement}
            onChange={(e) => setComplement(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="profile-neighborhood"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Bairro *
          </label>
          <input
            id="profile-neighborhood"
            type="text"
            required
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label
              htmlFor="profile-city"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Cidade *
            </label>
            <input
              id="profile-city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="profile-state"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              UF *
            </label>
            <input
              id="profile-state"
              type="text"
              required
              maxLength={2}
              placeholder="SP"
              value={stateUf}
              onChange={(e) => setStateUf(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
        ) : null}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Salvando..." : submitLabel}
        </button>
      </div>
    </form>
  );
}

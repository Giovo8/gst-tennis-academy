'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, User } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { SESSION_EXPIRED, toastError } from '@/lib/toast';
import { ROLE_LABELS, type UserRole } from '@/lib/roles';

export type UserProfile = {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  phone: string | null;
  date_of_birth: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  metadata: {
    birth_city?: string;
    fiscal_code?: string;
    address?: string;
    city?: string;
    province?: string;
    postal_code?: string;
    certificato_medico_url?: string;
    certificato_medico_scadenza?: string;
    tesserato?: string;
    tesserato_scadenza?: string;
    numero_tessera?: string;
  } | null;
};

const sectionCardClassName = 'bg-white rounded-lg border border-black/10 overflow-hidden h-full';
const sectionCardHeaderClassName = 'px-6 py-4 border-b border-black/10 bg-gray-50';

const formatOptionalDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('it-IT') : '-';

function InfoRow({
  label,
  children,
  last = false,
}: {
  label: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-8 ${
        last ? '' : 'pb-6 border-b border-gray-200'
      }`}
    >
      <label className="sm:w-48 text-sm text-secondary font-medium flex-shrink-0">{label}</label>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function InfoText({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-secondary font-semibold ${className}`}>{children}</p>;
}

function InfoCard({
  title,
  className = '',
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`${sectionCardClassName} ${className}`}>
      <div className={sectionCardHeaderClassName}>
        <h2 className="text-base sm:text-lg font-semibold text-secondary">{title}</h2>
      </div>
      <div className="px-6 py-6">
        <div className="space-y-6">{children}</div>
      </div>
    </div>
  );
}

async function getAccessToken() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error(SESSION_EXPIRED);
  return session.access_token;
}

type UserInfoTabProps = {
  user: UserProfile;
  arenaLevel: string | null;
  basePath: string;
};

/** Anagrafica, account, certificato/tessera e azioni (modifica, reset password, elimina). */
export default function UserInfoTab({ user, arenaLevel, basePath }: UserInfoTabProps) {
  const router = useRouter();
  const [deletingUser, setDeletingUser] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const metadata = user.metadata;

  async function handleResetPassword() {
    if (!confirm(`Sei sicuro di voler resettare la password di ${user.full_name || user.email}?`))
      return;
    setResettingPassword(true);
    try {
      const response = await fetch('/api/admin/users/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify({ email: user.email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossibile inviare l'email di reset.");
      toast.success('Email di reset inviata');
    } catch (err) {
      toastError(err, 'Invio non riuscito');
    } finally {
      setResettingPassword(false);
    }
  }

  async function handleDelete() {
    if (
      !confirm(
        `Sei sicuro di voler eliminare il profilo di ${
          user.full_name || user.email
        }? Questa azione è irreversibile.`,
      )
    )
      return;
    setDeletingUser(true);
    try {
      // Via API: elimina anche l'account Auth, non solo il profilo
      const response = await fetch(`/api/admin/users?userId=${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${await getAccessToken()}` },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Eliminazione non riuscita');
      }
      toast.success('Utente eliminato');
      router.push(`${basePath}/users`);
    } catch (err) {
      toastError(err, 'Eliminazione non riuscita');
      setDeletingUser(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-6">
        <div className={`${sectionCardClassName} flex flex-col order-2`}>
          <div className={sectionCardHeaderClassName}>
            <h2 className="text-base sm:text-lg font-semibold text-secondary">Avatar</h2>
          </div>
          <div className="flex flex-1 p-6">
            <div className="relative w-full rounded-xl bg-secondary/10 overflow-hidden flex-1 border border-black/10 lg:min-h-[360px]">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.full_name || 'Avatar'}
                  className="block w-full h-auto object-cover lg:absolute lg:inset-0 lg:h-full lg:w-full"
                />
              ) : (
                <div className="flex min-h-[260px] items-center justify-center lg:absolute lg:inset-0 lg:min-h-0">
                  <User className="h-40 w-40 text-secondary" />
                </div>
              )}
            </div>
          </div>
        </div>

        <InfoCard title="Informazioni Utente" className="order-1">
          <InfoRow label="Nome Completo">
            <InfoText>{user.full_name || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Data di Nascita">
            <InfoText>{formatOptionalDate(user.date_of_birth)}</InfoText>
          </InfoRow>
          <InfoRow label="Citta di Nascita">
            <InfoText>{metadata?.birth_city || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Indirizzo">
            <InfoText>{metadata?.address || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Citta / Provincia / CAP">
            <InfoText>
              {[metadata?.city, metadata?.province, metadata?.postal_code]
                .filter(Boolean)
                .join(', ') || '-'}
            </InfoText>
          </InfoRow>
          <InfoRow label="Codice Fiscale">
            <InfoText className="font-mono">{metadata?.fiscal_code || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Telefono">
            <InfoText>{user.phone || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Email" last>
            <InfoText className="break-all">{user.email}</InfoText>
          </InfoRow>
        </InfoCard>

        <InfoCard title="Informazioni Account" className="order-3">
          <InfoRow label="Data Registrazione">
            <InfoText>
              {new Date(user.created_at).toLocaleDateString('it-IT', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            </InfoText>
          </InfoRow>
          <InfoRow label="ID Utente">
            <InfoText className="break-all">{user.id}</InfoText>
          </InfoRow>
          <InfoRow label="Ruolo">
            <InfoText>{ROLE_LABELS[user.role]}</InfoText>
          </InfoRow>
          <InfoRow label="Rank Arena" last>
            <InfoText>{arenaLevel || '-'}</InfoText>
          </InfoRow>
        </InfoCard>

        <InfoCard title="Informazioni Corsi" className="order-4">
          <InfoRow label="Certificato Medico">
            {metadata?.certificato_medico_url ? (
              <a
                href={metadata.certificato_medico_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center h-12 px-4 text-sm font-medium text-white bg-secondary rounded-lg hover:bg-secondary/90 transition-all"
              >
                Visualizza PDF
              </a>
            ) : (
              <InfoText>-</InfoText>
            )}
          </InfoRow>
          <InfoRow label="Scadenza Certificato">
            <InfoText>{formatOptionalDate(metadata?.certificato_medico_scadenza)}</InfoText>
          </InfoRow>
          <InfoRow label="Tesserato">
            <InfoText>{metadata?.tesserato || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Numero Tessera">
            <InfoText>{metadata?.numero_tessera || '-'}</InfoText>
          </InfoRow>
          <InfoRow label="Scadenza Tesseramento" last>
            <InfoText>{formatOptionalDate(metadata?.tesserato_scadenza)}</InfoText>
          </InfoRow>
        </InfoCard>
      </div>

      {user.bio?.trim() ? (
        <div className={sectionCardClassName}>
          <div className={sectionCardHeaderClassName}>
            <h2 className="text-base sm:text-lg font-semibold text-secondary">Note</h2>
          </div>
          <div className="px-6 py-6">
            <p className="text-secondary whitespace-pre-wrap">{user.bio}</p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href={`${basePath}/users/modifica?id=${user.id}`}
          className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-6 py-3 text-white bg-secondary rounded-lg hover:bg-secondary/90 transition-all font-medium"
        >
          Modifica Profilo
        </Link>
        <button
          onClick={handleResetPassword}
          disabled={resettingPassword}
          className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-6 py-3 text-white bg-[#023b52] rounded-lg hover:bg-[#023b52]/90 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {resettingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Resetta Password
        </button>
        <button
          onClick={handleDelete}
          disabled={deletingUser}
          className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-6 py-3 text-white bg-[#022431] rounded-lg hover:bg-[#022431]/90 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {deletingUser ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Elimina
        </button>
      </div>
    </div>
  );
}

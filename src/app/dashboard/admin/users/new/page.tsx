'use client';

import { useState } from 'react';
import { ROLE_LABELS } from '@/lib/roles';
import { useRouter } from 'next/navigation';
import { Loader2, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { toastError } from '@/lib/toast';
import { normalizePhone } from '@/lib/utils/phone';

type NewUserPageProps = {
  basePath?: string;
};

export default function NewUserPage({ basePath = '/dashboard/admin' }: NewUserPageProps) {
  const router = useRouter();

  useEffect(() => {
    document.title = 'Crea Utente | GST Tennis Academy';
  }, []);

  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newUser, setNewUser] = useState({
    email: '',
    password: '',
    full_name: '',
    phone: '',
    date_of_birth: '',
    birth_city: '',
    fiscal_code: '',
    address: '',
    city: '',
    province: '',
    postal_code: '',
    arena_rank: 'Bronzo' as const,
    notes: '',
    role: 'atleta' as 'admin' | 'gestore' | 'maestro' | 'atleta',
  });

  const roleLabels = {
    admin: { label: ROLE_LABELS.admin, description: 'Accesso completo al sistema' },
    gestore: { label: ROLE_LABELS.gestore, description: 'Gestione operativa e prenotazioni' },
    maestro: { label: ROLE_LABELS.maestro, description: 'Gestione lezioni e allievi' },
    atleta: { label: ROLE_LABELS.atleta, description: 'Accesso base per utenti' },
  };

  // Validazione email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!newUser.email || !newUser.password || !newUser.full_name || !newUser.phone.trim()) {
      toast.warning('Compila i campi obbligatori');
      return;
    }

    if (!emailRegex.test(newUser.email)) {
      toast.warning('Email non valida');
      return;
    }

    const phone = normalizePhone(newUser.phone);
    if (!phone) {
      toast.warning('Telefono non valido');
      return;
    }

    if (newUser.password.length < 6) {
      toast.warning('Password troppo corta (min. 6)');
      return;
    }

    if (newUser.password !== confirmPassword) {
      toast.warning('Le password non coincidono');
      return;
    }

    setCreating(true);

    try {
      // Ottieni il token della sessione admin corrente
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error('Sessione scaduta. Effettua nuovamente il login.');

      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: newUser.email,
          password: newUser.password,
          full_name: newUser.full_name,
          role: newUser.role,
          phone,
          date_of_birth: newUser.date_of_birth,
          birth_city: newUser.birth_city,
          fiscal_code: newUser.fiscal_code,
          address: newUser.address,
          city: newUser.city,
          province: newUser.province,
          postal_code: newUser.postal_code,
          notes: newUser.notes,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Errore durante la creazione dell'utente");

      toast.success('Utente creato');
      router.push(`${basePath}/users`);
    } catch (error) {
      console.error('Error creating user:', error);
      toastError(error, 'Creazione non riuscita');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6 pt-3">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Informazioni Account */}
        <div className="page-card">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 rounded-t-xl">
            <h2 className="text-base sm:text-lg font-semibold text-secondary">
              Informazioni Account
            </h2>
          </div>

          <div className="space-y-0 p-4 sm:p-6">
            {/* Email */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Email
              </label>
              <div className="flex-1">
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="utente@esempio.com"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Password
              </label>
              <div className="flex-1">
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10 pr-12"
                    placeholder="Minimo 6 caratteri"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary/60 hover:text-secondary transition-colors p-1"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Conferma Password */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Conferma Password
              </label>
              <div className="flex-1">
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10 pr-12"
                    placeholder="Reinserisci la password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary/60 hover:text-secondary transition-colors p-1"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Informazioni Utente */}
        <div className="page-card">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 rounded-t-xl">
            <h2 className="text-base sm:text-lg font-semibold text-secondary">
              Informazioni Utente
            </h2>
          </div>

          <div className="space-y-0 p-4 sm:p-6">
            {/* Nome Completo */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Nome Completo
              </label>
              <div className="flex-1">
                <input
                  type="text"
                  value={newUser.full_name}
                  onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="Mario Rossi"
                  required
                />
              </div>
            </div>

            {/* Telefono */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Telefono
              </label>
              <div className="flex-1">
                <input
                  type="tel"
                  required
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="+39 123 456 7890"
                />
              </div>
            </div>

            {/* Data di nascita */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Data di Nascita
              </label>
              <div className="flex-1">
                <input
                  type="date"
                  value={newUser.date_of_birth}
                  onChange={(e) => setNewUser({ ...newUser, date_of_birth: e.target.value })}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                />
              </div>
            </div>

            {/* Città di Nascita */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Città di Nascita
              </label>
              <div className="flex-1">
                <input
                  type="text"
                  value={newUser.birth_city}
                  onChange={(e) => setNewUser({ ...newUser, birth_city: e.target.value })}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="Roma"
                />
              </div>
            </div>

            {/* Codice Fiscale */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Codice Fiscale
              </label>
              <div className="flex-1">
                <input
                  type="text"
                  value={newUser.fiscal_code}
                  onChange={(e) =>
                    setNewUser({ ...newUser, fiscal_code: e.target.value.toUpperCase() })
                  }
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10 uppercase"
                  placeholder="RSSMRA80A01H501U"
                  maxLength={16}
                />
              </div>
            </div>

            {/* Residenza - Indirizzo */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Indirizzo
              </label>
              <div className="flex-1">
                <input
                  type="text"
                  value={newUser.address}
                  onChange={(e) => setNewUser({ ...newUser, address: e.target.value })}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="Via Roma, 123"
                />
              </div>
            </div>

            {/* Residenza - Città, Provincia, CAP */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Città / Provincia / CAP
              </label>
              <div className="flex-1 flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={newUser.city}
                  onChange={(e) => setNewUser({ ...newUser, city: e.target.value })}
                  className="flex-1 px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="Milano"
                />
                <input
                  type="text"
                  value={newUser.province}
                  onChange={(e) =>
                    setNewUser({ ...newUser, province: e.target.value.toUpperCase() })
                  }
                  className="w-full sm:w-20 px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10 uppercase text-center"
                  placeholder="MI"
                  maxLength={2}
                />
                <input
                  type="text"
                  value={newUser.postal_code}
                  onChange={(e) => setNewUser({ ...newUser, postal_code: e.target.value })}
                  className="w-full sm:w-28 px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
                  placeholder="20100"
                  maxLength={5}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Informazioni Piattaforma */}
        <div className="page-card">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 rounded-t-xl">
            <h2 className="text-base sm:text-lg font-semibold text-secondary">
              Informazioni Piattaforma
            </h2>
          </div>

          <div className="space-y-0 p-4 sm:p-6">
            {/* Ruolo */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pb-6 border-b border-gray-200">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Ruolo
              </label>
              <div className="flex-1">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                  {Object.entries(roleLabels).map(([role, info]) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() =>
                        setNewUser({
                          ...newUser,
                          role: role as 'admin' | 'gestore' | 'maestro' | 'atleta',
                        })
                      }
                      className={`w-full px-4 py-2 text-sm text-center rounded-lg border transition-all ${
                        newUser.role === role
                          ? 'bg-secondary text-white border-secondary'
                          : 'bg-white text-secondary border-gray-300 hover:border-secondary'
                      }`}
                    >
                      {info.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Note */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-8 pt-6">
              <label className="sm:w-48 sm:pt-2.5 text-sm text-secondary font-medium flex-shrink-0">
                Note
              </label>
              <div className="flex-1">
                <textarea
                  value={newUser.notes}
                  onChange={(e) => setNewUser({ ...newUser, notes: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white text-secondary placeholder:text-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10 resize-none"
                  placeholder="Informazioni aggiuntive, problemi di salute, preferenze..."
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="w-full px-6 py-3 text-sm font-medium text-white bg-secondary rounded-lg hover:bg-secondary/90 transition-all flex items-center justify-center disabled:opacity-50"
        >
          {creating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creazione in corso...
            </>
          ) : (
            'Crea Utente'
          )}
        </button>
      </form>
    </div>
  );
}

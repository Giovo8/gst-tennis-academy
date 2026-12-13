'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2, Plus, Search, X } from 'lucide-react';
import BookingListCard from '@/components/bookings/BookingListCard';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import { EmptyActivity } from '@/components/users/profile/ActivityListRow';
import { TOURNAMENT_BOOKING_TYPE } from '@/lib/bookings/tournamentBookings';
import type { BookingScope } from '@/lib/bookings/bookingStatus';
import {
  bookingMatchesSearch,
  loadBookingDisplayNames,
  splitBookingsByScope,
  type BookingDisplayNames,
  type UserBooking,
  type UserBookingRole,
} from '@/lib/users/userActivity';
import { toastError } from '@/lib/toast';

const PAGE_SIZE = 20;

const SCOPES: { value: BookingScope; label: string; empty: string }[] = [
  { value: 'attive', label: 'In programma', empty: 'Nessuna prenotazione in programma' },
  { value: 'storico', label: 'Storico', empty: 'Nessuna prenotazione passata' },
  { value: 'annullate', label: 'Annullate', empty: 'Nessuna prenotazione annullata' },
];

const ROLE_LABELS: Record<UserBookingRole, string | null> = {
  maestro: 'Maestro',
  partecipante: 'Partecipante',
  prenotante: null,
};

type UserBookingsTabProps = {
  userId: string;
  /** null mentre le prenotazioni si caricano */
  bookings: UserBooking[] | null;
  scope: BookingScope;
  onScopeChange: (scope: BookingScope) => void;
  /** La nuova prenotazione dall'admin elenca solo gli atleti */
  canCreateBooking: boolean;
};

export default function UserBookingsTab({
  userId,
  bookings,
  scope: requestedScope,
  onScopeChange,
  canCreateBooking,
}: UserBookingsTabProps) {
  const [limits, setLimits] = useState<Record<BookingScope, number>>({
    attive: PAGE_SIZE,
    storico: PAGE_SIZE,
    annullate: PAGE_SIZE,
  });
  const [names, setNames] = useState<BookingDisplayNames>({});
  const [search, setSearch] = useState('');
  const searching = search.trim().length > 0;

  const groups = useMemo(() => (bookings ? splitBookingsByScope(bookings) : null), [bookings]);
  // Vista richiesta vuota (es. "In programma" predefinita senza prenotazioni future):
  // si apre la prima con prenotazioni, così un filtro vuoto non compare
  const scope =
    groups && groups[requestedScope].length === 0
      ? SCOPES.find((s) => groups[s.value].length > 0)?.value ?? requestedScope
      : requestedScope;
  // Un filtro senza prenotazioni non si mostra (salvo quello aperto)
  const scopeTabs = SCOPES.filter((s) => s.value === scope || groups?.[s.value].length !== 0).map(
    (s) => ({ key: s.value, label: s.label }),
  );
  const scopeList = groups?.[scope] ?? [];
  // Durante una ricerca servono i nomi di tutta la vista, non solo della pagina mostrata
  const missing = (searching ? scopeList : scopeList.slice(0, limits[scope])).filter(
    (b) => !names[b.id],
  );
  const list = searching
    ? scopeList.filter((b) => names[b.id] && bookingMatchesSearch(b, names[b.id], search))
    : scopeList;
  const visible = list.slice(0, limits[scope]);
  const missingKey = missing.map((b) => b.id).join(',');

  // Nomi di partecipanti e maestro solo per le prenotazioni mostrate (o cercate)
  useEffect(() => {
    if (missing.length === 0) return;
    let cancelled = false;
    loadBookingDisplayNames(missing)
      .then((loaded) => {
        if (!cancelled) setNames((prev) => ({ ...prev, ...loaded }));
      })
      .catch((error) => {
        toastError(error, 'Caricamento non riuscito');
        // Mostra comunque le card, senza nomi
        if (!cancelled) {
          const fallback: BookingDisplayNames = {};
          for (const b of missing) fallback[b.id] = { title: 'N/A', coachName: null };
          setNames((prev) => ({ ...prev, ...fallback }));
        }
      });
    return () => {
      cancelled = true;
    };
    // missingKey riassume `missing`: evita di ripartire a ogni render
  }, [missingKey]);

  const ready = visible.filter((b) => names[b.id]);

  return (
    <div className="space-y-4">
      {canCreateBooking ? (
        <Link
          href={`/dashboard/admin/bookings/new?user=${userId}`}
          className="w-full px-4 py-3 text-sm font-semibold text-white bg-secondary rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="h-4 w-4" />
          <span>Nuova Prenotazione</span>
        </Link>
      ) : null}

      {scopeTabs.length > 1 && (
        <SegmentedTabs tabs={scopeTabs} activeTab={scope} onChange={onScopeChange} />
      )}

      {groups ? (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-secondary/40" />
          <input
            type="text"
            placeholder="Cerca per nome, maestro, campo, tipo o data..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full pl-10 pr-10 rounded-lg bg-white border border-black/10 text-secondary placeholder-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-secondary/50 hover:text-secondary"
              aria-label="Cancella ricerca"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ) : null}

      {!groups ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-secondary" />
        </div>
      ) : searching && missing.length > 0 ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-secondary" />
        </div>
      ) : list.length === 0 ? (
        <EmptyActivity>
          {searching
            ? 'Nessuna prenotazione trovata'
            : SCOPES.find((s) => s.value === scope)?.empty}
        </EmptyActivity>
      ) : (
        <div className="space-y-2">
          {ready.map((booking) => (
            <BookingListCard
              key={booking.id}
              href={`/dashboard/admin/bookings/${booking.id}`}
              booking={booking}
              title={names[booking.id].title}
              // Nella scheda del maestro stesso il suo nome è superfluo: basta l'etichetta "Maestro"
              coachName={booking.role === 'maestro' ? null : names[booking.id].coachName}
              // Per i tornei basta "Torneo": il ruolo (partecipante) è sottinteso
              roleLabel={
                booking.type === TOURNAMENT_BOOKING_TYPE ? null : ROLE_LABELS[booking.role]
              }
              showTypeLabel={booking.role !== 'maestro'}
            />
          ))}

          {missing.length > 0 ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-secondary" />
            </div>
          ) : list.length > visible.length ? (
            <button
              type="button"
              onClick={() => setLimits((prev) => ({ ...prev, [scope]: prev[scope] + PAGE_SIZE }))}
              className="w-full h-11 rounded-lg bg-secondary text-sm font-semibold text-white hover:opacity-90 transition-opacity"
            >
              Mostra altre
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

/**
 * Stato di una prenotazione (`bookings.status`) letto allo stesso modo da tutte
 * le pagine: lista prenotazioni admin, dashboard e scheda utente.
 */

/** Stati che contano come prenotazione annullata (anche se in attesa di conferma). */
const CANCELLED_STATUSES = ['cancelled', 'cancellation_requested'];

/** Stati di una prenotazione andata a buon fine. */
const SUCCESSFUL_STATUSES = ['confirmed', 'completed', 'confirmed_by_coach'];

export function isCancelledBooking(status: string | null | undefined): boolean {
  return CANCELLED_STATUSES.includes(status ?? '');
}

export function isSuccessfulBooking(status: string | null | undefined): boolean {
  return SUCCESSFUL_STATUSES.includes(status ?? '');
}

/** Gruppi della scheda utente: in programma, svolte, annullate. */
export type BookingScope = 'attive' | 'storico' | 'annullate';

/**
 * Gruppo di una prenotazione: annullata vince su tutto; poi in programma se non è
 * ancora finita; altrimenti storico (le passate mai confermate restano nello
 * storico, come nel filtro "Tutte" della lista prenotazioni).
 */
export function getBookingScope(
  booking: { status: string | null; end_time: string },
  now: Date = new Date(),
): BookingScope {
  if (isCancelledBooking(booking.status)) return 'annullate';
  return new Date(booking.end_time) >= now ? 'attive' : 'storico';
}

/** Etichetta breve del tipo di prenotazione, come nella lista prenotazioni admin. */
export function getBookingTypeLabel(booking: { type: string; notes?: string | null }): string {
  if (booking.type === 'lezione_privata') return 'Lezione Priv.';
  if (booking.type === 'lezione_gruppo') return 'Lezione Gruppo';
  if (booking.type === 'torneo') return 'Torneo';
  if (isArenaBooking(booking)) return 'Arena';
  return 'Campo';
}

/** Etichetta estesa del tipo di prenotazione nella lista degli orari occupati (form sfida Arena). */
export function getOccupiedSlotLabel(entry: { type?: string | null; isBlock?: boolean }): string {
  if (entry.isBlock) return 'Blocco Campo';
  if (entry.type === 'lezione_privata') return 'Lezione Privata';
  if (entry.type === 'lezione_gruppo') return 'Lezione Gruppo';
  if (entry.type === 'arena') return 'Match Arena';
  return 'Prenotazione Campo';
}

export function isArenaBooking(booking: { type: string; notes?: string | null }): boolean {
  return booking.type === 'arena' || !!booking.notes?.toLowerCase().includes('sfida arena');
}

/** Fascia oraria `hh:mm - hh:mm` di una voce della timeline campi (prenotazione, blocco o corso). */
export function formatEntryTimeRange(entry: { start_time: string; end_time: string }): string {
  const start = new Date(entry.start_time).toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const end = new Date(entry.end_time).toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${start} - ${end}`;
}

/** Stato leggibile di una voce della timeline campi. */
export function getEntryStatusLabel(entry: {
  status?: string | null;
  isBlock?: boolean;
  isCourse?: boolean;
}): string {
  if (entry.isBlock) return 'Campo bloccato';
  if (entry.isCourse) return 'Corso';
  if (entry.status === 'confirmed') return 'Confermata';
  if (entry.status === 'pending') return 'In attesa';
  if (entry.status === 'cancelled') return 'Annullata';
  return entry.status;
}

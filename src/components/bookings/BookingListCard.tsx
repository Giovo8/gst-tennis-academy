import Link from 'next/link';
import {
  TOURNAMENT_BOOKING_BACKGROUND,
  TOURNAMENT_BOOKING_TYPE,
} from '@/lib/bookings/tournamentBookings';
import {
  getBookingTypeLabel,
  isArenaBooking,
  isCancelledBooking,
} from '@/lib/bookings/bookingStatus';

type BookingListCardProps = {
  href: string;
  booking: {
    start_time: string;
    end_time: string;
    status: string;
    type: string;
    court: string;
    notes?: string | null;
  };
  /** Riga principale (nome dell'atleta o dei partecipanti) */
  title: string;
  /** Maestro della lezione, mostrato dopo il campo */
  coachName?: string | null;
  /** Testo aggiunto all'etichetta del tipo (es. "Maestro") */
  roleLabel?: string | null;
  /** Mostra il tipo (es. "Lezione priv.") prima del ruolo; su mobile resta solo il ruolo */
  showTypeLabel?: boolean;
};

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

/** Colore della card: grigio se passata o annullata, altrimenti per tipo (blu brand). */
function getCardBackground(booking: BookingListCardProps['booking']): string {
  if (isCancelledBooking(booking.status) || new Date(booking.end_time) < new Date()) {
    return '#9ca3af';
  }
  if (booking.type === 'lezione_privata' || booking.type === 'lezione_gruppo') return '#023047';
  if (booking.type === TOURNAMENT_BOOKING_TYPE) return TOURNAMENT_BOOKING_BACKGROUND;
  if (isArenaBooking(booking)) return '#023b52';
  return 'var(--secondary)';
}

/** Riga di una prenotazione nelle liste (box data, orario · campo · maestro, tipo). */
export default function BookingListCard({
  href,
  booking,
  title,
  coachName,
  roleLabel,
  showTypeLabel = true,
}: BookingListCardProps) {
  const start = new Date(booking.start_time);
  const isLesson = booking.type === 'lezione_privata' || booking.type === 'lezione_gruppo';

  return (
    <Link
      href={href}
      className="block rounded-lg hover:opacity-95 transition-opacity"
      style={{ background: getCardBackground(booking) }}
    >
      <div className="flex items-center gap-4 py-3 px-3">
        <div className="flex flex-col items-center justify-center bg-white/10 rounded-lg w-11 py-1.5 flex-shrink-0">
          <span className="text-[10px] uppercase font-bold text-white/70 leading-none">
            {start.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '')}
          </span>
          <span className="text-lg font-bold text-white leading-none mt-0.5 tabular-nums">
            {start.getDate()}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white text-sm truncate">{title}</p>
          <p className="text-xs text-white/70 mt-0.5">
            {formatTime(booking.start_time)}–{formatTime(booking.end_time)} · {booking.court}
            {isLesson && coachName ? <span> · {coachName}</span> : null}
          </p>
        </div>

        <span className="text-[10px] font-semibold text-white/70 flex-shrink-0 uppercase tracking-wide">
          {showTypeLabel ? (
            <>
              <span className="hidden sm:inline">
                {getBookingTypeLabel(booking)}
                {roleLabel ? ` · ${roleLabel}` : ''}
              </span>
              {roleLabel ? <span className="sm:hidden">{roleLabel}</span> : null}
            </>
          ) : (
            roleLabel
          )}
        </span>
      </div>
    </Link>
  );
}

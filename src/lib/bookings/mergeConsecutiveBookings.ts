type MergeableBooking = {
  court: string;
  user_id: string;
  coach_id: string | null;
  type: string;
  status: string;
  start_time: string;
  end_time: string;
};

/**
 * Unisce le prenotazioni consecutive (fine dell'una = inizio dell'altra) dello
 * stesso campo, tipo, maestro, stato e partecipanti: una partita di 2 ore salvata
 * in due slot diventa una riga sola, con l'id del primo slot. `identityKey`
 * identifica i partecipanti (di default il prenotante).
 */
export function mergeConsecutiveBookings<T extends MergeableBooking>(
  bookings: T[],
  identityKey: (booking: T) => string = (booking) => booking.user_id,
): T[] {
  if (bookings.length === 0) return [];

  const sorted = [...bookings].sort((a, b) => {
    const courtCompare = a.court.localeCompare(b.court);
    if (courtCompare !== 0) return courtCompare;
    const userCompare = a.user_id.localeCompare(b.user_id);
    if (userCompare !== 0) return userCompare;
    return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
  });

  const merged: T[] = [];
  let current = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i];
    const mergeable =
      identityKey(current) === identityKey(next) &&
      current.court === next.court &&
      current.type === next.type &&
      current.coach_id === next.coach_id &&
      current.status === next.status &&
      new Date(current.end_time).getTime() === new Date(next.start_time).getTime();

    if (mergeable) {
      current = { ...current, end_time: next.end_time };
    } else {
      merged.push(current);
      current = next;
    }
  }

  merged.push(current);
  return merged;
}

/**
 * @jest-environment node
 *
 * Test per la ricerca utenti e i calcoli della scheda utente (admin/gestore).
 */

jest.mock('@/lib/supabase/client', () => ({ supabase: {} }));

import { buildUserSearchFilter } from '@/lib/users/searchUsers';
import {
  getBookingScope,
  getBookingTypeLabel,
  isCancelledBooking,
  isSuccessfulBooking,
} from '@/lib/bookings/bookingStatus';
import { mergeConsecutiveBookings } from '@/lib/bookings/mergeConsecutiveBookings';
import {
  bookingMatchesSearch,
  computeBookingStats,
  mergeUserBookings,
  splitBookingsByScope,
  summarizeCourse,
} from '@/lib/users/userActivity';

const USER = 'user-1';
const NOW = new Date('2026-12-13T12:00:00Z');

function booking(overrides: Partial<Parameters<typeof mergeUserBookings>[1][number]> = {}) {
  return {
    id: 'b1',
    court: 'Campo 1',
    user_id: USER,
    coach_id: null,
    start_time: '2026-12-10T10:00:00Z',
    end_time: '2026-12-10T11:00:00Z',
    status: 'confirmed',
    type: 'campo',
    notes: null,
    ...overrides,
  };
}

describe('buildUserSearchFilter', () => {
  it('ignora termini troppo corti', () => {
    expect(buildUserSearchFilter('')).toBeNull();
    expect(buildUserSearchFilter(' a ')).toBeNull();
  });

  it('cerca nome, email, codice fiscale e telefono', () => {
    const filter = buildUserSearchFilter('Rossi');
    expect(filter).toContain('full_name.ilike.*Rossi*');
    expect(filter).toContain('email.ilike.*Rossi*');
    expect(filter).toContain('metadata->>fiscal_code.ilike.*Rossi*');
    expect(filter).toContain('phone.ilike.*Rossi*');
  });

  it('toglie i caratteri riservati di PostgREST', () => {
    const filter = buildUserSearchFilter('ros,si)(*%"');
    expect(filter).toContain('full_name.ilike.*ros si*');
    expect(filter!.split(',')).toHaveLength(4);
  });

  it('cerca il telefono senza spazi', () => {
    expect(buildUserSearchFilter('347 123 45')).toContain('phone.ilike.*34712345*');
  });
});

describe('stato prenotazione', () => {
  it('riconosce annullate e riuscite', () => {
    expect(isCancelledBooking('cancellation_requested')).toBe(true);
    expect(isCancelledBooking('confirmed')).toBe(false);
    expect(isSuccessfulBooking('confirmed_by_coach')).toBe(true);
    expect(isSuccessfulBooking('pending')).toBe(false);
  });

  it('divide in programma, storico e annullate', () => {
    expect(getBookingScope({ status: 'pending', end_time: '2026-12-14T10:00:00Z' }, NOW)).toBe(
      'attive',
    );
    expect(getBookingScope({ status: 'confirmed', end_time: '2026-12-01T10:00:00Z' }, NOW)).toBe(
      'storico',
    );
    expect(getBookingScope({ status: 'cancelled', end_time: '2026-12-20T10:00:00Z' }, NOW)).toBe(
      'annullate',
    );
  });

  it('etichetta il tipo come la lista admin', () => {
    expect(getBookingTypeLabel({ type: 'lezione_privata' })).toBe('Lezione Priv.');
    expect(getBookingTypeLabel({ type: 'campo', notes: 'Sfida Arena #3' })).toBe('Arena');
    expect(getBookingTypeLabel({ type: 'campo' })).toBe('Campo');
  });
});

describe('mergeConsecutiveBookings', () => {
  it('unisce slot consecutivi dello stesso gruppo', () => {
    const merged = mergeConsecutiveBookings([
      booking({ id: 'a', start_time: '2026-12-10T10:00:00Z', end_time: '2026-12-10T11:00:00Z' }),
      booking({ id: 'b', start_time: '2026-12-10T11:00:00Z', end_time: '2026-12-10T12:00:00Z' }),
      booking({ id: 'c', start_time: '2026-12-10T13:00:00Z', end_time: '2026-12-10T14:00:00Z' }),
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ id: 'a', end_time: '2026-12-10T12:00:00Z' });
  });

  it('non unisce campi o stati diversi', () => {
    const merged = mergeConsecutiveBookings([
      booking({ id: 'a' }),
      booking({ id: 'b', court: 'Campo 2', start_time: '2026-12-10T11:00:00Z' }),
      booking({ id: 'c', status: 'cancelled', start_time: '2026-12-10T11:00:00Z' }),
    ]);
    expect(merged).toHaveLength(3);
  });
});

describe('mergeUserBookings', () => {
  it('assegna il ruolo e toglie i doppioni', () => {
    const own = [
      booking({ id: 'own' }),
      booking({
        id: 'coach',
        user_id: 'other',
        coach_id: USER,
        type: 'lezione_privata',
        start_time: '2026-12-11T10:00:00Z',
        end_time: '2026-12-11T11:00:00Z',
      }),
    ];
    const participated = [
      booking({ id: 'own' }),
      booking({
        id: 'guest',
        user_id: 'other',
        start_time: '2026-12-12T10:00:00Z',
        end_time: '2026-12-12T11:00:00Z',
      }),
    ];
    const roles = Object.fromEntries(
      mergeUserBookings(USER, own, participated).map((b) => [b.id, b.role]),
    );
    expect(roles).toEqual({ own: 'prenotante', coach: 'maestro', guest: 'partecipante' });
  });
});

describe('prenotazioni create per altri', () => {
  it("non include quelle in cui l'utente non è partecipante né maestro", () => {
    expect(mergeUserBookings(USER, [booking({ id: 'for-others' })], [])).toEqual([]);
  });
});

describe('splitBookingsByScope e computeBookingStats', () => {
  const owned = [
    booking({
      id: 'past-1',
      start_time: '2026-12-01T10:00:00Z',
      end_time: '2026-12-01T11:30:00Z',
    }),
    booking({
      id: 'past-2',
      type: 'lezione_privata',
      start_time: '2026-12-05T10:00:00Z',
      end_time: '2026-12-05T11:00:00Z',
    }),
    booking({
      id: 'next',
      start_time: '2026-12-20T10:00:00Z',
      end_time: '2026-12-20T11:00:00Z',
    }),
    booking({
      id: 'soon',
      start_time: '2026-12-14T10:00:00Z',
      end_time: '2026-12-14T11:00:00Z',
    }),
    booking({
      id: 'cancelled',
      status: 'cancelled',
      start_time: '2026-12-15T10:00:00Z',
      end_time: '2026-12-15T11:00:00Z',
    }),
    // 30 novembre 23:30 UTC = 1 dicembre 00:30 in Italia: conta nel mese in corso
    booking({
      id: 'night',
      start_time: '2026-11-30T23:30:00Z',
      end_time: '2026-11-30T23:45:00Z',
    }),
    booking({
      id: 'november',
      start_time: '2026-11-20T10:00:00Z',
      end_time: '2026-11-20T11:00:00Z',
    }),
  ];
  const bookings = mergeUserBookings(USER, owned, owned);

  it('ordina le attive dalla più vicina e lo storico dalla più recente', () => {
    const groups = splitBookingsByScope(bookings, NOW);
    expect(groups.attive.map((b) => b.id)).toEqual(['soon', 'next']);
    expect(groups.storico.map((b) => b.id)).toEqual(['past-2', 'past-1', 'night', 'november']);
    expect(groups.annullate.map((b) => b.id)).toEqual(['cancelled']);
  });

  it('calcola il riepilogo numerico', () => {
    expect(computeBookingStats(bookings, NOW)).toEqual({
      total: 6,
      active: 2,
      thisMonth: 5,
      lessons: 1,
      lastActivity: { id: 'past-2', start_time: '2026-12-05T10:00:00Z' },
    });
  });
});

describe('summarizeCourse', () => {
  it('conta lezioni passate, presenze, assenze e prossima lezione', () => {
    const summary = summarizeCourse(
      {
        id: 'c1',
        name: 'Corso Junior',
        instructor_name: 'Mario',
        start_date: '2026-12-01',
        end_date: '2026-12-31',
        schedule_days: ['mar', 'gio'],
        cancelled_dates: ['2026-12-08'],
        extra_dates: null,
      },
      120,
      { '2026-12-01': true, '2026-12-03': false, '2026-12-10': true },
      '2026-12-13',
    );
    // mar 1, gio 3, (mar 8 annullata), gio 10 → 3 lezioni passate
    expect(summary).toMatchObject({
      pastLessons: 3,
      present: 2,
      absent: 1,
      nextLesson: '2026-12-15',
      fee: 120,
    });
  });
});

describe('bookingMatchesSearch', () => {
  const b = {
    ...booking({ type: 'lezione_privata', court: 'Campo 3' }),
    role: 'partecipante' as const,
  };
  const names = { title: 'Mario Rossi, Luca Bianchi', coachName: 'Anna Verdi' };

  it('senza testo mostra tutto', () => {
    expect(bookingMatchesSearch(b, names, '  ')).toBe(true);
  });

  it('cerca in nomi, maestro, campo e tipo senza distinguere maiuscole', () => {
    expect(bookingMatchesSearch(b, names, 'bianchi')).toBe(true);
    expect(bookingMatchesSearch(b, names, 'ANNA')).toBe(true);
    expect(bookingMatchesSearch(b, names, 'campo 3')).toBe(true);
    expect(bookingMatchesSearch(b, names, 'lezione priv')).toBe(true);
    expect(bookingMatchesSearch(b, names, 'giulia')).toBe(false);
  });

  it('cerca per data in più formati', () => {
    expect(bookingMatchesSearch(b, names, '2026-12-10')).toBe(true);
    expect(bookingMatchesSearch(b, names, '10/12')).toBe(true);
    expect(bookingMatchesSearch(b, names, '10 dic')).toBe(true);
  });
});

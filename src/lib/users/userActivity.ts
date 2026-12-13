import { supabase } from '@/lib/supabase/client';
import {
  getBookingScope,
  getBookingTypeLabel,
  isCancelledBooking,
  type BookingScope,
} from '@/lib/bookings/bookingStatus';
import { mergeConsecutiveBookings } from '@/lib/bookings/mergeConsecutiveBookings';
import { computeLessonDates } from '@/lib/courses/schedule';

/**
 * Attività di un utente per la scheda admin/gestore (`/dashboard/admin/users/[id]`):
 * prenotazioni (come prenotante, partecipante o maestro), corsi, tornei, video.
 * Letture dal browser: le RLS danno a admin e gestore la visibilità completa.
 */

// ── Prenotazioni ────────────────────────────────────────────────────────────

/** Ruolo dell'utente nella prenotazione; se ne ha più d'uno vale il primo in quest'ordine. */
export type UserBookingRole = 'maestro' | 'prenotante' | 'partecipante';

type BookingRow = {
  id: string;
  court: string;
  user_id: string;
  coach_id: string | null;
  start_time: string;
  end_time: string;
  status: string;
  type: string;
  notes: string | null;
};

export type UserBooking = BookingRow & { role: UserBookingRole };

const BOOKING_COLUMNS = 'id, court, user_id, coach_id, start_time, end_time, status, type, notes';
/** Righe massime restituite da PostgREST per richiesta */
const PAGE_SIZE = 1000;

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

/**
 * Unisce le prenotazioni in cui l'utente è maestro con quelle in cui compare tra i
 * partecipanti (anche se è il prenotante), senza doppioni, e unisce gli slot consecutivi.
 * Le prenotazioni create dall'utente per altri non vengono incluse.
 */
export function mergeUserBookings(
  userId: string,
  ownOrCoached: BookingRow[],
  asParticipant: BookingRow[],
): UserBooking[] {
  const byId = new Map<string, UserBooking>();
  const participantIds = new Set(asParticipant.map((b) => b.id));
  for (const booking of [...ownOrCoached, ...asParticipant]) {
    if (byId.has(booking.id)) continue;
    // Chi ha solo creato la prenotazione (senza esserne maestro o partecipante) non la vede né la conta.
    if (booking.coach_id !== userId && !participantIds.has(booking.id)) continue;
    const role: UserBookingRole =
      booking.coach_id === userId
        ? 'maestro'
        : booking.user_id === userId
        ? 'prenotante'
        : 'partecipante';
    byId.set(booking.id, { ...booking, role });
  }
  return mergeConsecutiveBookings([...byId.values()], (b) => `${b.user_id}|${b.role}`);
}

/** Tutte le prenotazioni dell'utente (colonne essenziali, senza nomi). */
export async function loadUserBookings(userId: string): Promise<UserBooking[]> {
  const [ownOrCoached, participations] = await Promise.all([
    fetchAllPages<BookingRow>((from, to) =>
      supabase
        .from('bookings')
        .select(BOOKING_COLUMNS)
        .or(`user_id.eq.${userId},coach_id.eq.${userId}`)
        .order('start_time', { ascending: false })
        .range(from, to),
    ),
    fetchAllPages<{ bookings: BookingRow | BookingRow[] | null }>((from, to) =>
      supabase
        .from('booking_participants')
        .select(`bookings(${BOOKING_COLUMNS})`)
        .eq('user_id', userId)
        .order('id')
        .range(from, to),
    ),
  ]);

  const asParticipant = participations
    .flatMap((p) => (Array.isArray(p.bookings) ? p.bookings : p.bookings ? [p.bookings] : []))
    .filter(Boolean);

  return mergeUserBookings(userId, ownOrCoached, asParticipant);
}

/** Prenotazioni divise per gruppo: in programma dalla più vicina, le altre dalla più recente. */
export function splitBookingsByScope(
  bookings: UserBooking[],
  now: Date = new Date(),
): Record<BookingScope, UserBooking[]> {
  const groups: Record<BookingScope, UserBooking[]> = { attive: [], storico: [], annullate: [] };
  for (const booking of bookings) groups[getBookingScope(booking, now)].push(booking);

  const byStart = (a: UserBooking, b: UserBooking) =>
    new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
  groups.attive.sort(byStart);
  groups.storico.sort((a, b) => byStart(b, a));
  groups.annullate.sort((a, b) => byStart(b, a));
  return groups;
}

export type UserBookingStats = {
  /** Prenotazioni non annullate */
  total: number;
  active: number;
  /** Prenotazioni non annullate del mese in corso (ora italiana), passate e future */
  thisMonth: number;
  /** Lezioni (private e di gruppo) non annullate */
  lessons: number;
  /** Ultima prenotazione svolta */
  lastActivity: { id: string; start_time: string } | null;
};

/** Anno e mese ("aaaa-mm") di un istante in ora italiana. */
const romeMonth = (date: Date) =>
  date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }).slice(0, 7);

export function computeBookingStats(
  bookings: UserBooking[],
  now: Date = new Date(),
): UserBookingStats {
  const { attive, storico } = splitBookingsByScope(bookings, now);
  const notCancelled = bookings.filter((b) => !isCancelledBooking(b.status));
  const currentMonth = romeMonth(now);
  const last = storico[0];

  return {
    total: notCancelled.length,
    active: attive.length,
    thisMonth: notCancelled.filter((b) => romeMonth(new Date(b.start_time)) === currentMonth)
      .length,
    lessons: notCancelled.filter((b) => b.type === 'lezione_privata' || b.type === 'lezione_gruppo')
      .length,
    lastActivity: last ? { id: last.id, start_time: last.start_time } : null,
  };
}

/** Nomi da mostrare nelle card: partecipanti (o prenotante) e maestro, per id prenotazione. */
export type BookingDisplayNames = Record<string, { title: string; coachName: string | null }>;

/** Prenotazioni per richiesta: gli id finiscono nell'URL di PostgREST */
const NAMES_CHUNK = 100;

/**
 * Nomi per le prenotazioni indicate: quelle visibili (una pagina di "Mostra altre" alla
 * volta) o, durante una ricerca, tutte quelle della vista.
 */
export async function loadBookingDisplayNames(
  bookings: UserBooking[],
): Promise<BookingDisplayNames> {
  if (bookings.length === 0) return {};
  if (bookings.length > NAMES_CHUNK) {
    const chunks: UserBooking[][] = [];
    for (let i = 0; i < bookings.length; i += NAMES_CHUNK) {
      chunks.push(bookings.slice(i, i + NAMES_CHUNK));
    }
    const results = await Promise.all(chunks.map(loadBookingDisplayNames));
    return Object.assign({}, ...results);
  }
  const ids = bookings.map((b) => b.id);
  const profileIds = [
    ...new Set(bookings.flatMap((b) => [b.user_id, b.coach_id]).filter(Boolean) as string[]),
  ];

  const [
    { data: participants, error: participantsError },
    { data: profiles, error: profilesError },
  ] = await Promise.all([
    supabase
      .from('booking_participants')
      .select('booking_id, full_name, order_index')
      .in('booking_id', ids)
      .order('order_index', { ascending: true }),
    supabase.from('profiles').select('id, full_name').in('id', profileIds),
  ]);
  if (participantsError) throw participantsError;
  if (profilesError) throw profilesError;

  const profileName = new Map<string, string | null>(
    (profiles ?? []).map((p) => [p.id as string, p.full_name as string | null]),
  );
  const result: BookingDisplayNames = {};
  for (const booking of bookings) {
    const names = (participants ?? [])
      .filter((p) => p.booking_id === booking.id)
      .map((p) => (p.full_name as string | null)?.trim())
      .filter((name): name is string => Boolean(name));
    result[booking.id] = {
      title: names.length > 0 ? names.join(', ') : profileName.get(booking.user_id) || 'N/A',
      coachName: booking.coach_id ? profileName.get(booking.coach_id) ?? null : null,
    };
  }
  return result;
}

/**
 * La prenotazione corrisponde alla ricerca? Cerca in nomi (prenotante/partecipanti e
 * maestro), campo, tipo e data (aaaa-mm-gg, gg/mm/aaaa, gg/mm, "12 dic").
 */
export function bookingMatchesSearch(
  booking: UserBooking,
  names: BookingDisplayNames[string] | undefined,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const start = new Date(booking.start_time);
  const searchable = [
    names?.title,
    names?.coachName,
    booking.court,
    getBookingTypeLabel(booking),
    start.toLocaleDateString('sv-SE'),
    start.toLocaleDateString('it-IT'),
    start.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }),
    start.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', ''),
  ]
    .filter(Boolean)
    .join(' | ')
    .toLowerCase();
  return searchable.includes(q);
}

// ── Corsi ───────────────────────────────────────────────────────────────────

export type UserCourse = {
  id: string;
  name: string;
  instructorName: string | null;
  fee: number | null;
  startDate: string | null;
  endDate: string | null;
  /** Lezioni del calendario già passate (oggi escluso) */
  pastLessons: number;
  totalLessons: number;
  present: number;
  absent: number;
  /** Prima lezione da oggi in poi (YYYY-MM-DD) */
  nextLesson: string | null;
};

type CourseRow = {
  id: string;
  name: string;
  instructor_name: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule_days: string[] | null;
  cancelled_dates: string[] | null;
  extra_dates: string[] | null;
};

/** Riepilogo di un corso per l'utente: lezioni svolte, presenze, prossima lezione. */
export function summarizeCourse(
  course: CourseRow,
  fee: number | null,
  attendance: Record<string, boolean>,
  today: string,
): UserCourse {
  const lessonDays = computeLessonDates(course, { includeExtra: true }).map(
    (d) => d.toISOString().split('T')[0],
  );
  const past = lessonDays.filter((d) => d < today);
  return {
    id: course.id,
    name: course.name,
    instructorName: course.instructor_name,
    fee,
    startDate: course.start_date,
    endDate: course.end_date,
    pastLessons: past.length,
    totalLessons: lessonDays.length,
    present: past.filter((d) => attendance[d] === true).length,
    absent: past.filter((d) => attendance[d] === false).length,
    nextLesson: lessonDays.find((d) => d >= today) ?? null,
  };
}

export async function loadUserCourses(userId: string, today: string): Promise<UserCourse[]> {
  const [{ data: enrollments, error }, { data: attendance, error: attendanceError }] =
    await Promise.all([
      supabase
        .from('course_enrollments')
        .select(
          'fee, courses(id, name, instructor_name, start_date, end_date, schedule_days, cancelled_dates, extra_dates)',
        )
        .eq('user_id', userId),
      supabase
        .from('lesson_attendance')
        .select('course_id, lesson_date, present')
        .eq('user_id', userId),
    ]);
  if (error) throw error;
  if (attendanceError) throw attendanceError;

  const attendanceByCourse = new Map<string, Record<string, boolean>>();
  for (const row of attendance ?? []) {
    const map = attendanceByCourse.get(row.course_id) ?? {};
    map[row.lesson_date] = row.present;
    attendanceByCourse.set(row.course_id, map);
  }

  return (enrollments ?? [])
    .flatMap((e) => {
      const course = (Array.isArray(e.courses) ? e.courses[0] : e.courses) as CourseRow | null;
      if (!course) return [];
      const fee = e.fee != null ? Number(e.fee) : null;
      return [summarizeCourse(course, fee, attendanceByCourse.get(course.id) ?? {}, today)];
    })
    .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''));
}

// ── Tornei e Arena ──────────────────────────────────────────────────────────

export type UserTournament = {
  id: string;
  title: string;
  status: string | null;
  startDate: string | null;
};

export async function loadUserTournaments(userId: string): Promise<UserTournament[]> {
  const { data, error } = await supabase
    .from('tournament_participants')
    .select('tournaments(id, title, status, start_date)')
    .eq('user_id', userId);
  if (error) throw error;

  return (data ?? [])
    .flatMap((row) => {
      const t = Array.isArray(row.tournaments) ? row.tournaments[0] : row.tournaments;
      return t ? [{ id: t.id, title: t.title, status: t.status, startDate: t.start_date }] : [];
    })
    .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''));
}

export type UserArenaStats = {
  level: string | null;
  points: number;
  wins: number;
  losses: number;
  total_matches: number;
};

export type UserArenaChallenge = {
  id: string;
  status: string;
  challenger_id: string;
  opponent_id: string;
  winner_id: string | null;
  score: string | null;
  scheduled_date: string | null;
  created_at: string;
  challenger?: { full_name: string } | null;
  opponent?: { full_name: string } | null;
  booking?: { start_time: string } | null;
};

export type CompetitionsData = {
  tournaments: UserTournament[];
  arena: { stats: UserArenaStats | null; challenges: UserArenaChallenge[] };
};

export const EMPTY_COMPETITIONS: CompetitionsData = {
  tournaments: [],
  arena: { stats: null, challenges: [] },
};

export async function loadUserArena(
  userId: string,
): Promise<{ stats: UserArenaStats | null; challenges: UserArenaChallenge[] }> {
  const [{ data: stats, error }, response] = await Promise.all([
    supabase
      .from('arena_stats')
      .select('level, points, wins, losses, total_matches')
      .eq('user_id', userId)
      .maybeSingle(),
    fetch(`/api/arena/challenges?user_id=${encodeURIComponent(userId)}`),
  ]);
  if (error) throw error;
  if (!response.ok) throw new Error('Caricamento sfide non riuscito');
  const body = (await response.json()) as { challenges?: UserArenaChallenge[] };
  return { stats: stats as UserArenaStats | null, challenges: body.challenges ?? [] };
}

// ── Video ───────────────────────────────────────────────────────────────────

export type UserVideo = {
  id: string;
  title: string;
  category: string | null;
  assignedAt: string | null;
};

export async function loadUserVideos(userId: string): Promise<UserVideo[]> {
  const { data, error } = await supabase
    .from('video_assignments')
    .select('assigned_at, video_lessons(id, title, category)')
    .eq('user_id', userId)
    .order('assigned_at', { ascending: false });
  if (error) throw error;

  return (data ?? []).flatMap((row) => {
    const v = Array.isArray(row.video_lessons) ? row.video_lessons[0] : row.video_lessons;
    return v
      ? [
          {
            id: v.id,
            title: v.title,
            category: v.category ?? null,
            assignedAt: row.assigned_at,
          },
        ]
      : [];
  });
}

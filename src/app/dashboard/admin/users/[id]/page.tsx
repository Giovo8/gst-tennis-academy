'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2, AlertCircle, User, Crown, Dumbbell, Home } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { toastError } from '@/lib/toast';
import type { BookingScope } from '@/lib/bookings/bookingStatus';
import { localDateStr } from '@/lib/courses/schedule';
import {
  EMPTY_COMPETITIONS,
  computeBookingStats,
  loadUserArena,
  loadUserBookings,
  loadUserCourses,
  loadUserTournaments,
  loadUserVideos,
  type UserBooking,
  type UserCourse,
  type UserVideo,
  type CompetitionsData,
} from '@/lib/users/userActivity';
import { useActivityData } from '@/components/users/profile/useActivityData';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import UserStatsRow from '@/components/users/profile/UserStatsRow';
import UserInfoTab, { type UserProfile } from '@/components/users/profile/UserInfoTab';
import UserBookingsTab from '@/components/users/profile/UserBookingsTab';
import UserCoursesTab from '@/components/users/profile/UserCoursesTab';
import UserCompetitionsTab from '@/components/users/profile/UserCompetitionsTab';
import UserVideosTab from '@/components/users/profile/UserVideosTab';

const TABS = [
  { key: 'profilo', label: 'Profilo' },
  { key: 'prenotazioni', label: 'Prenotazioni' },
  { key: 'corsi', label: 'Corsi' },
  { key: 'competizioni', label: 'Tornei e Arena' },
  { key: 'video', label: 'Video' },
] as const;

type TabValue = (typeof TABS)[number]['key'];

type ExtraActivity = {
  courses: UserCourse[];
  competitions: CompetitionsData;
  videos: UserVideo[];
};

const EMPTY_EXTRA: ExtraActivity = { courses: [], competitions: EMPTY_COMPETITIONS, videos: [] };

const BOOKING_SCOPES: BookingScope[] = ['attive', 'storico', 'annullate'];

const ROLE_HEADER = {
  admin: { icon: Crown, bgColor: '#023047' },
  gestore: { icon: Home, bgColor: '#023047' },
  maestro: { icon: Dumbbell, bgColor: '#05384c' },
  atleta: { icon: User, bgColor: 'var(--secondary)' },
};

type UserProfilePageProps = {
  basePath?: string;
};

function UserProfileContent({ basePath = '/dashboard/admin' }: UserProfilePageProps) {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const userId = params.id as string;

  const [user, setUser] = useState<UserProfile | null>(null);
  const [arenaLevel, setArenaLevel] = useState<string | null>(null);
  const [bookings, setBookings] = useState<UserBooking[] | null>(null);
  // Corsi, tornei/Arena e video: caricati subito per sapere quali tab mostrare
  const extra = useActivityData<ExtraActivity>(
    async () => {
      const [courses, tournaments, arena, videos] = await Promise.all([
        loadUserCourses(userId, localDateStr(new Date())),
        loadUserTournaments(userId),
        loadUserArena(userId),
        loadUserVideos(userId),
      ]);
      return { courses, competitions: { tournaments, arena }, videos };
    },
    EMPTY_EXTRA,
    userId,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Tab e vista prenotazioni nell'URL: tornando indietro da un dettaglio si riapre la stessa
  const tabParam = searchParams.get('tab');
  const tab: TabValue = TABS.some((t) => t.key === tabParam) ? (tabParam as TabValue) : 'profilo';
  const scopeParam = searchParams.get('vista') as BookingScope | null;
  const scope: BookingScope =
    scopeParam && BOOKING_SCOPES.includes(scopeParam) ? scopeParam : 'attive';

  // Le tab già aperte restano montate (nascoste) per non ricaricarle a ogni cambio
  const [visitedTabs, setVisitedTabs] = useState<Set<TabValue>>(() => new Set([tab]));
  if (!visitedTabs.has(tab)) setVisitedTabs(new Set(visitedTabs).add(tab));

  const updateUrl = (next: { tab?: TabValue; vista?: BookingScope }) => {
    const query = new URLSearchParams(searchParams.toString());
    if (next.tab) query.set('tab', next.tab);
    if (next.vista) query.set('vista', next.vista);
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  };

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    async function load() {
      const [profileResult, arenaResult] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('arena_stats').select('level').eq('user_id', userId).maybeSingle(),
      ]);
      if (cancelled) return;
      if (profileResult.error || !profileResult.data) {
        setError('Utente non trovato');
      } else {
        setUser(profileResult.data as UserProfile);
        setArenaLevel(arenaResult.data?.level ?? null);
        document.title = `${profileResult.data.full_name || 'Utente'} | GST Tennis Academy`;
      }
      setLoading(false);
    }

    void load();
    loadUserBookings(userId)
      .then((result) => {
        if (!cancelled) setBookings(result);
      })
      .catch((err) => {
        toastError(err, 'Prenotazioni non caricate');
        if (!cancelled) setBookings([]);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-secondary" />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="space-y-6 pt-3">
        <div className="rounded-lg border border-black/10 bg-secondary/5 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-secondary flex-shrink-0 mt-0.5" />
          <p className="text-sm font-semibold text-secondary">{error || 'Utente non trovato'}</p>
        </div>
      </div>
    );
  }

  // Una tab senza dati non viene mostrata (finché non si sa, solo Profilo e quella aperta)
  const arenaStats = extra?.competitions.arena.stats;
  const hasData: Record<TabValue, boolean | null> = {
    profilo: true,
    prenotazioni: bookings ? bookings.length > 0 : null,
    corsi: extra ? extra.courses.length > 0 : null,
    competizioni: extra
      ? extra.competitions.tournaments.length > 0 ||
        extra.competitions.arena.challenges.length > 0 ||
        (arenaStats?.total_matches ?? 0) > 0
      : null,
    video: extra ? extra.videos.length > 0 : null,
  };
  const visibleTabs = TABS.filter((t) => hasData[t.key] ?? t.key === tab);
  const activeTab: TabValue = visibleTabs.some((t) => t.key === tab) ? tab : 'profilo';

  const header = ROLE_HEADER[user.role];
  const RoleIcon = header.icon;

  return (
    <div className="space-y-6 pt-3">
      <h1 className="text-4xl font-bold text-secondary">Profilo Utente</h1>

      <div
        className="rounded-lg border border-black/10 p-6"
        style={{ backgroundColor: header.bgColor }}
      >
        <div className="flex items-center gap-6">
          <RoleIcon className="h-8 w-8 text-white flex-shrink-0" strokeWidth={2.5} />
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-bold text-white truncate">
              {user.full_name || 'Nome non impostato'}
            </h2>
          </div>
        </div>
      </div>

      <UserStatsRow
        stats={bookings ? computeBookingStats(bookings) : null}
        coursesCount={extra ? extra.courses.length : null}
        onOpen={(target) => updateUrl(target)}
      />

      {visibleTabs.length > 1 && (
        <SegmentedTabs
          tabs={visibleTabs}
          activeTab={activeTab}
          onChange={(next) => updateUrl({ tab: next })}
        />
      )}

      <div className={activeTab === 'profilo' ? '' : 'hidden'}>
        <UserInfoTab user={user} arenaLevel={arenaLevel} basePath={basePath} />
      </div>
      {hasData[activeTab] === null ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-secondary" />
        </div>
      ) : null}
      {visitedTabs.has('prenotazioni') && hasData.prenotazioni ? (
        <div className={activeTab === 'prenotazioni' ? '' : 'hidden'}>
          <UserBookingsTab
            userId={userId}
            bookings={bookings}
            scope={scope}
            onScopeChange={(vista) => updateUrl({ vista })}
            canCreateBooking={user.role === 'atleta'}
          />
        </div>
      ) : null}
      {visitedTabs.has('corsi') && extra ? (
        <div className={activeTab === 'corsi' ? '' : 'hidden'}>
          <UserCoursesTab userId={userId} courses={extra.courses} />
        </div>
      ) : null}
      {visitedTabs.has('competizioni') && extra ? (
        <div className={activeTab === 'competizioni' ? '' : 'hidden'}>
          <UserCompetitionsTab userId={userId} data={extra.competitions} />
        </div>
      ) : null}
      {visitedTabs.has('video') && extra ? (
        <div className={activeTab === 'video' ? '' : 'hidden'}>
          <UserVideosTab videos={extra.videos} />
        </div>
      ) : null}
    </div>
  );
}

export default function UserProfilePage(props: UserProfilePageProps) {
  const { id } = useParams();
  // key: aprendo un altro utente dalla ricerca lo stato riparte da zero
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-secondary" />
        </div>
      }
    >
      <UserProfileContent key={String(id)} {...props} />
    </Suspense>
  );
}

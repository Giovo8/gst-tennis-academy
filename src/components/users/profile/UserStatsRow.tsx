import Link from 'next/link';
import type { BookingScope } from '@/lib/bookings/bookingStatus';
import type { UserBookingStats } from '@/lib/users/userActivity';

/** Dove porta un riquadro: una tab della scheda (con la vista prenotazioni) o una pagina */
export type StatsTarget = { tab: 'prenotazioni'; vista?: BookingScope } | { tab: 'corsi' };

type Tile = {
  label: string;
  value: string | number;
  /** Assente (o valore 0): riquadro non cliccabile */
  target?: StatsTarget;
  href?: string;
};

const TILE_CLASS = 'block w-full rounded-lg bg-secondary p-3.5 text-left text-white';

/** Riepilogo numerico in cima alla scheda utente; ogni riquadro apre la tab collegata. */
export default function UserStatsRow({
  stats,
  coursesCount,
  onOpen,
}: {
  stats: UserBookingStats | null;
  /** null finché i corsi non sono caricati */
  coursesCount: number | null;
  onOpen: (target: StatsTarget) => void;
}) {
  const tiles: Tile[] = [
    {
      label: 'Prenotazioni',
      value: stats?.total ?? '–',
      target: { tab: 'prenotazioni', vista: 'storico' },
    },
    {
      label: 'In programma',
      value: stats?.active ?? '–',
      target: { tab: 'prenotazioni', vista: 'attive' },
    },
    { label: 'Questo mese', value: stats?.thisMonth ?? '–', target: { tab: 'prenotazioni' } },
    {
      label: 'Lezioni',
      value: stats?.lessons ?? '–',
      target: { tab: 'prenotazioni', vista: 'storico' },
    },
    { label: 'Corsi', value: coursesCount ?? '–', target: { tab: 'corsi' } },
    {
      label: 'Ultima attività',
      value: stats?.lastActivity
        ? new Date(stats.lastActivity.start_time).toLocaleDateString('it-IT', {
            day: 'numeric',
            month: 'short',
            year: '2-digit',
          })
        : '–',
      href: stats?.lastActivity ? `/dashboard/admin/bookings/${stats.lastActivity.id}` : undefined,
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      {tiles.map((tile) => {
        const content = (
          <>
            <p className="text-2xl font-bold leading-none tabular-nums">{tile.value}</p>
            <p className="mt-2 text-xs font-medium leading-none text-white/70">{tile.label}</p>
          </>
        );
        // Con valore 0 (o non ancora caricato) la tab di destinazione è nascosta
        const clickable = typeof tile.value === 'number' && tile.value > 0;

        if (tile.href) {
          return (
            <Link
              key={tile.label}
              href={tile.href}
              className={`${TILE_CLASS} hover:bg-secondary/90 transition-colors`}
            >
              {content}
            </Link>
          );
        }
        if (tile.target && clickable) {
          const target = tile.target;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => onOpen(target)}
              className={`${TILE_CLASS} hover:bg-secondary/90 transition-colors`}
            >
              {content}
            </button>
          );
        }
        return (
          <div key={tile.label} className={TILE_CLASS}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

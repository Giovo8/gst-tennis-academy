'use client';

import ActivityListRow, {
  ActivitySection,
  EmptyActivity,
} from '@/components/users/profile/ActivityListRow';
import { getChallengeStatusLabel } from '@/lib/arena/challengeDisplay';
import type { CompetitionsData, UserArenaChallenge } from '@/lib/users/userActivity';

/** Esito della sfida dal punto di vista dell'utente, se conclusa. */
function challengeOutcome(challenge: UserArenaChallenge, userId: string): string | null {
  if (!challenge.winner_id) return null;
  return challenge.winner_id === userId ? 'Vinta' : 'Persa';
}

function challengeOpponent(challenge: UserArenaChallenge, userId: string): string {
  const other = challenge.challenger_id === userId ? challenge.opponent : challenge.challenger;
  return other?.full_name || 'Avversario';
}

/** Tornei a cui è iscritto, statistiche e sfide Arena dell'utente. */
export default function UserCompetitionsTab({
  userId,
  data,
}: {
  userId: string;
  data: CompetitionsData;
}) {
  const { stats, challenges } = data.arena;
  // Senza punti né sfide l'utente non gioca in Arena: la sezione non si mostra
  const hasArena = (stats?.points ?? 0) > 0 || challenges.length > 0;
  const arenaTiles = [
    { label: 'Livello', value: stats?.level || '–' },
    { label: 'Punti', value: stats?.points ?? 0 },
    { label: 'Vittorie', value: stats?.wins ?? 0 },
    { label: 'Sconfitte', value: stats?.losses ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <ActivitySection title="Tornei">
        {data.tournaments.length === 0 ? (
          <EmptyActivity plain>Nessun torneo</EmptyActivity>
        ) : (
          <div className="space-y-2">
            {data.tournaments.map((t) => (
              <ActivityListRow
                key={t.id}
                href={`/dashboard/admin/tornei/${t.id}`}
                title={t.title}
                label={t.status}
                date={t.startDate}
                muted={t.status === 'Concluso'}
              />
            ))}
          </div>
        )}
      </ActivitySection>

      {hasArena && (
        <ActivitySection title="Arena">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {arenaTiles.map((tile) => (
              <div key={tile.label} className="rounded-lg bg-secondary px-3 py-3 text-white">
                <p className="text-2xl font-bold leading-none tabular-nums">{tile.value}</p>
                <p className="mt-1.5 text-xs font-medium text-white/70">{tile.label}</p>
              </div>
            ))}
          </div>
          {challenges.length === 0 ? (
            <EmptyActivity plain>Nessuna sfida</EmptyActivity>
          ) : (
            <div className="space-y-2">
              {challenges.map((c) => {
                const outcome = challengeOutcome(c, userId);
                const finished = ['completed', 'declined', 'cancelled'].includes(c.status);
                return (
                  <ActivityListRow
                    key={c.id}
                    href={`/dashboard/admin/arena/challenge/${c.id}`}
                    title={`vs ${challengeOpponent(c, userId)}`}
                    subtitle={[outcome, c.score].filter(Boolean).join(' · ') || null}
                    label={getChallengeStatusLabel(c.status)}
                    date={c.booking?.start_time || c.scheduled_date || c.created_at}
                    muted={finished}
                  />
                );
              })}
            </div>
          )}
        </ActivitySection>
      )}
    </div>
  );
}

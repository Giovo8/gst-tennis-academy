'use client';

import SegmentedTabs, { type SegmentedTab } from '@/components/ui/SegmentedTabs';

export type TournamentTabKey =
  | 'schedule'
  | 'overview'
  | 'bracket'
  | 'groups'
  | 'calendar'
  | 'standings';

interface TournamentTabBarMeta {
  tournamentType?: string;
  currentPhase?: string;
  participantsCount: number;
  /** Torneo avviato con partite prenotate: aggiunge "In programma" come prima tab. */
  hasScheduledMatches?: boolean;
}

type TabDef = SegmentedTab<TournamentTabKey>;

export function getTournamentTabs(meta: TournamentTabBarMeta): TabDef[] {
  const tabs = getPhaseTabs(meta);
  if (
    meta.hasScheduledMatches &&
    meta.participantsCount > 0 &&
    meta.currentPhase !== 'iscrizioni'
  ) {
    return [{ key: 'schedule', label: 'In programma' }, ...tabs];
  }
  return tabs;
}

function getPhaseTabs(meta: TournamentTabBarMeta): TabDef[] {
  const { tournamentType, currentPhase, participantsCount } = meta;

  if (participantsCount === 0 || currentPhase === 'iscrizioni') {
    return [{ key: 'overview', label: 'Partecipanti' }];
  }

  if (tournamentType === 'eliminazione_diretta') {
    if (currentPhase === 'eliminazione' || currentPhase === 'completato') {
      return [{ key: 'bracket', label: 'Tabellone' }];
    }
    return [{ key: 'overview', label: 'Partecipanti' }];
  }

  if (tournamentType === 'girone_eliminazione') {
    if (currentPhase === 'gironi') {
      return [{ key: 'groups', label: 'Gironi' }];
    }
    if (currentPhase === 'eliminazione' || currentPhase === 'completato') {
      return [
        { key: 'groups', label: 'Gironi' },
        { key: 'bracket', label: 'Tabellone' },
      ];
    }
    return [{ key: 'overview', label: 'Partecipanti' }];
  }

  if (tournamentType === 'campionato') {
    if (currentPhase === 'campionato' || currentPhase === 'completato') {
      return [
        { key: 'standings', label: 'Classifica' },
        { key: 'calendar', label: 'Calendario' },
      ];
    }
    return [{ key: 'overview', label: 'Partecipanti' }];
  }

  return [{ key: 'overview', label: 'Partecipanti' }];
}

interface TournamentTabBarProps {
  meta: TournamentTabBarMeta;
  activeTab: TournamentTabKey;
  onChange: (tab: TournamentTabKey) => void;
}

export default function TournamentTabBar({ meta, activeTab, onChange }: TournamentTabBarProps) {
  const tabs = getTournamentTabs(meta);
  if (tabs.length <= 1) return null;

  return <SegmentedTabs tabs={tabs} activeTab={activeTab} onChange={onChange} />;
}

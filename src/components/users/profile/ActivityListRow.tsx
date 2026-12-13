import Link from 'next/link';
import type { ReactNode } from 'react';

type ActivityListRowProps = {
  href: string;
  title: string;
  subtitle?: ReactNode;
  /** Etichetta a destra (stato, quota...) */
  label?: string | null;
  /** Data mostrata nel box a sinistra; senza data il box non c'è */
  date?: string | null;
  /** Sfondo della riga: blu brand, grigio per le voci concluse */
  muted?: boolean;
};

/** Riga cliccabile delle liste della scheda utente (corsi, tornei, sfide, video). */
export default function ActivityListRow({
  href,
  title,
  subtitle,
  label,
  date,
  muted = false,
}: ActivityListRowProps) {
  const day = date ? new Date(date.length === 10 ? `${date}T12:00:00` : date) : null;

  return (
    <Link
      href={href}
      className="block rounded-lg hover:opacity-95 transition-opacity"
      style={{ background: muted ? '#9ca3af' : 'var(--secondary)' }}
    >
      <div className="flex items-center gap-4 py-3 px-3">
        {day ? (
          <div className="flex flex-col items-center justify-center bg-white/10 rounded-lg w-11 py-1.5 flex-shrink-0">
            <span className="text-[10px] uppercase font-bold text-white/70 leading-none">
              {day.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '')}
            </span>
            <span className="text-lg font-bold text-white leading-none mt-0.5 tabular-nums">
              {day.getDate()}
            </span>
          </div>
        ) : null}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white text-sm truncate">{title}</p>
          {subtitle ? <p className="text-xs text-white/70 mt-0.5 truncate">{subtitle}</p> : null}
        </div>
        {label ? (
          <span className="text-[10px] font-semibold text-white/70 flex-shrink-0 uppercase tracking-wide">
            {label}
          </span>
        ) : null}
      </div>
    </Link>
  );
}

/** Lista vuota delle tab della scheda utente; `plain` dentro una card di sezione. */
export function EmptyActivity({
  children,
  plain = false,
}: {
  children: ReactNode;
  plain?: boolean;
}) {
  return (
    <div
      className={`py-8 text-center text-sm font-medium text-secondary/50 ${
        plain ? '' : 'rounded-lg border border-black/10 bg-white'
      }`}
    >
      {children}
    </div>
  );
}

/** Card di sezione con intestazione, come quelle della tab Profilo. */
export function ActivitySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-lg border border-black/10 overflow-hidden">
      <div className="px-6 py-4 border-b border-black/10 bg-gray-50">
        <h2 className="text-base sm:text-lg font-semibold text-secondary">{title}</h2>
      </div>
      <div className="p-4 sm:p-6 space-y-4">{children}</div>
    </section>
  );
}

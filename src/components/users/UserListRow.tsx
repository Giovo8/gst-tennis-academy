import Link from 'next/link';
import { ROLE_LABELS, type UserRole } from '@/lib/roles';
import { getInitials } from '@/lib/utils';

/** Colore della riga per ruolo (scala blu brand) */
const ROLE_BACKGROUND: Record<UserRole, string> = {
  admin: '#023047',
  gestore: '#023047',
  maestro: '#05384c',
  atleta: 'var(--secondary)',
};

type UserListRowProps = {
  href: string;
  user: {
    full_name: string | null;
    email: string;
    phone: string | null;
    role: UserRole;
    avatar_url: string | null;
  };
  /** Evidenziata (selezione da tastiera nella ricerca): sfondo più chiaro, niente bordi */
  active?: boolean;
  onNavigate?: () => void;
};

/** Riga di un utente nelle liste: avatar o iniziali, nome, email · telefono, ruolo. */
export default function UserListRow({ href, user, active = false, onNavigate }: UserListRowProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`block rounded-lg outline-none hover:opacity-95 transition-[opacity,filter] ${
        active ? 'brightness-125' : ''
      }`}
      style={{ background: ROLE_BACKGROUND[user.role] }}
    >
      <div className="flex items-center gap-4 py-3 px-3">
        <div className="flex-shrink-0 w-11 h-11 rounded-lg bg-white/10 overflow-hidden flex items-center justify-center">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name || 'Avatar'}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-sm font-bold text-white leading-none">
              {getInitials(user.full_name, 'U')}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white text-sm truncate">
            {user.full_name || 'Nome non impostato'}
          </p>
          <p className="text-xs text-white/70 mt-0.5 truncate">
            {user.email}
            {user.phone ? ` · ${user.phone}` : ''}
          </p>
        </div>

        <span className="text-[10px] font-semibold text-white/70 flex-shrink-0 uppercase tracking-wide hidden sm:block">
          {ROLE_LABELS[user.role]}
        </span>
      </div>
    </Link>
  );
}

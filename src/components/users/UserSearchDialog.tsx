'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';
import UserListRow from '@/components/users/UserListRow';
import {
  searchUsers,
  USER_SEARCH_MIN_LENGTH,
  type UserSearchResult,
} from '@/lib/users/searchUsers';
import { toastError } from '@/lib/toast';

const USERS_BASE_PATH = '/dashboard/admin/users';
const DEBOUNCE_MS = 250;

/**
 * Campo e risultati della ricerca rapida utenti (admin/gestore): nome, email, telefono
 * o codice fiscale; frecce + Invio per aprire la scheda. Ogni montaggio riparte vuoto.
 * `active` mette il cursore nel campo (e lo toglie quando il pannello si chiude).
 */
function UserSearchContent({
  onClose,
  active,
  resultsClassName,
}: {
  onClose: () => void;
  active: boolean;
  resultsClassName: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchedTerm, setSearchedTerm] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const requestIdRef = useRef(0);

  const term = query.trim();
  const tooShort = term.length < USER_SEARCH_MIN_LENGTH;

  useEffect(() => {
    if (active) inputRef.current?.focus();
    else inputRef.current?.blur();
  }, [active]);

  // Ricerca con debounce; le risposte arrivate fuori ordine vengono scartate
  useEffect(() => {
    if (tooShort) return;
    const requestId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchUsers(term);
        if (requestId !== requestIdRef.current) return;
        setResults(found);
        setActiveIndex(0);
        setSearchedTerm(term);
      } catch (error) {
        if (requestId === requestIdRef.current) toastError(error, 'Ricerca non riuscita');
      } finally {
        if (requestId === requestIdRef.current) setSearching(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term, tooShort]);

  const visibleResults = tooShort ? [] : results;

  const openUser = (user: UserSearchResult) => {
    onClose();
    router.push(`${USERS_BASE_PATH}/${user.id}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown' && visibleResults.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % visibleResults.length);
    } else if (event.key === 'ArrowUp' && visibleResults.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + visibleResults.length) % visibleResults.length);
    } else if (event.key === 'Enter' && visibleResults[activeIndex]) {
      event.preventDefault();
      openUser(visibleResults[activeIndex]);
    }
  };

  let status: string | null = null;
  if (term === '') status = null;
  else if (tooShort) status = `Scrivi almeno ${USER_SEARCH_MIN_LENGTH} caratteri`;
  else if (!searching && searchedTerm === term && results.length === 0) {
    status = 'Nessun utente trovato';
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={handleKeyDown}>
      <div
        className={`flex flex-shrink-0 items-center gap-2 p-3 ${
          term === '' ? '' : 'border-b border-black/10'
        }`}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-secondary/40" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nome, email, telefono o codice fiscale"
            aria-label="Cerca utente"
            className="h-11 w-full pl-10 pr-10 rounded-lg bg-white border border-black/10 text-secondary placeholder-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
          />
          {searching ? (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-secondary/50" />
          ) : null}
        </div>
      </div>

      {term === '' ? null : (
        <div className={`overflow-y-auto p-3 ${resultsClassName}`}>
          {status ? (
            <p className="py-6 text-center text-sm text-secondary/60">{status}</p>
          ) : (
            <div className="space-y-2">
              {visibleResults.map((user, index) => (
                <div key={user.id} onMouseEnter={() => setActiveIndex(index)}>
                  <UserListRow
                    href={`${USERS_BASE_PATH}/${user.id}`}
                    user={user}
                    active={index === activeIndex}
                    onNavigate={onClose}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Tendina sotto il tasto (desktop), come quella delle notifiche: overlay trasparente
 * che chiude al clic fuori, intestazione blu. Va montata solo quando è aperta.
 */
export default function UserSearchDropdown({
  top,
  right,
  onClose,
}: {
  top: number;
  right: number;
  onClose: () => void;
}) {
  return (
    <>
      <div className="hidden lg:block fixed inset-0" style={{ zIndex: 9998 }} onClick={onClose} />
      <div
        role="dialog"
        aria-label="Cerca utente"
        className="hidden lg:flex flex-col fixed w-[28rem] bg-white rounded-lg shadow-xl border border-black/10 overflow-hidden"
        style={{ zIndex: 9999, top, right }}
      >
        <div className="px-4 py-3 bg-secondary border-b border-black/10 flex-shrink-0">
          <h3 className="font-semibold text-white">Cerca utente</h3>
        </div>
        <UserSearchContent
          onClose={onClose}
          active
          resultsClassName="max-h-[min(400px,calc(100vh-14rem))]"
        />
      </div>
    </>
  );
}

/**
 * Pannello a tendina sotto la barra mobile, come quello delle notifiche: resta montato
 * per l'animazione di apertura/chiusura; `openCount` cambia a ogni apertura e fa
 * ripartire la ricerca vuota. Il blocco dello scroll lo gestisce `DashboardShell`.
 */
export function UserSearchMobilePanel({
  open,
  openCount,
  onClose,
}: {
  open: boolean;
  openCount: number;
  onClose: () => void;
}) {
  return (
    <>
      <div
        className={`lg:hidden fixed inset-0 bg-white transition-opacity duration-300 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        style={{ zIndex: 108 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Cerca utente"
        aria-hidden={!open}
        className={`lg:hidden fixed top-[6rem] left-6 right-6 bg-white rounded-lg border border-black/10 shadow-lg [transform:translateZ(0)] flex flex-col max-h-[calc(100dvh-7rem)] overflow-hidden transition-[opacity,transform,translate] duration-300 ease-in-out ${
          open
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
        style={{ zIndex: 109 }}
      >
        <div className="px-4 py-3 bg-secondary border-b border-black/10 flex-shrink-0">
          <h3 className="font-semibold text-white">Cerca utente</h3>
        </div>
        <UserSearchContent
          key={openCount}
          onClose={onClose}
          active={open}
          resultsClassName="flex-1 overscroll-contain touch-pan-y"
        />
      </div>
    </>
  );
}

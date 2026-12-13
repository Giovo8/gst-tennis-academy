'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import UserSearchDropdown, { UserSearchMobilePanel } from '@/components/users/UserSearchDialog';

type UserSearchButtonProps = {
  className?: string;
  /** Classi del tasto a ricerca aperta (al posto di `className`), come la campanella */
  openClassName?: string;
  /** Apre la ricerca con Ctrl/⌘+K: attivarla su una sola istanza per pagina */
  hotkey?: boolean;
  /** Dimensione dell'icona: va allineata alla campanella delle notifiche accanto */
  iconSize?: string;
  /** Spessore del tratto dell'icona */
  iconStrokeWidth?: number;
  /** Barra mobile: pannello a tutta larghezza sotto la barra (al posto della tendina sotto il tasto) */
  mobilePanel?: boolean;
  /** Incrementato dal chiamante per chiudere la ricerca (es. apertura di un altro menu) */
  closeSignal?: number;
  onOpen?: () => void;
  onOpenChange?: (isOpen: boolean) => void;
};

const subscribeNever = () => () => {};

/** Apre la ricerca rapida utenti (solo admin/gestore: il chiamante decide se mostrarlo). */
export default function UserSearchButton({
  className = '',
  openClassName,
  hotkey = false,
  iconSize = 'h-4 w-4',
  iconStrokeWidth = 2.5,
  mobilePanel = false,
  closeSignal = 0,
  onOpen,
  onOpenChange,
}: UserSearchButtonProps) {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0 });
  // Il portal serve solo nel browser: false durante il render sul server
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  // Chiusura chiesta dal chiamante: si confronta col segnale visto al render precedente
  const [seenCloseSignal, setSeenCloseSignal] = useState(closeSignal);
  if (closeSignal !== seenCloseSignal) {
    setSeenCloseSignal(closeSignal);
    setOpen(false);
  }

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  // La tendina desktop si apre sotto il tasto, allineata al suo bordo destro
  const openSearch = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) setDropdownPos({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
    setOpenCount((c) => c + 1);
    setOpen(true);
  };
  const openSearchRef = useRef(openSearch);
  useEffect(() => {
    openSearchRef.current = openSearch;
  });

  useEffect(() => {
    if (!hotkey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearchRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hotkey]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    openSearch();
    onOpen?.();
  };

  const close = () => setOpen(false);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        className={`flex items-center justify-center rounded-lg transition-colors ${
          open && openClassName ? openClassName : className
        }`}
        aria-label={open ? 'Chiudi ricerca' : 'Cerca utente'}
        aria-expanded={open}
        title={hotkey ? 'Cerca utente (Ctrl+K)' : 'Cerca utente'}
      >
        {open ? (
          <X className={iconSize} strokeWidth={iconStrokeWidth} />
        ) : (
          <Search className={iconSize} strokeWidth={iconStrokeWidth} />
        )}
      </button>
      {/* Portal sul body: i contenitori dei tasti nelle barre hanno un transform, che
          altrimenti farebbe da riferimento ai `fixed` della finestra e del pannello */}
      {mobilePanel
        ? mounted &&
          createPortal(
            <UserSearchMobilePanel open={open} openCount={openCount} onClose={close} />,
            document.body,
          )
        : open
        ? createPortal(
            <UserSearchDropdown top={dropdownPos.top} right={dropdownPos.right} onClose={close} />,
            document.body,
          )
        : null}
    </>
  );
}

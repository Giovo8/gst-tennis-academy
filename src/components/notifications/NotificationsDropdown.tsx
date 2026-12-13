'use client';

import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase/client';
import { getSessionUser } from '@/lib/auth/clientSession';
import {
  Bell,
  Mail,
  Trophy,
  Megaphone,
  CalendarClock,
  Users,
  Video,
  X,
  Swords,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
import {
  getMessageNotificationLink,
  resolveNotificationLink as resolveStoredLink,
} from '@/lib/notifications/links';

interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  action_url?: string | null;
  is_read: boolean;
  created_at: string;
}

function isVideoNotification(notification: Pick<Notification, 'type' | 'title' | 'message'>) {
  const text = `${notification.title} ${notification.message}`.toLowerCase();
  return notification.type === 'video' || text.includes('video');
}

export default function NotificationsDropdown({
  iconSize = 'h-4 w-4',
  iconStrokeWidth = 2.5,
  buttonSize = 'w-9 h-9',
  buttonRounded = 'rounded-lg',
  closeSignal = 0,
  onOpen,
  onOpenChange,
  showBorder = true,
  buttonClassName = '',
}: {
  iconSize?: string;
  /** Spessore del tratto dell'icona */
  iconStrokeWidth?: number;
  buttonSize?: string;
  buttonRounded?: string;
  closeSignal?: number;
  onOpen?: () => void;
  onOpenChange?: (isOpen: boolean) => void;
  showBorder?: boolean;
  buttonClassName?: string;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  // Ref (non state) perché loadNotifications gira anche dentro timer e callback realtime
  const roleLoadedRef = useRef(false);
  const lastSignatureRef = useRef('');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0 });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (closeSignal > 0) setIsOpen(false);
  }, [closeSignal]);

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

  async function loadNotifications() {
    const {
      data: { user },
    } = await getSessionUser();
    if (!user) return;

    const [profileResult, notificationsResult] = await Promise.all([
      roleLoadedRef.current
        ? Promise.resolve(null)
        : supabase.from('profiles').select('role').eq('id', user.id).single(),
      supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (profileResult?.data?.role) {
      roleLoadedRef.current = true;
      setCurrentUserRole(profileResult.data.role);
    }

    const { data, error } = notificationsResult;
    if (data && !error) {
      // Aggiorna lo stato solo se qualcosa è cambiato: evita re-render a vuoto
      const signature = data.map((n) => `${n.id}:${n.is_read ? 1 : 0}`).join('|');
      if (signature === lastSignatureRef.current) return;
      lastSignatureRef.current = signature;
      setNotifications(data);
      setUnreadCount(data.filter((n) => !n.is_read).length);
    }
  }

  function resolveNotificationLink(notification: Notification): string | null {
    if (notification.type === 'message' && currentUserRole) {
      // Il link salvato porta alla conversazione (?c=...) se è della chat del ruolo
      const chatPath = getMessageNotificationLink(currentUserRole);
      const stored = notification.link;
      return stored && stored.startsWith(chatPath) ? stored : chatPath;
    }

    // action_url: notifiche Arena salvate prima che usassero `link`
    let targetLink = notification.action_url || notification.link || null;

    if (notification.type === 'booking' && notification.link === '/dashboard/admin/bookings') {
      const bookingSearchLink = buildBookingSearchLink(notification.message);
      if (bookingSearchLink) {
        targetLink = bookingSearchLink;
      }
    }

    return resolveStoredLink(targetLink);
  }

  function buildBookingSearchLink(message: string): string | null {
    const bookingPattern =
      /campo\s+(.+?)\s+per\s+il\s+(\d{2}\/\d{2}\/\d{4})\s+alle\s+(\d{2}:\d{2})/i;
    const batchBookingPattern =
      /sul\s+(.+?)\s+a partire dal\s+(\d{2}\/\d{2}\/\d{4})\s+alle\s+(\d{2}:\d{2})/i;

    const bookingMatch = message.match(bookingPattern) || message.match(batchBookingPattern);
    if (!bookingMatch) {
      return null;
    }

    const [, court, date, time] = bookingMatch;
    const params = new URLSearchParams({
      search: `${court} ${date} ${time}`,
    });

    return `/dashboard/admin/bookings?${params.toString()}`;
  }

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    loadNotifications();

    // Aggiornamenti in tempo reale sulle notifiche dell'utente; il polling resta
    // solo come rete di sicurezza, lento e a scheda visibile.
    getSessionUser().then(({ data: { user } }) => {
      if (cancelled || !user) return;
      channel = supabase
        .channel(`notifications-dropdown-${user.id}-${Math.random().toString(36).slice(2)}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
          () => loadNotifications(),
        )
        .subscribe();
    });

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadNotifications();
    }, 60000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') loadNotifications();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  async function markAllAsRead() {
    const {
      data: { user },
    } = await getSessionUser();
    if (!user) return;

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }

  function getNotificationIcon(notification: Notification) {
    const iconClass = 'h-6 w-6 text-white';
    const iconStroke = 2.5;

    if (isVideoNotification(notification)) {
      return <Video className={iconClass} strokeWidth={iconStroke} />;
    }

    switch (notification.type) {
      case 'message':
        return <Mail className={iconClass} strokeWidth={iconStroke} />;
      case 'tournament':
        return <Trophy className={iconClass} strokeWidth={iconStroke} />;
      case 'announcement':
        return <Megaphone className={iconClass} strokeWidth={iconStroke} />;
      case 'booking': {
        const text = `${notification.title} ${notification.message}`.toLowerCase();
        if (text.includes('lezione'))
          return <Users className={iconClass} strokeWidth={iconStroke} />;
        return <CalendarClock className={iconClass} strokeWidth={iconStroke} />;
      }
      case 'arena_challenge':
        return <Swords className={iconClass} strokeWidth={iconStroke} />;
      case 'arena_challenge_booked':
        return <Swords className={iconClass} strokeWidth={iconStroke} />;
      default:
        return <Bell className={iconClass} strokeWidth={iconStroke} />;
    }
  }

  function getNotificationBadgeColor(notification: Notification): string {
    const text = `${notification.title} ${notification.message}`.toLowerCase();
    const isLezione = notification.type === 'booking' && text.includes('lezione');

    if (isLezione) return '#023047';

    const typeColorMap: Record<string, string> = {
      booking: 'var(--secondary)',
      arena_challenge: 'var(--secondary)',
      arena_challenge_booked: 'var(--secondary)',
      tournament: '#02283a',
      message: '#0369a1',
      success: '#034863',
      warning: '#056c94',
      error: '#023047',
      announcement: 'var(--secondary)',
    };

    return typeColorMap[notification.type] ?? 'var(--secondary)';
  }

  const notificationItem = (notification: Notification) => (
    <div
      key={notification.id}
      onClick={() => {
        const targetLink = resolveNotificationLink(notification);
        if (targetLink) router.push(targetLink);
        setIsOpen(false);
      }}
      className={`px-4 py-3 border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer ${
        !notification.is_read ? 'bg-blue-50/50' : ''
      }`}
    >
      <div className="flex gap-3">
        <div
          className="flex items-center justify-center rounded-lg w-11 h-11 flex-shrink-0"
          style={{ background: getNotificationBadgeColor(notification) }}
        >
          {getNotificationIcon(notification)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 mb-1">{notification.title}</p>
          <p className="text-xs text-gray-600 mb-2">{notification.message}</p>
          <span className="text-xs text-gray-400">
            {formatDistanceToNow(new Date(notification.created_at), {
              addSuffix: true,
              locale: it,
            })}
          </span>
        </div>
      </div>
    </div>
  );

  const emptyState = (
    <div className="px-4 py-8 text-center">
      <Bell className="h-12 w-12 text-gray-300 mx-auto mb-2" />
      <p className="text-sm text-gray-500">Nessuna notifica</p>
    </div>
  );

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={() => {
          const opening = !isOpen;
          setIsOpen(opening);
          if (opening) {
            loadNotifications();
            void markAllAsRead();
            onOpen?.();
            if (buttonRef.current) {
              const rect = buttonRef.current.getBoundingClientRect();
              // Il tasto sta nell'header in alto a destra: il menu si apre sotto, allineato a destra
              setDropdownPos({
                top: rect.bottom + 8,
                right: window.innerWidth - rect.right,
              });
            }
          }
        }}
        className={`relative flex items-center justify-center ${buttonSize} ${buttonRounded} ${
          showBorder ? 'border' : ''
        } transition-colors ${
          isOpen
            ? 'bg-secondary text-white border-secondary'
            : 'bg-white text-secondary border-black/10 hover:bg-secondary hover:text-white hover:border-secondary'
        } ${buttonClassName}`}
        title="Notifiche"
      >
        {isOpen ? (
          <X className={iconSize} strokeWidth={iconStrokeWidth} />
        ) : (
          <Bell className={iconSize} strokeWidth={iconStrokeWidth} />
        )}
        {!isOpen && unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-white text-secondary text-[10px] font-bold rounded-full flex items-center justify-center px-1 ring-2 ring-secondary">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Desktop Dropdown + overlay — portaled to body to escape header stacking context */}
      {mounted &&
        isOpen &&
        createPortal(
          <>
            {/* Overlay */}
            <div
              className="hidden lg:block fixed inset-0"
              style={{ zIndex: 9998 }}
              onClick={() => setIsOpen(false)}
            />
            {/* Dropdown */}
            <div
              className="hidden lg:block fixed w-96 bg-white rounded-lg shadow-xl border border-black/10"
              style={{ zIndex: 9999, top: dropdownPos.top, right: dropdownPos.right }}
            >
              <div className="px-4 py-3 bg-secondary border-b border-black/10 flex items-center justify-between rounded-t-md">
                <h3 className="font-semibold text-white">Notifiche</h3>
              </div>
              <div className="max-h-[min(400px,calc(100vh-8rem))] overflow-y-auto">
                {notifications.length === 0 ? (
                  emptyState
                ) : (
                  <div>{notifications.map(notificationItem)}</div>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}

      {/* Mobile backdrop + panel — portaled to body to escape header stacking context */}
      {mounted &&
        createPortal(
          <>
            {/* Backdrop */}
            <div
              className={`lg:hidden fixed inset-0 bg-white transition-opacity duration-300 ${
                isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
              style={{ zIndex: 108 }}
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
            />
            {/* Panel */}
            <div
              className={`lg:hidden fixed top-[6rem] left-6 right-6 bg-white rounded-lg border border-black/10 shadow-lg [transform:translateZ(0)] flex flex-col max-h-[calc(100dvh-7rem)] overflow-hidden transition-[opacity,transform,translate] duration-300 ease-in-out ${
                isOpen
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 -translate-y-3 pointer-events-none'
              }`}
              style={{ zIndex: 109 }}
            >
              <div className="px-4 py-3 bg-secondary border-b border-black/10 flex items-center justify-between flex-shrink-0">
                <h3 className="font-semibold text-white">Notifiche</h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-1 bg-white/20 rounded-full text-xs font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y scrollbar-hide [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {notifications.length === 0 ? (
                  emptyState
                ) : (
                  <div>{notifications.map(notificationItem)}</div>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}

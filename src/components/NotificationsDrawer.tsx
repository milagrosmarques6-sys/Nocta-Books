import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  CheckCheck,
  Crown,
  LifeBuoy,
  Mail,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { AppNotification } from '../types';
import {
  detectLikelyIncognito,
  getActivePushSubscription,
  getNotificationPermission,
  isInsidePreviewIframe,
  sendTestWebPush,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  type PushSubscribeReason,
} from '../utils/pushNotifications';
import { PushPermissionHelpCard } from './PushPermissionHelpCard';
import {
  getInAppAlertsEnabled,
  IN_APP_ALERTS_CHANGED_EVENT,
} from '../utils/inAppAlerts';

export type NotificationCategoryKey = 'reportes' | 'comentarios' | 'avisos';

interface NotificationCategoryConfig {
  key: NotificationCategoryKey;
  label: string;
  clearLabel: string;
  emptyLabel: string;
  types: AppNotification['type'][];
}

const NOTIFICATION_CATEGORIES: NotificationCategoryConfig[] = [
  {
    key: 'reportes',
    label: 'Reportes',
    clearLabel: 'Limpiar reportes',
    emptyLabel: 'No tenés reportes pendientes.',
    types: ['report'],
  },
  {
    key: 'comentarios',
    label: 'Comentarios',
    clearLabel: 'Limpiar comentarios',
    emptyLabel: 'No tenés notificaciones de comentarios.',
    types: ['reply'],
  },
  {
    key: 'avisos',
    label: 'Avisos',
    clearLabel: 'Limpiar avisos',
    emptyLabel: 'No tenés avisos generales pendientes.',
    types: ['chapter', 'follower', 'founder_app', 'new_user', 'goal', 'help_inbox'],
  },
];

const getNotificationCategory = (type: AppNotification['type']): NotificationCategoryKey => {
  if (type === 'report') return 'reportes';
  if (type === 'reply') return 'comentarios';
  return 'avisos';
};

const getNotificationTypeTag = (type: AppNotification['type']): string => {
  switch (type) {
    case 'report':
      return 'Reporte';
    case 'reply':
      return 'Comentario';
    case 'chapter':
      return 'Capítulo';
    case 'follower':
      return 'Seguidor/a';
    case 'founder_app':
      return 'Fundación';
    case 'new_user':
      return 'Registro +18';
    case 'help_inbox':
      return 'Ayuda';
    default:
      return 'Aviso';
  }
};

interface NotificationsDrawerProps {
  open: boolean;
  notifications: AppNotification[];
  userEmail?: string;
  isCreator?: boolean;
  gmailConnected?: boolean;
  gmailEmail?: string | null;
  onOpenCreatorGmailSettings?: () => void;
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkNotificationRead?: (id: string) => void;
  onDeleteNotification?: (id: string) => void;
  onClearCategory?: (types: AppNotification['type'][], categoryKey: NotificationCategoryKey) => void;
  onClearAll?: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  notifications,
  userEmail,
  isCreator = false,
  gmailConnected = false,
  gmailEmail,
  onOpenCreatorGmailSettings,
  onClose,
  onMarkAllRead,
  onMarkNotificationRead,
  onDeleteNotification,
  onClearCategory,
  onClearAll,
}) => {
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushTesting, setPushTesting] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);
  const [pushIssueReason, setPushIssueReason] = useState<PushSubscribeReason | null>(null);
  const [inAppAlertsOn, setInAppAlertsOn] = useState<boolean>(() => getInAppAlertsEnabled());
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<'todas' | NotificationCategoryKey>('todas');
  const [managementNotice, setManagementNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncInApp = () => setInAppAlertsOn(getInAppAlertsEnabled());
    window.addEventListener(IN_APP_ALERTS_CHANGED_EVENT, syncInApp);
    return () => window.removeEventListener(IN_APP_ALERTS_CHANGED_EVENT, syncInApp);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setInAppAlertsOn(getInAppAlertsEnabled());
    Promise.all([
      getActivePushSubscription(),
      detectLikelyIncognito(),
    ]).then(([sub, likelyIncognito]) => {
      if (!active) return;
      const subscribed = Boolean(sub);
      setPushSubscribed(subscribed);
      if (subscribed) {
        setPushIssueReason(null);
        return;
      }
      const permission = getNotificationPermission();
      if (permission === 'denied') {
        setPushIssueReason(
          isInsidePreviewIframe() || likelyIncognito
            ? 'iframe_or_incognito'
            : 'blocked_browser',
        );
      } else if (permission === 'unsupported') {
        setPushIssueReason(
          isInsidePreviewIframe() || likelyIncognito
            ? 'iframe_or_incognito'
            : 'unsupported',
        );
      }
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!managementNotice) return;
    const timer = window.setTimeout(() => setManagementNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [managementNotice]);

  const groupedNotifications = useMemo(() => {
    const groups: Record<NotificationCategoryKey, AppNotification[]> = {
      reportes: [],
      comentarios: [],
      avisos: [],
    };
    for (const item of notifications) {
      groups[getNotificationCategory(item.type)].push(item);
    }
    return groups;
  }, [notifications]);

  if (!open) return null;

  const handleTogglePush = async () => {
    setPushLoading(true);
    setPushStatusMsg(null);
    if (pushSubscribed) {
      const res = await unsubscribeFromWebPush();
      setPushSubscribed(false);
      setPushIssueReason(null);
      setPushStatusMsg(res.message);
    } else {
      const res = await subscribeToWebPush(userEmail);
      setPushSubscribed(res.subscribed);
      if (res.ok && res.subscribed) {
        setPushIssueReason(null);
        setPushStatusMsg(res.message);
      } else {
        setPushIssueReason(res.reason || 'blocked_browser');
        setPushStatusMsg(res.message);
      }
    }
    setPushLoading(false);
  };

  const handleSendTestPush = async () => {
    setPushTesting(true);
    setPushStatusMsg(null);
    const res = await sendTestWebPush(userEmail);
    setPushStatusMsg(res.message);
    setPushTesting(false);
  };

  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'follower':
      case 'new_user':
        return <UserPlus className="w-4 h-4 text-[#D4AF37]" />;
      case 'chapter':
        return <BookOpen className="w-4 h-4 text-[#D4AF37]" />;
      case 'reply':
        return <MessageSquare className="w-4 h-4 text-[#D4AF37]" />;
      case 'founder_app':
        return <Crown className="w-4 h-4 text-[#D4AF37]" />;
      case 'report':
        return <ShieldAlert className="w-4 h-4 text-red-400" />;
      case 'help_inbox':
        return <LifeBuoy className="w-4 h-4 text-[#D4AF37]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#D4AF37]" />;
    }
  };

  const unreadTotal = notifications.filter((n) => !n.read).length;

  const getCategoryIcon = (category: NotificationCategoryKey) => {
    switch (category) {
      case 'reportes':
        return <ShieldAlert className="w-3.5 h-3.5 text-red-400" />;
      case 'comentarios':
        return <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />;
      case 'avisos':
      default:
        return <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />;
    }
  };

  const handleClearCategoryClick = (cat: NotificationCategoryConfig) => {
    const count = groupedNotifications[cat.key].length;
    if (count === 0) return;
    onClearCategory?.(cat.types, cat.key);
    setManagementNotice(
      `Se limpiaron ${count} ${count === 1 ? 'notificación' : 'notificaciones'} de ${cat.label}.`,
    );
  };

  const handleClearAllClick = () => {
    if (notifications.length === 0) return;
    onClearAll?.();
    setManagementNotice('Se limpiaron todas las notificaciones.');
  };

  const visibleCategories =
    activeCategoryFilter === 'todas'
      ? NOTIFICATION_CATEGORIES.filter((cat) => groupedNotifications[cat.key].length > 0)
      : NOTIFICATION_CATEGORIES.filter((cat) => cat.key === activeCategoryFilter);

  const renderNotificationCard = (item: AppNotification) => (
    <div
      key={item.id}
      onClick={() => {
        if (!item.read) {
          onMarkNotificationRead?.(item.id);
        }
      }}
      className={`p-3.5 sm:p-4 transition-colors cursor-pointer group ${
        item.read ? 'bg-transparent hover:bg-[#190D12]/40' : 'bg-[#5C1624]/25 hover:bg-[#5C1624]/35'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#5C1624] bg-[#0B090A]">
          {getIcon(item.type)}
          {!item.read && (
            <span
              className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[#D4AF37]"
              aria-label="Sin leer"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                    item.type === 'report'
                      ? 'border-red-500/35 bg-red-950/35 text-red-300'
                      : 'border-[#5C1624] bg-[#0B090A] text-[#D4AF37]'
                  }`}
                >
                  {getNotificationTypeTag(item.type)}
                </span>
                <span className="text-[11px] text-[#9C8D80]">{item.timeAgo}</span>
              </div>
              <p className="mt-1 text-sm font-medium text-[#F5EFE6] leading-snug">
                {item.title}
              </p>
            </div>
            {onDeleteNotification && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteNotification(item.id);
                }}
                className="p-1.5 rounded-lg text-[#9C8D80] hover:text-red-300 hover:bg-[#2A1016] transition-colors shrink-0"
                title="Eliminar notificación"
                aria-label={`Eliminar notificación ${item.title}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#C9BFAF]">
            {item.detail}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-md h-full bg-[#120D0F] border-l border-[#3B161E] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#3B161E]">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#D4AF37]" />
            <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
              Centro de Notificaciones
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#C9BFAF] hover:text-[#D4AF37] min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Cerrar notificaciones"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Web Push Subscription Banner */}
        <div className="px-5 py-3.5 border-b border-[#3B161E] bg-[#170D11] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F5EFE6]">
                Avisos Web Push (incluso cerrada)
              </p>
              <p className="text-[11px] text-[#C9BFAF]">
                Recibí avisos críticos, denuncias y nuevos capítulos en tu dispositivo.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {pushSubscribed && (
                <button
                  type="button"
                  disabled={pushTesting}
                  onClick={handleSendTestPush}
                  className="rounded-lg border border-[#D4AF37]/40 bg-[#0B090A] px-2.5 py-2 text-[11px] font-medium text-[#D4AF37] hover:bg-[#5C1624]/40 disabled:opacity-50"
                >
                  {pushTesting ? 'Enviando...' : 'Probar'}
                </button>
              )}
              <button
                type="button"
                disabled={pushLoading}
                onClick={handleTogglePush}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  pushSubscribed
                    ? 'border border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                    : 'bg-[#D4AF37] text-[#0B090A] hover:bg-[#E0BE4C]'
                }`}
              >
                {pushSubscribed ? <BellOff className="w-3.5 h-3.5" /> : <BellRing className="w-3.5 h-3.5" />}
                <span>
                  {pushLoading
                    ? 'Configurando...'
                    : pushSubscribed
                      ? 'Push Activo'
                      : 'Activar Push'}
                </span>
              </button>
            </div>
          </div>

          {pushIssueReason ? (
            <PushPermissionHelpCard
              reason={pushIssueReason}
              statusMessage={pushStatusMsg}
              onRetryPush={handleTogglePush}
            />
          ) : (
            <>
              {pushStatusMsg && (
                <p className="text-[11px] text-[#D4AF37]">{pushStatusMsg}</p>
              )}
              {inAppAlertsOn && !pushSubscribed && (
                <p className="text-[11px] text-emerald-300">
                  Alertas sonoras y visuales dentro de la app activadas ✓
                </p>
              )}
            </>
          )}
        </div>

        {isCreator && (
          <div className="px-5 py-3 border-b border-[#3B161E] bg-[#140B0E] flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Mail className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F5EFE6]">
                  Alertas automáticas a Gmail (FormSubmit)
                </p>
                <p className="text-[11px] text-[#C9BFAF] truncate">
                  {gmailEmail || userEmail || 'Activo sin SMTP ni claves'}
                </p>
              </div>
            </div>
            {onOpenCreatorGmailSettings && (
              <button
                type="button"
                onClick={onOpenCreatorGmailSettings}
                className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold shrink-0 transition-colors border border-emerald-500/40 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/40"
              >
                {gmailConnected ? 'Activo ✓' : 'Configurar / Probar'}
              </button>
            )}
          </div>
        )}

        {/* Notification Management Header: Unread Summary, Global Actions, Category Tabs & One-Click Clear */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#251116] bg-[#100A0C] space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[#C9BFAF]">
              <strong className="text-[#F5EFE6]">{unreadTotal}</strong> sin leer · {notifications.length} total
            </span>
            <div className="flex items-center gap-3">
              {unreadTotal > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline font-medium"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Marcar leídas</span>
                </button>
              )}
              {onClearAll && notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllClick}
                  className="inline-flex items-center gap-1 text-[#C9BFAF] hover:text-red-300 font-medium transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpiar todo</span>
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('todas')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                activeCategoryFilter === 'todas'
                  ? 'bg-[#5C1624] text-[#D4AF37] border-[#D4AF37]/50'
                  : 'bg-[#0B090A] text-[#C9BFAF] border-[#3B161E] hover:text-[#F5EFE6]'
              }`}
            >
              <span>Todas</span>
              <span className="text-[10px] opacity-80">({notifications.length})</span>
            </button>
            {NOTIFICATION_CATEGORIES.map((cat) => {
              const catItems = groupedNotifications[cat.key];
              const catUnread = catItems.filter((n) => !n.read).length;
              const isActive = activeCategoryFilter === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCategoryFilter(cat.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-[#5C1624] text-[#D4AF37] border-[#D4AF37]/50'
                      : 'bg-[#0B090A] text-[#C9BFAF] border-[#3B161E] hover:text-[#F5EFE6]'
                  }`}
                >
                  {getCategoryIcon(cat.key)}
                  <span>{cat.label}</span>
                  <span className="text-[10px] opacity-80">({catItems.length})</span>
                  {catUnread > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* One-Click Category Clear Controls */}
          {onClearCategory && notifications.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] uppercase tracking-wider text-[#9C8D80] mr-0.5">
                Limpiar rápido:
              </span>
              {NOTIFICATION_CATEGORIES.map((cat) => {
                const count = groupedNotifications[cat.key].length;
                return (
                  <button
                    key={`clear-${cat.key}`}
                    type="button"
                    disabled={count === 0}
                    onClick={() => handleClearCategoryClick(cat)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors min-h-[28px] ${
                      count > 0
                        ? cat.key === 'reportes'
                          ? 'border-red-500/35 bg-red-950/25 text-red-200 hover:bg-red-900/40'
                          : 'border-[#5C1624] bg-[#190B10] text-[#E3D8CA] hover:border-[#D4AF37]/60 hover:text-[#D4AF37]'
                        : 'border-[#251116] bg-[#0B090A]/60 text-[#6F6258] opacity-55 cursor-not-allowed'
                    }`}
                    title={count > 0 ? `${cat.clearLabel} (${count})` : `Sin ${cat.label.toLowerCase()}`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{cat.label}</span>
                    <span className="text-[10px] opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {managementNotice && (
            <p className="text-[11px] text-[#D4AF37] font-medium">{managementNotice}</p>
          )}
        </div>

        {/* Grouped Notifications List */}
        <div className="flex-1 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9C8D80]">
              No tenés notificaciones pendientes.
            </div>
          ) : visibleCategories.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9C8D80]">
              No tenés notificaciones en esta categoría.
            </div>
          ) : (
            <div className="divide-y divide-[#2B141A]">
              {visibleCategories.map((cat) => {
                const items = groupedNotifications[cat.key];
                const unreadInCat = items.filter((n) => !n.read).length;
                return (
                  <section key={cat.key} aria-label={cat.label}>
                    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 bg-[#160D11]/95 backdrop-blur-sm border-b border-[#251116]">
                      <div className="flex items-center gap-2 min-w-0">
                        {getCategoryIcon(cat.key)}
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F5EFE6]">
                          {cat.label}
                        </h4>
                        <span className="rounded-md bg-[#0B090A] border border-[#3B161E] px-1.5 py-0.5 text-[10px] font-medium text-[#D4AF37]">
                          {items.length}
                        </span>
                        {unreadInCat > 0 && (
                          <span className="text-[10px] text-[#C9BFAF]">
                            · {unreadInCat} sin leer
                          </span>
                        )}
                      </div>
                      {onClearCategory && items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleClearCategoryClick(cat)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/35 bg-[#0B090A] px-2.5 py-1 text-[11px] font-medium text-[#D4AF37] hover:bg-[#5C1624] hover:text-[#F5EFE6] transition-colors shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{cat.clearLabel}</span>
                        </button>
                      )}
                    </div>

                    {items.length === 0 ? (
                      <div className="px-5 py-6 text-center text-xs text-[#9C8D80]">
                        {cat.emptyLabel}
                      </div>
                    ) : (
                      <div className="divide-y divide-[#251116]">
                        {items.map((item) => renderNotificationCard(item))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

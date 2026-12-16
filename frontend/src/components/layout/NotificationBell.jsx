import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  UserPlus,
  CheckSquare,
  Sparkles,
  X,
  ChevronRight,
  Trash2,
  ListChecks,
  Loader2,
  CheckCheck,
  LifeBuoy,
  AlertTriangle,
  PhoneMissed
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import sseClient from '../../services/sseService';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  clearAllNotifications,
  deleteSelectedNotifications
} from '../../services/notificationService';

export const NotificationBell = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [actionLoading, setActionLoading] = useState(false);
  const dropdownRef = useRef(null);
  const prevCountRef = useRef(0);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await getNotifications();
      if (res && res.success) {
        setNotifications(res.notifications || []);
        const newUnread = res.unreadCount || 0;

        // Check if a new notification arrived to trigger Toast alert
        if (newUnread > prevCountRef.current && prevCountRef.current !== 0) {
          const latest = (res.notifications || []).find((n) => !n.isRead);
          if (latest) {
            setToastNotification(latest);
          }
        }
        prevCountRef.current = newUnread;
        setUnreadCount(newUnread);
      }
    } catch (err) {
      console.warn('Failed to fetch notifications:', err);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    // Real-Time SSE listener: Instant push without continuous backend requests
    const unsubscribe = sseClient.on('notification', (data) => {
      if (data && data.notification) {
        setNotifications((prev) => [data.notification, ...prev.filter((n) => n.id !== data.notification.id)]);
        setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : (prev) => prev + 1);
        setToastNotification(data.notification);
      } else {
        fetchNotifications();
      }
    });

    const handleUpdate = () => {
      fetchNotifications();
    };
    window.addEventListener('leadStageUpdated', handleUpdate);

    return () => {
      unsubscribe();
      window.removeEventListener('leadStageUpdated', handleUpdate);
    };
  }, [fetchNotifications]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsSelectMode(false);
        setSelectedIds([]);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (id, link) => {
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      let targetLink = link;
      const clickedNotif = notifications.find((n) => n.id === id);

      if (clickedNotif?.type === 'ASSISTANCE_REQUESTED') {
        const match = clickedNotif.message?.match(/"([^"]+)"/);
        const leadName = match ? match[1] : '';
        const isManager = user?.role === 'MANAGER';
        const basePath = isManager ? '/manager' : '/admin/leads';

        if (!targetLink || targetLink === '/admin/leads' || targetLink === '/manager') {
          targetLink = `${basePath}${leadName ? `?search=${encodeURIComponent(leadName)}` : ''}`;
        } else if (isManager && targetLink.startsWith('/admin/leads')) {
          targetLink = targetLink.replace('/admin/leads', '/manager');
        } else if (!isManager && targetLink.startsWith('/manager')) {
          targetLink = targetLink.replace('/manager', '/admin/leads');
        }
      }

      if (targetLink) {
        setIsOpen(false);
        navigate(targetLink);
      }
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setActionLoading(true);
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSingle = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await deleteNotification(id);
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id);
        if (target && !target.isRead) {
          setUnreadCount((count) => Math.max(0, count - 1));
        }
        return prev.filter((n) => n.id !== id);
      });
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const handleClearAll = async () => {
    try {
      setActionLoading(true);
      await clearAllNotifications();
      setNotifications([]);
      setUnreadCount(0);
      setSelectedIds([]);
      setIsSelectMode(false);
    } catch (err) {
      console.error('Failed to clear all notifications:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      setActionLoading(true);
      await deleteSelectedNotifications(selectedIds);
      setNotifications((prev) => {
        const unreadDeleted = prev.filter(
          (n) => selectedIds.includes(n.id) && !n.isRead
        ).length;
        setUnreadCount((count) => Math.max(0, count - unreadDeleted));
        return prev.filter((n) => !selectedIds.includes(n.id));
      });
      setSelectedIds([]);
      setIsSelectMode(false);
    } catch (err) {
      console.error('Failed to delete selected notifications:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleSelect = (id, e) => {
    if (e) e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === notifications.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(notifications.map((n) => n.id));
    }
  };

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.floor(diffHours / 24)}d ago`;
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        aria-expanded={isOpen}
        className="relative p-2 rounded-xl bg-white border border-crm-border text-crm-heading hover:bg-slate-50 shadow-card transition-colors cursor-pointer"
        title="Notifications"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Instant Floating Toast Alert Banner */}
      {toastNotification && (
        <div className="fixed top-4 right-4 z-[999] bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-slate-700 max-w-sm animate-bounce flex items-start justify-between gap-3">
          <div className="flex items-start space-x-3">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30 shrink-0">
              {toastNotification.type === 'NEW_LEAD_ASSIGNED' ? (
                <UserPlus className="w-5 h-5" />
              ) : (
                <CheckSquare className="w-5 h-5" />
              )}
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                <span>{toastNotification.title}</span>
                <span className="px-1.5 py-0.2 bg-emerald-500 text-slate-950 text-[9px] font-black uppercase rounded">NEW</span>
              </h4>
              <p className="text-xs text-slate-300 mt-1 font-medium leading-snug">{toastNotification.message}</p>
              {toastNotification.link && (
                <button
                  type="button"
                  onClick={() => {
                    handleMarkAsRead(toastNotification.id, toastNotification.link);
                    setToastNotification(null);
                  }}
                  className="mt-2 text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View Details <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <button
            onClick={() => setToastNotification(null)}
            className="text-slate-400 hover:text-white p-1 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Notifications Dropdown Panel */}
      {isOpen && (
        <div className="bg-white rounded-2xl border border-crm-border shadow-modal absolute right-0 mt-2 w-80 sm:w-[420px] z-[100] overflow-hidden">
          {/* Panel Header */}
          <div className="p-3.5 border-b border-slate-800 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <h3 className="font-bold text-sm">Notifications</h3>
              {unreadCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-slate-950">
                  {unreadCount} New
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400">
                  {notifications.length} Total
                </span>
              )}
            </div>

            {/* Quick Header Actions */}
            {notifications.length > 0 && (
              <div className="flex items-center space-x-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleMarkAllAsRead}
                    className="text-[11px] font-bold text-slate-300 hover:text-emerald-400 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Mark all notifications as read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Read all</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsSelectMode(!isSelectMode);
                    setSelectedIds([]);
                  }}
                  className={`p-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    isSelectMode
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                  title="Select specific notifications to remove"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-bold">{isSelectMode ? 'Done' : 'Select'}</span>
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleClearAll}
                  className="p-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1"
                  title="Remove all notifications all at once"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-bold">Clear All</span>
                </button>
              </div>
            )}
          </div>

          {/* Selection Toolbar (Shown when Select Mode is active) */}
          {isSelectMode && notifications.length > 0 && (
            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs font-semibold animate-fadeIn">
              <label className="flex items-center space-x-2 cursor-pointer text-slate-700">
                <input
                  type="checkbox"
                  checked={
                    notifications.length > 0 &&
                    selectedIds.length === notifications.length
                  }
                  onChange={handleSelectAll}
                  className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 border-slate-300 cursor-pointer"
                />
                <span>
                  Select All ({selectedIds.length}/{notifications.length})
                </span>
              </label>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={selectedIds.length === 0 || actionLoading}
                  onClick={handleDeleteSelected}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                    selectedIds.length > 0
                      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {actionLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Remove ({selectedIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsSelectMode(false);
                    setSelectedIds([]);
                  }}
                  className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 bg-white select-none">
            {notifications.length === 0 ? (
              <div className="p-8 text-center bg-white text-slate-500">
                <Sparkles className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">No notifications</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  You have no pending notifications at this time.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const isSelected = selectedIds.includes(n.id);

                return (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (isSelectMode) {
                        handleToggleSelect(n.id);
                      } else {
                        handleMarkAsRead(n.id, n.link);
                      }
                    }}
                    className={`p-3.5 transition-all cursor-pointer flex items-start justify-between gap-3 group hover:bg-slate-50 ${
                      !n.isRead ? 'bg-emerald-50 border-l-4 border-emerald-500' : 'bg-white'
                    } ${isSelected ? 'bg-blue-50' : ''}`}
                  >
                    <div className="flex items-start space-x-3 flex-1 min-w-0">
                      {/* Checkbox in select mode */}
                      {isSelectMode && (
                        <div className="pt-0.5 shrink-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => handleToggleSelect(n.id, e)}
                            className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 border-slate-300 cursor-pointer"
                          />
                        </div>
                      )}

                      {/* Icon */}
                      <div
                        className={`p-2 rounded-xl text-xs shrink-0 ${
                          n.type === 'UNASSIGNED_LEAD_ALERT'
                            ? 'bg-amber-100 text-amber-700'
                            : n.type === 'UNCONNECTED_LEAD_ALERT'
                            ? 'bg-orange-100 text-orange-700'
                            : n.type === 'ASSISTANCE_REQUESTED'
                            ? 'bg-rose-100 text-rose-700'
                            : n.type === 'NEW_LEAD_ASSIGNED'
                            ? 'bg-blue-100 text-blue-700'
                            : n.type === 'TASK_ACKNOWLEDGED'
                            ? 'bg-sky-100 text-sky-700'
                            : n.type === 'TASK_COMPLETED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {n.type === 'UNASSIGNED_LEAD_ALERT' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                        ) : n.type === 'UNCONNECTED_LEAD_ALERT' ? (
                          <PhoneMissed className="w-4 h-4 text-orange-600" />
                        ) : n.type === 'ASSISTANCE_REQUESTED' ? (
                          <LifeBuoy className="w-4 h-4" />
                        ) : n.type === 'NEW_LEAD_ASSIGNED' ? (
                          <UserPlus className="w-4 h-4" />
                        ) : (
                          <CheckSquare className="w-4 h-4" />
                        )}
                      </div>

                      {/* Text details */}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-800 leading-snug truncate">
                          {n.title}
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed font-medium line-clamp-2">
                          {n.message}
                        </p>
                        <span className="text-[11px] text-slate-500 font-semibold block mt-1">
                          {formatTimeAgo(n.createdAt)}
                        </span>
                      </div>
                    </div>

                    {/* Right action area: unread indicator & single delete button */}
                    <div className="flex items-center space-x-1.5 shrink-0 pt-0.5">
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      )}

                      {/* Specific Single Notification Remove button */}
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSingle(n.id, e)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer group-hover:text-slate-500"
                        title="Remove this notification"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

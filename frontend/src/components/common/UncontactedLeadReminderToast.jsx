import React, { useState, useEffect, useCallback } from 'react';
import { Bell, PhoneCall, X, Clock, AlertTriangle, ChevronRight, User } from 'lucide-react';
import { getUncontactedReminders } from '../../services/leadService';
import { useAuth } from '../../context/AuthContext';
import sseClient from '../../services/sseService';

const DISMISS_DURATION_MS = 10 * 60 * 1000; // 10 Minutes Recurrence Cycle
const STORAGE_KEY = 'evernest_dismissed_uncontacted_reminders';

export const UncontactedLeadReminderToast = ({ onOpenQualifyModal }) => {
  const { user } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [dismissedMap, setDismissedMap] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [activeIndex, setActiveIndex] = useState(0);

  const filterActiveReminders = useCallback((rawList) => {
    const now = Date.now();
    return (rawList || []).filter((item) => {
      const dismissedAt = dismissedMap[item.id];
      if (!dismissedAt) return true;
      return now - dismissedAt >= DISMISS_DURATION_MS;
    });
  }, [dismissedMap]);

  const fetchReminders = useCallback(async () => {
    if (!user) return;
    try {
      const data = await getUncontactedReminders();
      if (data && data.success) {
        setReminders(filterActiveReminders(data.reminders || []));
      }
    } catch (err) {
      console.error('Failed to fetch uncontacted reminders:', err);
    }
  }, [user, filterActiveReminders]);

  useEffect(() => {
    fetchReminders();

    // Listen to real-time unconnected lead updates pushed from backend via SSE
    const unsubList = sseClient.on('uncontacted_reminders', (data) => {
      if (Array.isArray(data)) {
        setReminders(filterActiveReminders(data));
      }
    });

    const unsubAlert = sseClient.on('unconnected_lead_alert', () => {
      fetchReminders();
    });

    const handleUpdate = () => {
      fetchReminders();
    };
    window.addEventListener('leadStageUpdated', handleUpdate);

    return () => {
      unsubList();
      unsubAlert();
      window.removeEventListener('leadStageUpdated', handleUpdate);
    };
  }, [fetchReminders, filterActiveReminders]);

  const handleDismiss = (leadId) => {
    const now = Date.now();
    const newMap = { ...dismissedMap, [leadId]: now };
    setDismissedMap(newMap);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newMap));
    } catch (e) {
      console.error('Failed to save dismissal to localStorage:', e);
    }
    setReminders((prev) => {
      const updated = prev.filter((r) => r.id !== leadId);
      if (activeIndex >= updated.length) {
        setActiveIndex(Math.max(0, updated.length - 1));
      }
      return updated;
    });
  };

  const handleDismissAll = () => {
    const now = Date.now();
    const newMap = { ...dismissedMap };
    reminders.forEach((r) => {
      newMap[r.id] = now;
    });
    setDismissedMap(newMap);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newMap));
    } catch (e) {
      console.error('Failed to save dismissal to localStorage:', e);
    }
    setReminders([]);
    setActiveIndex(0);
  };

  const isAdmin = user?.role === 'ADMIN';

  if (!user || reminders.length === 0) return null;

  const currentItem = reminders[activeIndex] || reminders[0];
  const isMulti = reminders.length > 1;

  return (
    <div className="w-full sm:fixed sm:bottom-5 sm:right-5 sm:z-50 sm:w-96 select-none pointer-events-auto">
      {/* ========================================================================= */}
      {/* MOBILE VIEW: Top Notification Card (<640px)                               */}
      {/* ========================================================================= */}
      <div className="sm:hidden bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-4 shadow-2xl border-2 border-amber-500/80 relative overflow-hidden animate-slideDown">
        {/* Top Accent Strip */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 animate-pulse" />

        {/* Top Bar: Icon + Alert Badge + Pagination + Close Button */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2.5">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40 shrink-0">
              <Bell className="w-4 h-4 animate-bounce" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
              Uncontacted Lead Alert
            </span>
            {isMulti && (
              <span className="text-[10px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700">
                {activeIndex + 1}/{reminders.length}
              </span>
            )}
          </div>

          <button
            onClick={() => handleDismiss(currentItem.id)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Dismiss"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Main Content Body */}
        <div className="space-y-2 mb-3">
          {/* Lead Name & Time */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-white truncate">
              {currentItem.name}
            </h3>
            <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-300 bg-amber-950/90 border border-amber-700/60 px-2 py-0.5 rounded-full shrink-0">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>Assigned {currentItem.elapsedMinutes}m ago</span>
            </span>
          </div>

          {/* Lead Property & Phone/Rep Details Box */}
          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-800/90 p-2.5 rounded-xl border border-slate-700/60">
            <div>
              <span className="text-[9px] text-slate-400 block font-bold uppercase">Phone</span>
              <span className="font-semibold text-white truncate block">{currentItem.phone || 'N/A'}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 block font-bold uppercase">Property</span>
              <span className="font-semibold text-amber-200 truncate block">{currentItem.property}</span>
            </div>
            {currentItem.assignedSalesRepresentative?.name && (
              <div className="col-span-2 pt-1 border-t border-slate-700/60 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Sales Rep:</span>
                <span className="font-bold text-emerald-400">{currentItem.assignedSalesRepresentative.name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => handleDismiss(currentItem.id)}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Dismiss
            </button>
            {isMulti && (
              <button
                onClick={handleDismissAll}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 text-xs font-bold rounded-xl transition-colors cursor-pointer border border-amber-500/30"
                title="Dismiss all reminders for 10 minutes"
              >
                Dismiss All
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {isMulti && (
              <button
                onClick={() => setActiveIndex((prev) => (prev + 1) % reminders.length)}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 rounded-xl cursor-pointer border border-amber-500/30"
                title="Next lead alert"
              >
                Next ({reminders.length})
              </button>
            )}

            {!isAdmin && (
              <button
                onClick={() => {
                  if (onOpenQualifyModal) onOpenQualifyModal(currentItem);
                  handleDismiss(currentItem.id);
                }}
                className="px-4 py-1.5 bg-emerald-600 active:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center space-x-1 shadow-md"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Call Lead</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DESKTOP VIEW: Full Rich Toast Card (>=640px)                             */}
      {/* ========================================================================= */}
      <div className="hidden sm:block bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-4 shadow-2xl border-2 border-amber-500/80 relative overflow-hidden animate-slideUp">
        {/* Top Accent Strip */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 animate-pulse" />

        {/* Card Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 shrink-0">
              <Bell className="w-4 h-4 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                  Uncontacted Lead Alert
                </span>
                {isMulti && (
                  <span className="text-[10px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded-full">
                    {activeIndex + 1} of {reminders.length}
                  </span>
                )}
              </div>
              <h4 className="font-extrabold text-white text-sm tracking-tight mt-0.5">
                {isAdmin ? 'Employee Uncontacted Reminder' : 'Immediate Action Required'}
              </h4>
            </div>
          </div>

          {/* Dismiss Button */}
          <button
            onClick={() => handleDismiss(currentItem.id)}
            title="Dismiss reminder for 10 minutes"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Lead Content Body */}
        <div className="py-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-base font-extrabold text-white truncate max-w-[200px]">
              {currentItem.name}
            </span>
            <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-300 bg-amber-950/80 border border-amber-700/60 px-2 py-0.5 rounded-full">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>Assigned {currentItem.elapsedMinutes}m ago</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/60">
            <div>
              <span className="text-[10px] text-slate-400 block font-bold uppercase">Phone</span>
              <span className="font-semibold text-white truncate block">{currentItem.phone || 'N/A'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-bold uppercase">Project / Property</span>
              <span className="font-semibold text-white truncate block">{currentItem.property}</span>
            </div>
            {currentItem.assignedSalesRepresentative && (
              <div className="col-span-2 pt-1 border-t border-slate-700/60 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Assigned Sales Rep:</span>
                <span className="font-bold text-emerald-400 flex items-center space-x-1">
                  <User className="w-3 h-3" />
                  <span>{currentItem.assignedSalesRepresentative.name}</span>
                </span>
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-300 italic">
            {isAdmin
              ? `⚠️ Sales Rep "${currentItem.assignedSalesRepresentative?.name || 'Employee'}" has not contacted this lead within 10 minutes of assignment.`
              : '⚠️ This lead has not been called within 10 minutes of assignment. Please log call response.'}
          </p>
        </div>

        {/* Card Footer Actions */}
        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => handleDismiss(currentItem.id)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Dismiss (10m)
            </button>
            {isMulti && (
              <button
                onClick={handleDismissAll}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 text-xs font-bold rounded-lg transition-colors cursor-pointer border border-amber-500/30"
                title="Dismiss all reminders for 10 minutes"
              >
                Dismiss All
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {isMulti && (
              <button
                onClick={() => setActiveIndex((prev) => (prev + 1) % reminders.length)}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded-lg cursor-pointer"
                title="Next lead alert"
              >
                Next ({reminders.length})
              </button>
            )}

            {!isAdmin && (
              <button
                onClick={() => {
                  if (onOpenQualifyModal) onOpenQualifyModal(currentItem);
                  handleDismiss(currentItem.id);
                }}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-1 shadow-md"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Call Lead</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};


import React, { useState, useEffect, useCallback } from 'react';
import { UserPlus, X, Clock, ShieldAlert, ChevronRight, UserCheck } from 'lucide-react';
import { getUnassignedReminders } from '../../services/leadService';
import { useAuth } from '../../context/AuthContext';
import sseClient from '../../services/sseService';

const DISMISS_DURATION_MS = 10 * 60 * 1000; // 10 Minutes Recurrence Cycle
const STORAGE_KEY = 'evernest_dismissed_unassigned_reminders';

export const UnassignedLeadReminderToast = ({ onOpenAssignModal }) => {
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

  const isAdmin = user?.role === 'ADMIN';

  const filterActiveReminders = useCallback((rawList) => {
    const now = Date.now();
    return (rawList || []).filter((item) => {
      const dismissedAt = dismissedMap[item.id];
      if (!dismissedAt) return true;
      return now - dismissedAt >= DISMISS_DURATION_MS;
    });
  }, [dismissedMap]);

  const fetchReminders = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const data = await getUnassignedReminders();
      if (data && data.success) {
        setReminders(filterActiveReminders(data.reminders || []));
      }
    } catch (err) {
      console.error('Failed to fetch unassigned reminders:', err);
    }
  }, [user, isAdmin, filterActiveReminders]);

  useEffect(() => {
    if (!isAdmin) return;

    fetchReminders();

    // Listen to real-time unassigned lead updates pushed from backend via SSE
    const unsubList = sseClient.on('unassigned_reminders', (data) => {
      if (Array.isArray(data)) {
        setReminders(filterActiveReminders(data));
      }
    });

    const unsubAlert = sseClient.on('unassigned_lead_alert', () => {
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
  }, [isAdmin, fetchReminders, filterActiveReminders]);

  const handleDismiss = (leadId) => {
    const now = Date.now();
    const newMap = { ...dismissedMap, [leadId]: now };
    setDismissedMap(newMap);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newMap));
    } catch (e) {
      console.error('Failed to save unassigned dismissal to localStorage:', e);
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
      console.error('Failed to save unassigned dismissal to localStorage:', e);
    }
    setReminders([]);
    setActiveIndex(0);
  };

  if (!user || !isAdmin || reminders.length === 0) return null;

  const currentItem = reminders[activeIndex] || reminders[0];
  const isMulti = reminders.length > 1;

  return (
    <div className="w-full sm:fixed sm:bottom-5 sm:left-5 sm:z-50 sm:w-96 select-none pointer-events-auto">
      {/* ========================================================================= */}
      {/* MOBILE VIEW: Top Notification Card (<640px)                               */}
      {/* ========================================================================= */}
      <div className="sm:hidden bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-4 shadow-2xl border-2 border-purple-500/80 relative overflow-hidden animate-slideDown">
        {/* Top Accent Strip */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-purple-500 via-indigo-500 to-purple-500 animate-pulse" />

        {/* Top Bar: Icon + Alert Badge + Pagination + Close Button */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2.5">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/40 shrink-0">
              <UserPlus className="w-4 h-4 animate-bounce" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded border border-purple-500/30">
              Unassigned Lead Alert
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
            <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-purple-300 bg-purple-950/90 border border-purple-700/60 px-2 py-0.5 rounded-full shrink-0">
              <Clock className="w-3 h-3 text-purple-400" />
              <span>{currentItem.elapsedMinutes}m ago</span>
            </span>
          </div>

          {/* Lead Property & Phone Details Box */}
          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-800/90 p-2.5 rounded-xl border border-slate-700/60">
            <div>
              <span className="text-[9px] text-slate-400 block font-bold uppercase">Phone</span>
              <span className="font-semibold text-white truncate block">{currentItem.phone || 'N/A'}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 block font-bold uppercase">Property</span>
              <span className="font-semibold text-purple-200 truncate block">{currentItem.property}</span>
            </div>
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
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-purple-300 hover:text-purple-200 text-xs font-bold rounded-xl transition-colors cursor-pointer border border-purple-500/30"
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
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-purple-300 rounded-xl cursor-pointer border border-purple-500/30"
                title="Next lead alert"
              >
                Next ({reminders.length})
              </button>
            )}

            <button
              onClick={() => {
                if (onOpenAssignModal) onOpenAssignModal(currentItem);
                handleDismiss(currentItem.id);
              }}
              className="px-4 py-1.5 bg-purple-600 active:bg-purple-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center space-x-1 shadow-md"
            >
              <UserCheck className="w-4 h-4" />
              <span>Assign Rep</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DESKTOP VIEW: Full Rich Toast Card (>=640px)                             */}
      {/* ========================================================================= */}
      <div className="hidden sm:block bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-4 shadow-2xl border-2 border-purple-500/80 relative overflow-hidden animate-slideUp">
        {/* Top Accent Strip */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-indigo-500 to-purple-500 animate-pulse" />

        {/* Card Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/40 shrink-0">
              <UserPlus className="w-4 h-4 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded border border-purple-500/30">
                  Unassigned Lead Alert (Admin)
                </span>
                {isMulti && (
                  <span className="text-[10px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded-full">
                    {activeIndex + 1} of {reminders.length}
                  </span>
                )}
              </div>
              <h4 className="font-extrabold text-white text-sm tracking-tight mt-0.5">
                Assign Sales Representative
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
            <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-purple-300 bg-purple-950/80 border border-purple-700/60 px-2 py-0.5 rounded-full">
              <Clock className="w-3 h-3 text-purple-400" />
              <span>Created {currentItem.elapsedMinutes}m ago</span>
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
            <div className="col-span-2 pt-1 border-t border-slate-700/60 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Source:</span>
              <span className="font-bold text-purple-300">{currentItem.source || 'Manual Entry'}</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-300 italic">
            ⚠️ This lead has not been assigned to a Sales Rep within 10 minutes. Please assign now.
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
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-purple-300 hover:text-purple-200 text-xs font-bold rounded-lg transition-colors cursor-pointer border border-purple-500/30"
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

            <button
              onClick={() => {
                if (onOpenAssignModal) onOpenAssignModal(currentItem);
                handleDismiss(currentItem.id);
              }}
              className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-1 shadow-md"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Assign Rep</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckSquare,
  Search,
  X,
  RefreshCw,
  Clock,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { getTasks, updateTaskStatus } from '../../services/taskService';
import { useAuth } from '../../context/AuthContext';

export const SalesTasksPage = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, PENDING, ACKNOWLEDGED, COMPLETED
  const [updatingTaskId, setUpdatingTaskId] = useState(null);

  const fetchMyTasks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getTasks();
      if (res && res.success) {
        setTasks(res.tasks || []);
      }
    } catch (err) {
      console.error('Error fetching assigned tasks:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMyTasks();
  }, [fetchMyTasks]);

  const handleSetStatus = async (taskId, targetStatus) => {
    try {
      setUpdatingTaskId(taskId);
      const res = await updateTaskStatus(taskId, targetStatus);
      if (res && res.success) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: targetStatus,
                  completedAt: targetStatus === 'COMPLETED' ? new Date().toISOString() : null
                }
              : t
          )
        );
      }
    } catch (err) {
      console.error('Failed to update task status:', err);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    const query = search.toLowerCase();
    const matchesSearch = t.title.toLowerCase().includes(query) || t.description.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === 'ALL'
        ? true
        : statusFilter === 'COMPLETED'
        ? t.status === 'COMPLETED'
        : statusFilter === 'ACKNOWLEDGED'
        ? t.status === 'ACKNOWLEDGED'
        : (t.status === 'PENDING' || !t.status);
    return matchesSearch && matchesStatus;
  });

  const pendingCount = tasks.filter((t) => t.status === 'PENDING' || (!t.status && t.status !== 'COMPLETED' && t.status !== 'ACKNOWLEDGED')).length;
  const acknowledgedCount = tasks.filter((t) => t.status === 'ACKNOWLEDGED').length;
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;

  return (
    <PortalLayout
      title="My Assigned Tasks"
      breadcrumb="Sales Portal / My Tasks"
    >
      <div className="space-y-6 select-none">
        {/* Banner Header */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
              <CheckSquare className="w-4 h-4 text-blue-400" />
              <span>Personal Task Directory</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">My Tasks</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 max-w-2xl font-medium">
              View and execute tasks assigned specifically to your account by administration.
            </p>
          </div>
          <div className="z-10 shrink-0 flex flex-wrap gap-2">
            <span className="px-3.5 py-2 rounded-xl bg-[#162238] border border-slate-700 text-blue-200 text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              Assigned To: {user?.name || 'Sales Rep'}
            </span>
          </div>
        </div>

        {/* Controls Bar: Search, Filter Tabs & Refresh */}
        <div className="bg-white rounded-2xl p-4 border border-crm-border shadow-card flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            {/* Search */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your tasks..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 text-xs text-slate-800 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500 focus:bg-white transition-all font-medium"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Status Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-full sm:w-auto justify-center">
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All ({tasks.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('PENDING')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === 'PENDING' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Pending ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('ACKNOWLEDGED')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === 'ACKNOWLEDGED' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Acknowledged ({acknowledgedCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('COMPLETED')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === 'COMPLETED' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Done ({completedCount})
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
            <button
              onClick={fetchMyTasks}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer flex items-center space-x-1 text-xs font-semibold"
              title="Refresh Tasks"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-purple-600' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Task Cards Grid */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-crm-border p-12 text-center text-slate-500 font-semibold">
            <div className="flex items-center justify-center space-x-2">
              <RefreshCw className="w-5 h-5 animate-spin text-purple-600" />
              <span>Loading your assigned tasks...</span>
            </div>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-crm-border p-12 text-center text-slate-400 font-medium">
            <CheckSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">No tasks found.</p>
            <p className="text-xs text-slate-400 mt-1">You currently have no task assignments matching your filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTasks.map((task) => {
              const isCompleted = task.status === 'COMPLETED';
              const isAcknowledged = task.status === 'ACKNOWLEDGED';
              const isPending = !isCompleted && !isAcknowledged;
              const isUpdating = updatingTaskId === task.id;

              return (
                <div
                  key={task.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                    isCompleted
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : isAcknowledged
                      ? 'border-blue-200 bg-blue-50/15'
                      : 'border-slate-200'
                  }`}
                >
                  <div>
                    {/* Header: Title & Status Badge */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center space-x-2">
                        <div
                          className={`p-2 rounded-xl border shrink-0 ${
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                              : isAcknowledged
                              ? 'bg-blue-100 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-600 border-amber-100'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : isAcknowledged ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <CheckSquare className="w-4 h-4" />
                          )}
                        </div>
                        <h3
                          className={`font-extrabold text-base leading-snug ${
                            isCompleted ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </h3>
                      </div>

                      {/* Status Badge */}
                      <span
                        className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-full shrink-0 flex items-center gap-1 ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : isAcknowledged
                            ? 'bg-blue-100 text-blue-800 border border-blue-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {isCompleted ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Done</span>
                          </>
                        ) : isAcknowledged ? (
                          <>
                            <Eye className="w-3 h-3 text-blue-600" />
                            <span>Acknowledged</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3 text-amber-600" />
                            <span>Pending</span>
                          </>
                        )}
                      </span>
                    </div>

                    {/* Task Description */}
                    <p className="text-xs text-slate-600 font-normal leading-relaxed mb-4 bg-slate-50 p-3.5 rounded-xl border border-slate-100 whitespace-pre-wrap">
                      {task.description}
                    </p>
                  </div>

                  {/* Mark Status Action Bar & Footer Info */}
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-1.5 text-slate-500 font-medium text-[11px]">
                        <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                        <span>Assigned By: <strong className="text-slate-800">{task.createdBy?.name || 'Admin'}</strong></span>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center space-x-2">
                        {isUpdating ? (
                          <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 bg-slate-100 flex items-center space-x-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Updating...</span>
                          </span>
                        ) : isCompleted ? (
                          <button
                            type="button"
                            onClick={() => handleSetStatus(task.id, 'PENDING')}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 shadow-2xs hover:scale-105 active:scale-95"
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                            <span>Mark Pending</span>
                          </button>
                        ) : (
                          <>
                            {/* Option for Acknowledged */}
                            {isPending && (
                              <button
                                type="button"
                                onClick={() => handleSetStatus(task.id, 'ACKNOWLEDGED')}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer bg-blue-600 hover:bg-blue-700 text-white shadow-xs hover:scale-105 active:scale-95"
                                title="Acknowledge you have read and seen this task"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Acknowledge</span>
                              </button>
                            )}

                            {/* Mark as Done */}
                            <button
                              type="button"
                              onClick={() => handleSetStatus(task.id, 'COMPLETED')}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 hover:scale-105 active:scale-95"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark as Done</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>Created: {new Date(task.createdAt).toLocaleDateString()}</span>
                      </div>
                      {isCompleted && task.completedAt && (
                        <span className="text-emerald-700 font-semibold bg-emerald-100/60 px-2 py-0.5 rounded-md">
                          Done: {new Date(task.completedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

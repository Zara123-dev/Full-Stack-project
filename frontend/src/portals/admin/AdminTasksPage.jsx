import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckSquare,
  Plus,
  Search,
  User,
  Trash2,
  Edit2,
  X,
  AlertTriangle,
  RefreshCw,
  Clock,
  UserCheck,
  Users,
  Globe,
  CheckCircle2,
  AlertCircle,
  Eye
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { getTasks, createTask, updateTask, deleteTask } from '../../services/taskService';
import { getSystemUsers } from '../../services/leadService';
import { useAuth } from '../../context/AuthContext';

export const AdminTasksPage = () => {
  const { user: currentUser } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, PENDING, COMPLETED

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [assignMode, setAssignMode] = useState('SINGLE'); // 'SINGLE', 'MULTIPLE', 'ALL'
  const [selectedRepIds, setSelectedRepIds] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    assignedToId: ''
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete State
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [tasksRes, usersRes] = await Promise.all([
        getTasks(),
        getSystemUsers()
      ]);

      if (tasksRes && tasksRes.success) {
        setTasks(tasksRes.tasks || []);
      }

      if (usersRes && usersRes.success && usersRes.users) {
        // Filter users to Sales Representatives (and Managers if needed)
        const reps = usersRes.users.filter(
          (u) => u.role === 'SALES_REPRESENTATIVE' || u.role === 'MANAGER'
        );
        setSalesReps(reps.length > 0 ? reps : usersRes.users);
      }
    } catch (err) {
      console.error('Failed to fetch tasks/users:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenCreateModal = () => {
    setEditingTask(null);
    setAssignMode('SINGLE');
    setSelectedRepIds([]);
    setFormData({
      title: '',
      description: '',
      assignedToId: salesReps.length > 0 ? salesReps[0].id : ''
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (task) => {
    setEditingTask(task);
    setAssignMode('SINGLE');
    setFormData({
      title: task.title,
      description: task.description,
      assignedToId: task.assignedToId
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleToggleRepSelect = (repId) => {
    setSelectedRepIds((prev) =>
      prev.includes(repId) ? prev.filter((id) => id !== repId) : [...prev, repId]
    );
  };

  const handleSelectAllReps = () => {
    if (selectedRepIds.length === salesReps.length) {
      setSelectedRepIds([]);
    } else {
      setSelectedRepIds(salesReps.map((r) => r.id));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Task Title is required.');
      return;
    }
    if (!formData.description.trim()) {
      setFormError('Task Description is required.');
      return;
    }

    let payload = {
      title: formData.title,
      description: formData.description
    };

    if (editingTask) {
      payload.assignedToId = formData.assignedToId;
    } else {
      if (assignMode === 'ALL') {
        payload.assignAll = true;
      } else if (assignMode === 'MULTIPLE') {
        if (selectedRepIds.length === 0) {
          setFormError('Please select at least one employee from the list.');
          return;
        }
        payload.assignedToIds = selectedRepIds;
      } else {
        if (!formData.assignedToId) {
          setFormError('Please select an assigned employee.');
          return;
        }
        payload.assignedToId = formData.assignedToId;
      }
    }

    try {
      setSubmitting(true);
      setFormError('');

      if (editingTask) {
        await updateTask(editingTask.id, payload);
      } else {
        await createTask(payload);
      }

      setIsModalOpen(false);
      await fetchData();
    } catch (err) {
      console.error('Failed to save task:', err);
      setFormError(err.response?.data?.message || err.message || 'Failed to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!taskToDelete) return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }
    try {
      setDeleting(true);
      setDeleteError('');
      await deleteTask(taskToDelete.id);
      setTaskToDelete(null);
      setDeletePassword('');
      await fetchData();
    } catch (err) {
      console.error('Failed to delete task:', err);
      setDeleteError(err.response?.data?.message || err.message || 'Failed to delete task.');
    } finally {
      setDeleting(false);
    }
  };


  const filteredTasks = tasks.filter((t) => {
    const query = search.toLowerCase();
    const titleMatch = t.title.toLowerCase().includes(query);
    const descMatch = t.description.toLowerCase().includes(query);
    const repMatch = t.assignedTo?.name?.toLowerCase().includes(query) || t.assignedTo?.email?.toLowerCase().includes(query);
    const matchesSearch = titleMatch || descMatch || repMatch;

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
      title="Task Management"
      breadcrumb="Admin Portal / Tasks"
    >
      <div className="space-y-6 select-none">
        {/* Banner Header */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
              <CheckSquare className="w-4 h-4 text-blue-400" />
              <span>Admin Task Allocation</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">Sales Rep Task Directory</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 max-w-2xl font-medium">
              Assign tasks directly to Sales Representatives, monitor task distribution, and update active assignments.
            </p>
          </div>
          <div className="z-10 shrink-0">
            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-2 border border-blue-400/30 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Assign New Task</span>
            </button>
          </div>
        </div>

        {/* Controls Bar: Search, Filter Tabs & Refresh */}
        <div className="bg-white rounded-2xl p-4 border border-crm-border shadow-card flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks by title, description, or rep..."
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

            {/* Status Filter Tabs */}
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

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
            <button
              onClick={fetchData}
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
              <span>Loading tasks...</span>
            </div>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-crm-border p-12 text-center text-slate-400 font-medium">
            <CheckSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">No tasks created yet.</p>
            <p className="text-xs text-slate-400 mt-1">Click "Assign New Task" above to assign a task to a Sales Representative.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTasks.map((task) => {
              const isCompleted = task.status === 'COMPLETED';
              const isAcknowledged = task.status === 'ACKNOWLEDGED';

              return (
                <div
                  key={task.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                    isCompleted
                      ? 'border-emerald-200 bg-emerald-50/10'
                      : isAcknowledged
                      ? 'border-blue-200 bg-blue-50/10'
                      : 'border-slate-200'
                  }`}
                >
                  <div>
                    {/* Task Header */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center space-x-2">
                        <div
                          className={`p-2 rounded-xl border shrink-0 ${
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                              : isAcknowledged
                              ? 'bg-blue-100 text-blue-700 border-blue-200'
                              : 'bg-purple-50 text-purple-600 border-purple-100'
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
                        <h3 className={`font-extrabold text-base leading-snug ${isCompleted ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                          {task.title}
                        </h3>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {/* Read-Only Status Badge (Only Sales Reps can update task status) */}
                        <span
                          title="Task status can only be set or updated by the assigned Sales Representative"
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

                        <button
                          onClick={() => handleOpenEditModal(task)}
                          className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Task"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setTaskToDelete(task)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Task Description */}
                    <p className="text-xs text-slate-600 font-normal leading-relaxed mb-4 bg-slate-50 p-3 rounded-xl border border-slate-100 whitespace-pre-wrap">
                      {task.description}
                    </p>
                  </div>

                  {/* Task Footer / Assignee Info */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200 shrink-0">
                        {(task.assignedTo?.name || 'S').charAt(0).toUpperCase()}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-slate-900 font-bold text-xs">{task.assignedTo?.name || 'Unassigned'}</span>
                        <span className="text-[10px] text-slate-400">{task.assignedTo?.email}</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end text-[10px] text-slate-400 font-medium">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{new Date(task.createdAt).toLocaleDateString()}</span>
                      </div>
                      {isCompleted && task.completedAt && (
                        <span className="text-emerald-700 font-semibold bg-emerald-100/60 px-1.5 py-0.5 rounded text-[9px] mt-0.5">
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

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-200">
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center space-x-3 mb-5 pb-3 border-b border-slate-100">
                <div className="p-2.5 rounded-xl bg-purple-100 text-purple-600 border border-purple-200">
                  <CheckSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {editingTask ? 'Edit Task' : 'Assign New Task'}
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">Create a task for a Sales Representative</p>
                </div>
              </div>

              {formError && (
                <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold rounded-xl">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Task Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Task Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Call Client John regarding Parkview Villa"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-purple-500 focus:bg-white font-medium"
                    required
                  />
                </div>

                {/* Task Description */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Task Description <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows="4"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Provide details and instructions for the task..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-purple-500 focus:bg-white font-medium"
                    required
                  />
                </div>

                {/* Assign Target Selection (Only when creating a new task) */}
                {!editingTask && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Assignment Target <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setAssignMode('SINGLE')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                          assignMode === 'SINGLE'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>Single Rep</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAssignMode('MULTIPLE')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                          assignMode === 'MULTIPLE'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Multiple Reps</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAssignMode('ALL')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                          assignMode === 'ALL'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>All Employees</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SINGLE MODE OR EDITING: Dropdown Selector */}
                {(editingTask || assignMode === 'SINGLE') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Assign Employee <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.assignedToId}
                      onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-purple-500 focus:bg-white font-medium cursor-pointer"
                      required
                    >
                      <option value="" disabled>Select Employee</option>
                      {salesReps.map((rep) => (
                        <option key={rep.id} value={rep.id}>
                          {rep.name} ({rep.email}) — {rep.role === 'SALES_REPRESENTATIVE' ? 'Sales Rep' : rep.role}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* MULTIPLE MODE: Checkbox List */}
                {!editingTask && assignMode === 'MULTIPLE' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">
                        Select Employees ({selectedRepIds.length} Selected) <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleSelectAllReps}
                        className="text-[11px] font-bold text-purple-600 hover:text-purple-800 hover:underline cursor-pointer"
                      >
                        {selectedRepIds.length === salesReps.length ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>
                    <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 bg-slate-50 space-y-1.5 divide-y divide-slate-100">
                      {salesReps.map((rep) => {
                        const isChecked = selectedRepIds.includes(rep.id);
                        return (
                          <label
                            key={rep.id}
                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors pt-1.5 ${
                              isChecked ? 'bg-purple-50/80 text-purple-900 font-bold' : 'hover:bg-slate-100 text-slate-700 font-medium'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleRepSelect(rep.id)}
                                className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 border-slate-300"
                              />
                              <div>
                                <p className="text-xs">{rep.name}</p>
                                <p className="text-[10px] text-slate-400 font-normal">{rep.email}</p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-200 text-slate-700">
                              {rep.role === 'SALES_REPRESENTATIVE' ? 'Sales Rep' : rep.role}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ALL MODE: Banner Notice */}
                {!editingTask && assignMode === 'ALL' && (
                  <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-xl text-xs font-semibold text-purple-900 flex items-center space-x-2.5 animate-fadeIn">
                    <Globe className="w-5 h-5 text-purple-600 shrink-0" />
                    <div>
                      <strong className="block font-bold">Assign Task to ALL {salesReps.length} Employees</strong>
                      <span className="text-[11px] text-purple-700 font-medium">
                        This task will be automatically created and assigned to all sales representatives & managers in 1 click. Each employee will receive an instant notification.
                      </span>
                    </div>
                  </div>
                )}

                <div className="pt-3 flex items-center justify-end space-x-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer flex items-center space-x-1.5"
                  >
                    {submitting ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>{editingTask ? 'Save Changes' : 'Assign Task'}</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {taskToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-slate-900">Delete Task?</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Are you sure you want to delete <span className="font-bold text-slate-900">"{taskToDelete.title}"</span>?
                    This action cannot be undone.
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Admin Security Password:
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => { setDeletePassword(e.target.value); setDeleteError(''); }}
                  placeholder="Enter deletion password..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                />
              </div>

              {deleteError && (
                <div className="mt-3 p-2 bg-red-50 text-red-600 text-xs rounded border border-red-200 font-medium">
                  {deleteError}
                </div>
              )}

              <div className="mt-6 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => { setTaskToDelete(null); setDeletePassword(''); setDeleteError(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5"
                >
                  {deleting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Task</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

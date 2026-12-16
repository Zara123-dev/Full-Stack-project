import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCheck,
  UserPlus,
  Award,
  TrendingUp,
  Target,
  Search,
  Filter,
  CheckCircle2,
  Users,
  Briefcase,
  Star,
  ChevronRight,
  ShieldCheck,
  X,
  Phone,
  Mail,
  Zap,
  BarChart3,
  Calendar,
  DollarSign,
  Trash2,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { MetricCard } from '../../components/common/MetricCard';
import { deleteTeamMember, getEmployeePerformance } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';

export const AdminEmployeePerformancePage = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [loading, setLoading] = useState(true);

  // Delete modal state
  const [empToDelete, setEmpToDelete] = useState(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Checkbox selection state
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [isDeleteSelectedOpen, setIsDeleteSelectedOpen] = useState(false);

  // Dynamic Employee Performance Dataset (Fetched from backend DB)
  const [employeeData, setEmployeeData] = useState([]);

  const fetchPerformanceData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getEmployeePerformance({
        period: periodFilter,
        startDate,
        endDate
      });
      if (res && res.success && res.employees) {
        setEmployeeData(res.employees);
      }
    } catch (err) {
      console.error('Error fetching employee performance metrics:', err);
    } finally {
      setLoading(false);
    }
  }, [periodFilter, startDate, endDate]);

  useEffect(() => {
    fetchPerformanceData();
  }, [fetchPerformanceData]);

  const handleDeleteEmployee = async () => {
    if (!empToDelete) return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }
    try {
      setDeleting(true);
      setDeleteError('');
      await deleteTeamMember(empToDelete.id);
      setSelectedEmpIds((prev) => prev.filter((id) => id !== empToDelete.id));
      setEmpToDelete(null);
      setDeletePassword('');
      await fetchPerformanceData();
    } catch (err) {
      console.error('Failed to delete employee:', err);
      setDeleteError(err.message || 'Failed to delete employee.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteBulkSelected = async () => {
    if (selectedEmpIds.length === 0) return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }
    try {
      setDeleting(true);
      setDeleteError('');
      // Filter out self if accidentally selected
      const idsToDelete = selectedEmpIds.filter((id) => {
        const target = employeeData.find((e) => e.id === id);
        return !(
          (currentUser?.id && target?.id === currentUser.id) ||
          (currentUser?.email && target?.email?.toLowerCase() === currentUser.email?.toLowerCase())
        );
      });
      await Promise.all(idsToDelete.map((id) => deleteTeamMember(id)));
      setSelectedEmpIds([]);
      setIsDeleteSelectedOpen(false);
      setDeletePassword('');
      await fetchPerformanceData();
    } catch (err) {
      console.error('Failed to delete selected employees:', err);
      setDeleteError(err.message || 'Failed to delete selected employees.');
    } finally {
      setDeleting(false);
    }
  };

  // Filtered employees
  const filteredEmployees = employeeData.filter((emp) => {
    const matchesSearch =
      emp.name.toLowerCase().includes(search.toLowerCase()) ||
      emp.email.toLowerCase().includes(search.toLowerCase()) ||
      emp.phone.includes(search);

    const matchesRole = roleFilter === 'ALL' || emp.role === roleFilter;

    let matchesTier = true;
    if (tierFilter === 'TOP') matchesTier = emp.progress >= 75;
    else if (tierFilter === 'HIGH') matchesTier = emp.progress >= 55 && emp.progress < 75;
    else if (tierFilter === 'STEADY') matchesTier = emp.progress >= 35 && emp.progress < 55;
    else if (tierFilter === 'NEEDS_FOCUS') matchesTier = emp.progress < 35;

    return matchesSearch && matchesRole && matchesTier;
  });

  const toggleSelectAll = () => {
    if (filteredEmployees.length > 0 && selectedEmpIds.length === filteredEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(filteredEmployees.map((e) => e.id));
    }
  };

  const toggleSelectEmp = (id) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Derived metrics
  const totalEmployees = employeeData.length;
  const topPerformer = [...employeeData].sort((a, b) => b.progress - a.progress)[0];

  return (
    <PortalLayout
      title="Employee Performance & Productivity"
      breadcrumb="Admin Portal / Employee Performance"
    >
      <div className="space-y-8 select-none">
        {/* Banner Header — Matched to Sidebar Theme */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
              <UserCheck className="w-4 h-4 text-blue-400" />
              <span>Team Performance Dashboard</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">Employee Performance Directory</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 max-w-2xl font-medium">
              Monitor team conversion velocity, lead funnel progression, closing ratios, and sales representative scorecards.
            </p>
          </div>
          <div className="z-10 flex flex-wrap items-center gap-3 shrink-0">
            <span className="px-3.5 py-2 rounded-xl bg-[#162238] border border-slate-700 text-blue-200 text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              Top Team: {topPerformer?.name || 'N/A'} ({topPerformer?.progress || 0}%)
            </span>
            <button
              onClick={() => navigate('/admin/team-management')}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-1.5 border border-blue-400/30 active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Add Team Member</span>
            </button>
          </div>
        </div>

        {/* Controls Bar: Search & Role/Tier Filters */}
        <div className="bg-white rounded-2xl p-4 border border-crm-border shadow-card flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee by name, email..."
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

          {/* Filter Dropdowns & Period Controls */}
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
            {selectedEmpIds.length > 0 && (
              <button
                type="button"
                onClick={() => { setDeleteError(''); setIsDeleteSelectedOpen(true); }}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-xs animate-pulse"
                title={`Delete ${selectedEmpIds.length} selected employee(s)`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedEmpIds.length})</span>
              </button>
            )}

            {/* Performance Period Filter */}
            <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-semibold bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-4 h-4 text-purple-600" />
              <span>Period:</span>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                className="bg-transparent text-xs text-slate-800 font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Time</option>
                <option value="WEEKLY">Weekly (Last 7 Days)</option>
                <option value="MONTHLY">Monthly (Last 30 Days)</option>
                <option value="CUSTOM">Custom Date Range</option>
              </select>
            </div>

            {periodFilter === 'CUSTOM' && (
              <div className="flex items-center space-x-1.5">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl px-2 py-1.5 font-medium focus:outline-none focus:border-purple-500 cursor-pointer"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl px-2 py-1.5 font-medium focus:outline-none focus:border-purple-500 cursor-pointer"
                />
              </div>
            )}

            <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-semibold">
              <Filter className="w-4 h-4 text-purple-600" />
              <span>Role:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-purple-500 cursor-pointer"
              >
                <option value="ALL">All Roles</option>
                <option value="Manager">Manager</option>
                <option value="Sales Rep">Sales Rep</option>
              </select>
            </div>

            <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-semibold">
              <span>Tier:</span>
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-purple-500 cursor-pointer"
              >
                <option value="ALL">All Tiers</option>
                <option value="TOP">Top Performers (&gt;75%)</option>
                <option value="HIGH">High Performers (55-75%)</option>
                <option value="STEADY">Steady Performers (35-55%)</option>
                <option value="NEEDS_FOCUS">Needs Focus (&lt;35%)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Employee Performance Table */}
        <div className="bg-white rounded-2xl border border-crm-border shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-crm-heading text-base tracking-tight">Team Performance Roster</h3>
                <p className="text-[11px] font-medium text-slate-400">Detailed breakdown of lead assignment, site visit conversions, and closed deals</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <span className="px-3 py-1 text-xs font-bold bg-slate-100 text-slate-700 rounded-full border border-slate-200">
                Showing {filteredEmployees.length} of {totalEmployees} Members
              </span>
              <button
                onClick={fetchPerformanceData}
                disabled={loading}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                title="Refresh employee performance metrics"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-crm-sidebar text-slate-200 border-b border-slate-800">
                  <th className="py-4 px-4 text-center w-10">
                    <input
                      type="checkbox"
                      checked={filteredEmployees.length > 0 && selectedEmpIds.length === filteredEmployees.length}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded border-slate-500 text-crm-accent focus:ring-crm-accent cursor-pointer accent-blue-600"
                      title="Select / Deselect all employees"
                    />
                  </th>
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider">Employee Name</th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-wider">Role</th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-wider text-center">Assigned</th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-wider text-center">Qualified</th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-wider text-center">Visits</th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-wider text-center">Nego</th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-wider text-center">Deals</th>
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider">Conversion Progress</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">Status</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium">
                {loading ? (
                  <tr>
                    <td colSpan="11" className="text-center py-12 text-slate-500 font-semibold">
                      <div className="flex items-center justify-center space-x-2">
                        <RefreshCw className="w-5 h-5 animate-spin text-purple-600" />
                        <span>Loading live employee performance metrics from database...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan="11" className="text-center py-12 text-slate-400 font-semibold">
                      No team members found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isSelected = selectedEmpIds.includes(emp.id);
                    return (
                      <tr key={emp.id} className={`transition-colors ${isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'}`}>
                        <td className="py-4 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectEmp(emp.id)}
                            className="w-4 h-4 rounded border-slate-300 text-crm-accent focus:ring-crm-accent cursor-pointer accent-blue-600"
                          />
                        </td>
                        <td className="px-5 py-4 font-bold text-crm-heading whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-slate-900 font-bold text-sm">{emp.name}</span>
                            <span className="text-[11px] font-normal text-slate-400">{emp.email}</span>
                          </div>
                        </td>
                        <td className="px-3 py-4 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${emp.role === 'Manager'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}>
                            {emp.role}
                          </span>
                        </td>
                        <td className="px-3 py-4 text-center text-slate-700 font-bold">{emp.assigned}</td>
                        <td className="px-3 py-4 text-center">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/60">
                            {emp.qualified}
                          </span>
                        </td>
                        <td className="px-3 py-4 text-center text-slate-600">{emp.visits}</td>
                        <td className="px-3 py-4 text-center text-slate-600">{emp.nego}</td>
                        <td className="px-3 py-4 text-center">
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 font-bold border border-teal-200/60">
                            {emp.deals}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-24 bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200/60">
                              <div
                                className="bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 h-full rounded-full transition-all duration-500"
                                style={{ width: `${emp.progress}%` }}
                              />
                            </div>
                            <span className="text-xs font-extrabold text-slate-800 font-mono">{emp.progress}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold border ${emp.status === 'Top Performer'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : emp.status === 'High Performer'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : emp.status === 'Needs Focus'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                            {emp.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => setSelectedAgent(emp)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-all flex items-center space-x-1 cursor-pointer"
                            >
                              <span>Scorecard</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>

                            {((currentUser?.id && emp.id === currentUser.id) || (currentUser?.email && emp.email?.toLowerCase() === currentUser.email?.toLowerCase())) ? (
                              <span
                                className="p-1.5 text-slate-300 border border-slate-200 rounded-lg cursor-not-allowed inline-flex items-center"
                                title="You cannot delete your logged-in account"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                              </span>
                            ) : (
                              <button
                                onClick={() => { setDeleteError(''); setEmpToDelete(emp); }}
                                title="Delete Employee"
                                className="p-1.5 text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 hover:border-rose-600 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Individual Agent Scorecard Modal */}
        {selectedAgent && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
              {/* Close Button */}
              <button
                onClick={() => setSelectedAgent(null)}
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Header */}
              <div className="flex items-center space-x-3 mb-5 pb-4 border-b border-slate-100">
                <div className="p-3 rounded-2xl bg-purple-100 text-purple-600 border border-purple-200">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-xl font-extrabold text-slate-900">{selectedAgent.name}</h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                      {selectedAgent.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">{selectedAgent.email} • {selectedAgent.phone}</p>
                </div>
              </div>

              {/* Performance Score & Key Stats */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Performance Score</span>
                  <div className="flex items-baseline space-x-1.5 mt-0.5">
                    <span className="text-2xl font-extrabold text-slate-900 font-mono">{selectedAgent.progress}%</span>
                    <span className="text-xs font-bold text-purple-700">({selectedAgent.status})</span>
                  </div>
                  <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div className="bg-purple-600 h-full rounded-full" style={{ width: `${selectedAgent.progress}%` }} />
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Deals Closed</span>
                  <span className="text-2xl font-extrabold text-emerald-600 font-mono">{selectedAgent.deals} Deals</span>
                  <span className="text-[11px] text-slate-500 block font-medium mt-1">PKR {(selectedAgent.dealVolume / 1000000).toFixed(1)}M Volume</span>
                </div>
              </div>

              {/* Current Stage Breakdown */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2 mb-5">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">Funnel Stage Progression</span>
                <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
                  <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                    <span className="block font-bold text-slate-900">{selectedAgent.assigned}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Assigned</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                    <span className="block font-bold text-blue-600">{selectedAgent.qualified}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Qualified</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                    <span className="block font-bold text-sky-600">{selectedAgent.visits}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Visits</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                    <span className="block font-bold text-amber-600">{selectedAgent.nego}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Nego</span>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                    <span className="block font-bold text-emerald-600">{selectedAgent.deals}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Deals</span>
                  </div>
                </div>
              </div>

              {/* Conversion Rates Breakdown */}
              <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100 space-y-2 mb-6">
                <span className="text-xs font-bold text-purple-900 uppercase tracking-wider block mb-2">Conversion Rates & Funnel Efficiency</span>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-purple-100">
                    <span className="text-slate-600 font-medium">Qualification Rate (Qualified / Assigned)</span>
                    <span className="font-extrabold text-blue-700 font-mono">{selectedAgent.rates?.qualificationRate || 0}%</span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-purple-100">
                    <span className="text-slate-600 font-medium">Visit Rate (Visits / Qualified)</span>
                    <span className="font-extrabold text-sky-700 font-mono">{selectedAgent.rates?.visitRate || 0}%</span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-purple-100">
                    <span className="text-slate-600 font-medium">Negotiation Rate (Nego / Visits)</span>
                    <span className="font-extrabold text-amber-700 font-mono">{selectedAgent.rates?.negotiationRate || 0}%</span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-purple-100">
                    <span className="text-slate-600 font-medium">Closing Rate (Deals / Nego)</span>
                    <span className="font-extrabold text-emerald-700 font-mono">{selectedAgent.rates?.closingRate || 0}%</span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-emerald-50 rounded-lg border border-emerald-200">
                    <span className="text-emerald-900 font-bold">Overall Conversion (Deals / Assigned)</span>
                    <span className="font-extrabold text-emerald-700 font-mono">{selectedAgent.rates?.overallConversion || 0}%</span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex justify-end">
                <button
                  onClick={() => setSelectedAgent(null)}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
                >
                  Close Scorecard
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Selected Employees Modal */}
        {isDeleteSelectedOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-slate-900">Delete Selected Employee Accounts?</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Are you sure you want to delete <span className="font-bold text-rose-600">{selectedEmpIds.length} selected employee(s)</span>?
                    These accounts will be permanently removed from system access.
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
                  onClick={() => { setIsDeleteSelectedOpen(false); setDeletePassword(''); setDeleteError(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteBulkSelected}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5"
                >
                  {deleting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Deleting Selected...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete {selectedEmpIds.length} Employees</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {empToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-slate-900">Delete Employee Account?</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Are you sure you want to delete <span className="font-bold text-slate-900">"{empToDelete.name}"</span> ({empToDelete.email})?
                    This account will be permanently removed from system access.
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
                  onClick={() => { setEmpToDelete(null); setDeletePassword(''); setDeleteError(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteEmployee}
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
                      <span>Delete Employee</span>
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

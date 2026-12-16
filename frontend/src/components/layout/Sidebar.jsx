import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Globe,
  UserCheck,
  UserPlus,
  Briefcase,
  ChevronRight,
  Building2,
  FileSpreadsheet,
  LogOut,
  Users,
  MapPin,
  Handshake,
  Trophy,
  LayoutDashboard,
  CheckCircle2,
  UserCog,
  X,
  XCircle,
  CheckSquare,
  Calendar,
  Filter,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSidebarStageAnalytics } from '../../services/leadService';

export const Sidebar = ({ isOpen = false, onClose = () => { } }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [stageAnalytics, setStageAnalytics] = useState({
    allLeads: '100%',
    qualified: '0%',
    siteVisits: '0%',
    negotiation: '0%',
    closedDeals: '0%',
    disqualified: '0%'
  });

  // Admin Sidebar Percentage Timeframe Filter (Default: 'ALL')
  const [timeframe, setTimeframe] = useState('ALL'); // 'ALL', 'LAST_3_MONTHS', 'CUSTOM'
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [appliedCustomDates, setAppliedCustomDates] = useState({ startDate: '', endDate: '' });
  const [loadingStats, setLoadingStats] = useState(false);

  const startDateRef = React.useRef(null);
  const endDateRef = React.useRef(null);

  const openStartDatePicker = () => {
    try {
      if (startDateRef.current && typeof startDateRef.current.showPicker === 'function') {
        startDateRef.current.showPicker();
      } else if (startDateRef.current) {
        startDateRef.current.focus();
      }
    } catch (_) {
      startDateRef.current?.focus();
    }
  };

  const openEndDatePicker = () => {
    try {
      if (endDateRef.current && typeof endDateRef.current.showPicker === 'function') {
        endDateRef.current.showPicker();
      } else if (endDateRef.current) {
        endDateRef.current.focus();
      }
    } catch (_) {
      endDateRef.current?.focus();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const userRole = user?.role || 'ADMIN';
  const profilePath =
    userRole === 'ADMIN'
      ? '/admin/profile'
      : userRole === 'MANAGER'
        ? '/manager/profile'
        : '/sales/profile';

  const fetchStats = useCallback(async () => {
    try {
      setLoadingStats(true);
      const params = {};
      if (timeframe === 'LAST_3_MONTHS') {
        params.period = 'LAST_3_MONTHS';
      } else if (timeframe === 'CUSTOM' && appliedCustomDates.startDate && appliedCustomDates.endDate) {
        params.startDate = appliedCustomDates.startDate;
        params.endDate = appliedCustomDates.endDate;
      }

      const res = await getSidebarStageAnalytics(params);
      if (res && res.success && res.analytics) {
        setStageAnalytics(res.analytics);
      }
    } catch (err) {
      console.warn('Error fetching sidebar stage analytics:', err);
    } finally {
      setLoadingStats(false);
    }
  }, [timeframe, appliedCustomDates]);

  useEffect(() => {
    fetchStats();
    // Relaxed safety-net interval (5 minutes) instead of aggressive 10s polling
    const interval = setInterval(fetchStats, 300000);

    const handleUpdate = () => {
      fetchStats();
    };
    window.addEventListener('leadStageUpdated', handleUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('leadStageUpdated', handleUpdate);
    };
  }, [fetchStats, location.pathname]);

  const handleTimeframeChange = (newVal) => {
    setTimeframe(newVal);
    if (newVal !== 'CUSTOM') {
      setAppliedCustomDates({ startDate: '', endDate: '' });
    }
  };

  const handleApplyCustomRange = (e) => {
    e.preventDefault();
    if (customStartDate && customEndDate) {
      setAppliedCustomDates({ startDate: customStartDate, endDate: customEndDate });
    }
  };

  const handleResetFilter = () => {
    setTimeframe('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
    setAppliedCustomDates({ startDate: '', endDate: '' });
  };

  const getActiveRangeLabel = () => {
    if (timeframe === 'LAST_3_MONTHS') return 'Last 3 Months';
    if (timeframe === 'CUSTOM' && appliedCustomDates.startDate && appliedCustomDates.endDate) {
      return `${appliedCustomDates.startDate} to ${appliedCustomDates.endDate}`;
    }
    return 'All Time';
  };

  // Admin pipeline navigation items grouped by section
  const adminNavGroups = [
    {
      heading: 'Pipeline',
      items: [
        { to: '/admin/overview', label: 'Overview Dashboard', icon: LayoutDashboard },
        { to: '/admin/leads', label: 'All Leads', icon: Users },
        { to: '/admin/qualified-leads', label: 'Qualified Leads', icon: CheckCircle2, badge: stageAnalytics.qualified || '0%' },
        { to: '/admin/site-visits', label: 'Site Visits', icon: MapPin, badge: stageAnalytics.siteVisits || '0%' },
        { to: '/admin/negotiations', label: 'Active Negotiation', icon: Handshake, badge: stageAnalytics.negotiation || '0%' },
        { to: '/admin/closed-deals', label: 'Closed Deals', icon: Trophy, badge: stageAnalytics.closedDeals || '0%' },
        { to: '/admin/disqualified-leads', label: 'Lead Lost', icon: XCircle },
      ],
    },
    {
      heading: 'Team',
      items: [
        { to: '/admin/employee-performance', label: 'Employee Performance', icon: UserCheck },
        { to: '/admin/team-management', label: 'Team Management', icon: UserPlus },
        { to: '/admin/tasks', label: 'Tasks', icon: CheckSquare },
      ],
    },
    {
      heading: 'Account',
      items: [
        { to: '/admin/ai-assistant', label: 'AI Assistant', icon: Sparkles },
        { to: '/admin/profile', label: 'My Profile Settings', icon: UserCog },
      ],
    },
  ];

  return (
    <aside className={`w-72 bg-crm-sidebar text-slate-300 flex flex-col justify-between h-screen min-h-screen border-r border-crm-sidebarBorder shrink-0 select-none fixed lg:static inset-y-0 left-0 z-50 transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
      {/* Upper Section */}
      <div className="flex-1 overflow-y-auto">
        {/* Brand Header */}
        <div className="p-6 border-b border-crm-sidebarBorder flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white p-1 border border-slate-200/30 flex items-center justify-center shrink-0 overflow-hidden">
              <img src="/logo.png" alt="Growth Desk Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="font-bold text-white text-base tracking-tight leading-none">Growth Desk</h1>
              <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">CRM PORTAL</span>
            </div>
          </div>
          {/* Mobile Close Button */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 lg:hidden transition-colors"
            title="Close Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dynamic Navigation */}
        <nav className="px-3 py-4 space-y-6 text-xs">
          {/* ADMIN ROLE NAVIGATION — Pipeline Sections */}
          {userRole === 'ADMIN' && (
            <div>
              <div className="px-3 mb-2 flex items-center justify-between text-xs font-semibold text-slate-400 tracking-wider uppercase">
                <span>ADMINISTRATION PORTAL</span>
                {timeframe !== 'ALL' && (
                  <button
                    type="button"
                    onClick={handleResetFilter}
                    className="inline-flex items-center space-x-1 text-xs text-amber-400 hover:text-amber-300 font-bold lowercase transition-colors cursor-pointer"
                    title="Reset filter to All Time"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>reset</span>
                  </button>
                )}
              </div>

              {/* Sidebar Percentage Analytics Timeframe Filter Card */}
              <div className="mx-1 mb-3 p-3 bg-crm-sidebar rounded-neu shadow-neu-dark-inset border border-crm-sidebarBorder">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center space-x-1.5 text-slate-400 text-xs font-bold uppercase tracking-wider">
                    <Filter className="w-3 h-3 text-blue-400" />
                    <span>Rate Filter</span>
                  </span>
                  <span className="text-xs text-slate-400 flex items-center space-x-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${loadingStats ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`}></span>
                    <span className="font-medium text-slate-300 truncate max-w-[100px]">{getActiveRangeLabel()}</span>
                  </span>
                </div>

                {/* Filter Select Dropdown */}
                <select
                  value={timeframe}
                  onChange={(e) => handleTimeframeChange(e.target.value)}
                  className="w-full bg-crm-sidebarHover text-white border border-crm-sidebarBorder shadow-neu-dark-raised rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-crm-accent cursor-pointer transition-colors"
                >
                  <option value="ALL">All Time Records</option>
                  <option value="LAST_3_MONTHS">Last 3 Months Progress</option>
                  <option value="CUSTOM">Custom Date Range...</option>
                </select>

                {/* Custom Date Range Picker Form */}
                {timeframe === 'CUSTOM' && (
                  <form onSubmit={handleApplyCustomRange} className="mt-2.5 pt-2 border-t border-slate-800 space-y-2.5 animate-fadeIn">
                    {/* Start Date */}
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Start Date
                      </label>
                      <div 
                        onClick={openStartDatePicker}
                        className="relative flex items-center bg-[#080E21] border border-slate-700 hover:border-blue-500 rounded-md transition-colors cursor-pointer"
                      >
                        <input
                          ref={startDateRef}
                          type="date"
                          value={customStartDate}
                          onClick={(e) => {
                            try { e.target.showPicker && e.target.showPicker(); } catch (_) {}
                          }}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          style={{ colorScheme: 'dark' }}
                          className="w-full bg-transparent text-slate-100 rounded-md px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer"
                          required
                        />
                      </div>
                    </div>

                    {/* End Date */}
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                        End Date
                      </label>
                      <div 
                        onClick={openEndDatePicker}
                        className="relative flex items-center bg-[#080E21] border border-slate-700 hover:border-blue-500 rounded-md transition-colors cursor-pointer"
                      >
                        <input
                          ref={endDateRef}
                          type="date"
                          value={customEndDate}
                          onClick={(e) => {
                            try { e.target.showPicker && e.target.showPicker(); } catch (_) {}
                          }}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          style={{ colorScheme: 'dark' }}
                          className="w-full bg-transparent text-slate-100 rounded-md px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer"
                          required
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!customStartDate || !customEndDate}
                      className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer active:scale-98"
                    >
                      Apply Custom Range
                    </button>
                  </form>
                )}
              </div>

              <div className="space-y-6">
                {adminNavGroups.map((group) => (
                  <div key={group.heading}>
                    <div className="px-3 mb-2 text-xs font-semibold text-slate-400 tracking-wider uppercase">
                      {group.heading}
                    </div>
                    <div className="space-y-1">
                      {group.items.map(({ to, label, icon: Icon, badge }) => (
                        <NavLink
                          key={to}
                          to={to}
                          onClick={onClose}
                          className={({ isActive }) =>
                            `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                              ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                              : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                            }`
                          }
                        >
                          <div className="flex items-center space-x-3">
                            <Icon className="w-4 h-4" />
                            <span>{label}</span>
                          </div>
                          {badge && (
                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-white/10 text-slate-200">
                              {badge}
                            </span>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MANAGER ROLE NAVIGATION */}
          {userRole === 'MANAGER' && (
            <div>
              <div className="px-3 mb-2 text-xs font-semibold text-slate-400 tracking-wider uppercase">
                MANAGER PORTAL
              </div>
              <div className="space-y-1">
                <NavLink
                  to="/manager"
                  end
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <Briefcase className="w-4 h-4" />
                    <span>Manager Portfolio</span>
                  </div>
                </NavLink>

                <NavLink
                  to="/manager/profile"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <UserCog className="w-4 h-4" />
                    <span>My Profile Settings</span>
                  </div>
                </NavLink>
              </div>
            </div>
          )}

          {/* SALES REPRESENTATIVE ROLE NAVIGATION */}
          {userRole === 'SALES_REPRESENTATIVE' && (
            <div>
              <div className="px-3 mb-2 text-xs font-semibold text-slate-400 tracking-wider uppercase">
                SALES PORTAL
              </div>
              <div className="space-y-1">
                <NavLink
                  to="/sales"
                  end
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Overview Dashboard</span>
                  </div>
                </NavLink>

                <NavLink
                  to="/sales/pipeline"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <UserCheck className="w-4 h-4" />
                    <span>Lead Pipeline</span>
                  </div>
                </NavLink>

                <NavLink
                  to="/sales/tasks"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <CheckSquare className="w-4 h-4" />
                    <span>My Tasks</span>
                  </div>
                </NavLink>

                <NavLink
                  to="/sales/ai-assistant"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <Sparkles className="w-4 h-4" />
                    <span>AI Assistant</span>
                  </div>
                </NavLink>

                <NavLink
                  to="/sales/profile"
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-neu font-medium transition-all ${isActive
                      ? 'bg-crm-sidebarActive text-white shadow-neu-dark-raised border-l-2 border-crm-accent'
                      : 'text-slate-300 hover:bg-crm-sidebarHover hover:text-white'
                    }`
                  }
                >
                  <div className="flex items-center space-x-3">
                    <UserCog className="w-4 h-4" />
                    <span>My Profile Settings</span>
                  </div>
                </NavLink>
              </div>
            </div>
          )}

          {/* End of nav */}
        </nav>
      </div>

      {/* Footer Profile Area */}
      <div className="p-4 border-t border-crm-sidebarBorder bg-crm-sidebar space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div
            onClick={() => {
              onClose();
              navigate(profilePath);
            }}
            title="Click to view & edit Profile"
            className="flex items-center space-x-2.5 overflow-hidden cursor-pointer group flex-1 p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center border border-blue-400 shrink-0 group-hover:border-white transition-colors">
              {(user?.name || 'User').trim().charAt(0).toUpperCase()}
            </div>
            <div className="truncate">
              <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300 transition-colors">{user?.name}</div>
              <div className="text-xs text-slate-400 truncate">{user?.email || user?.role}</div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Sign Out Account"
            className="flex items-center space-x-1.5 px-2.5 py-1.5 text-xs text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-600 rounded-lg transition-all shrink-0 font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

import React, { useState } from 'react';
import {
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserPlus,
  Building2,
  Calendar,
  Mail,
  Phone,
  PhoneCall,
  FileQuestion,
  Plus,
  Filter,
  X,
  MapPin,
  ArrowUpRight,
  Trash2,
  AlertTriangle,
  CheckSquare,
  XCircle,
  Download,
  LifeBuoy,
  ChevronDown,
  Clock,
  AlertCircle
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { SiteVisitModal } from './SiteVisitModal';
import { StageUpdateModal } from './StageUpdateModal';
import { AssignLeadModal } from './AssignLeadModal';
import { deleteLead, deleteAllLeads, deleteBulkLeads, updateLeadStage, getSystemUsers, getProjects, getSources, exportLeadsCSV } from '../../services/leadService';
import { updateSiteVisitStatus, createSiteVisit } from '../../services/siteVisitService';
import { useAuth } from '../../context/AuthContext';

export const LeadTable = ({
  leads = [],
  totalLeads = 0,
  page = 1,
  totalPages = 1,
  loading = false,
  onSearch,
  onPageChange,
  onSort,
  onDateFilterChange,
  callStatus = 'ALL',
  source = 'ALL',
  project = 'ALL',
  salesRepId = 'ALL',
  stage = 'ALL',
  siteVisitStatus = 'ALL',
  onCallStatusChange,
  onSourceChange,
  onProjectChange,
  onSalesRepChange,
  onStageChange,
  onSiteVisitStatusChange,
  onResetAllFilters,
  onOpenAddLead,
  onOpenQualifyModal,
  onOpenFollowUpModal,
  onOpenLeadDetailsModal,
  onRefresh,
  hideAssignmentColumns = false,
  hidePipelineStageColumn = false,
  isSalesRep = false,
  activeTab,
  sortBy = 'createdAt',
  sortOrder = 'desc',
  title = 'Recent Real Estate Leads',
  subTitle = 'Manage imported and manually added real estate leads'
}) => {
  const { user, role } = useAuth();
  const currentRole = user?.role || role;
  const isAdmin = currentRole === 'ADMIN';

  // Site Visit status column visibility (Hidden in sales rep portal as it is already in lead history)
  const shouldShowSiteVisitStatus = activeTab === 'SITE_VISIT' && !isSalesRep;

  // Hide Pipeline Stage column for ASSIGNED, DISQUALIFIED, and SITE_VISIT tabs
  const shouldShowPipelineStage = hidePipelineStageColumn
    ? false
    : (activeTab === 'ASSIGNED' || activeTab === 'DISQUALIFIED' || activeTab === 'SITE_VISIT')
      ? false
      : true;

  // Hide Actions column for all tables since actions are included in popup modal
  const shouldShowActionsColumn = false;

  // Hide Source column for Sales Rep portal
  const shouldShowSourceColumn = !isSalesRep;

  const totalColumnsCount =
    4 +
    (!isSalesRep ? 1 : 0) +
    (!hideAssignmentColumns ? 1 : 0) +
    (shouldShowPipelineStage ? 1 : 0) +
    (shouldShowSiteVisitStatus ? 1 : 0) +
    (shouldShowActionsColumn ? 1 : 0);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [siteVisitLead, setSiteVisitLead] = useState(null);
  const [stageLead, setStageLead] = useState(null);
  const [assignLeadObj, setAssignLeadObj] = useState(null);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [assignType, setAssignType] = useState('BOTH');
  const [leadToDelete, setLeadToDelete] = useState(null);
  const [isDeleteAllOpen, setIsDeleteAllOpen] = useState(false);
  const [isDeleteSelectedOpen, setIsDeleteSelectedOpen] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [updatingSiteVisitId, setUpdatingSiteVisitId] = useState(null);


  const [confirmText, setConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [leadToDisqualify, setLeadToDisqualify] = useState(null);
  const [disqualifying, setDisqualifying] = useState(false);
  const [disqualifyError, setDisqualifyError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [dateFilterMode, setDateFilterMode] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [teamUsers, setTeamUsers] = useState([]);
  const [dynamicProjects, setDynamicProjects] = useState([]);
  const [dynamicSources, setDynamicSources] = useState([]);

  React.useEffect(() => {
    if (!isSalesRep) {
      getSystemUsers()
        .then((res) => { if (res && res.success) setTeamUsers(res.users || []); })
        .catch((err) => console.error('Failed to load system users for filter:', err));
    }
  }, [isSalesRep]);

  React.useEffect(() => {
    getProjects()
      .then((res) => {
        if (res && res.success && res.projects) {
          setDynamicProjects(res.projects);
        }
      })
      .catch((err) => console.error('Failed to load dynamic projects:', err));
  }, []);

  React.useEffect(() => {
    if (!isSalesRep) {
      getSources()
        .then((res) => {
          if (res && res.success && res.sources) {
            setDynamicSources(res.sources);
          }
        })
        .catch((err) => console.error('Failed to load dynamic sources:', err));
    }
  }, [isSalesRep]);

  const projectOptions = Array.from(
    new Set([
      ...dynamicProjects,
      ...(leads || []).map((l) => (l.property ? l.property.trim() : '')).filter((p) => p.length > 0)
    ])
  ).sort();

  const activeFilterCount =
    (dateFilterMode !== 'ALL' ? 1 : 0) +
    (callStatus && callStatus !== 'ALL' ? 1 : 0) +
    (!isSalesRep && source && source !== 'ALL' ? 1 : 0) +
    (project && project !== 'ALL' ? 1 : 0) +
    (stage && stage !== 'ALL' ? 1 : 0) +
    (salesRepId && salesRepId !== 'ALL' ? 1 : 0) +
    (siteVisitStatus && siteVisitStatus !== 'ALL' ? 1 : 0) +
    (searchInput.trim() !== '' ? 1 : 0);

  const resetAllFilters = () => {
    setDateFilterMode('ALL');
    setStartDate('');
    setEndDate('');
    setSearchInput('');
    if (onDateFilterChange) onDateFilterChange('', '');
    if (onSearch) onSearch('');
    if (onResetAllFilters) onResetAllFilters();
  };

  const toggleSelectAll = () => {
    if (leads.length > 0 && selectedLeadIds.length === leads.length) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(leads.map((l) => l.id));
    }
  };

  const toggleSelectLead = (id) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDisqualifySingleLead = async () => {
    if (!leadToDisqualify) return;
    try {
      setDisqualifying(true);
      setDisqualifyError('');
      await updateLeadStage(leadToDisqualify.id, 'DISQUALIFIED');
      setLeadToDisqualify(null);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to disqualify lead:', err);
      setDisqualifyError(err.response?.data?.message || err.message || 'Failed to disqualify lead.');
    } finally {
      setDisqualifying(false);
    }
  };

  const handleDeleteSingleLead = async () => {
    if (!leadToDelete) return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }
    try {
      setDeleting(true);
      setDeleteError('');
      await deleteLead(leadToDelete.id);
      setSelectedLeadIds((prev) => prev.filter((id) => id !== leadToDelete.id));
      setLeadToDelete(null);
      setDeletePassword('');
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to delete lead:', err);
      setDeleteError(err.response?.data?.message || 'Failed to delete lead.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteBulkSelected = async () => {
    if (selectedLeadIds.length === 0) return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }
    try {
      setDeleting(true);
      setDeleteError('');
      await deleteBulkLeads(selectedLeadIds);
      setSelectedLeadIds([]);
      setIsDeleteSelectedOpen(false);
      setDeletePassword('');
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to delete selected leads:', err);
      setDeleteError(err.response?.data?.message || 'Failed to delete selected leads.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAllLeads = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }
    try {
      setDeleting(true);
      setDeleteError('');
      await deleteAllLeads();
      setSelectedLeadIds([]);
      setIsDeleteAllOpen(false);
      setConfirmText('');
      setDeletePassword('');
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to delete all leads:', err);
      setDeleteError(err.response?.data?.message || 'Failed to delete all leads.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSiteVisitStatusChange = async (lead, newStatus) => {
    try {
      setUpdatingSiteVisitId(lead.id);
      const latestVisit = (lead.siteVisits && lead.siteVisits.length > 0)
        ? lead.siteVisits[lead.siteVisits.length - 1]
        : null;

      if (latestVisit) {
        await updateSiteVisitStatus(latestVisit.id, newStatus);
      } else {
        await createSiteVisit({
          leadId: lead.id,
          property: lead.property || 'General Inquiry',
          scheduledDate: new Date().toISOString().split('T')[0],
          status: newStatus
        });
      }
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to update site visit status:', err);
      alert(err.response?.data?.message || 'Failed to update site visit status');
    } finally {
      setUpdatingSiteVisitId(null);
    }
  };

  const handleExportCSV = async () => {
    try {
      const params = {};
      if (activeTab) params.activeTab = activeTab;
      if (stage && stage !== 'ALL') params.stage = stage;
      if (project && project !== 'ALL') params.project = project;
      if (source && source !== 'ALL') params.source = source;
      if (callStatus && callStatus !== 'ALL') params.callStatus = callStatus;
      if (salesRepId && salesRepId !== 'ALL') params.salesRepId = salesRepId;
      if (searchInput && searchInput.trim() !== '') params.search = searchInput.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (sortBy) params.sortBy = sortBy;
      if (sortOrder) params.sortOrder = sortOrder;

      await exportLeadsCSV(params);
    } catch (err) {
      console.error('Failed to export section CSV:', err);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onSearch) onSearch(searchInput);
  };

  const handleSortToggle = (field) => {
    if (!onSort) return;
    const newOrder = sortBy === field && sortOrder === 'asc' ? 'desc' : 'asc';
    onSort(field, newOrder);
  };

  const handleFilterModeSelect = (mode) => {
    setDateFilterMode(mode);
    const now = new Date();
    let sDate = '';
    let eDate = '';

    if (mode === 'TODAY') {
      sDate = now.toISOString().split('T')[0];
      eDate = now.toISOString().split('T')[0];
    } else if (mode === 'LAST_7') {
      const past7 = new Date(now);
      past7.setDate(now.getDate() - 7);
      sDate = past7.toISOString().split('T')[0];
      eDate = now.toISOString().split('T')[0];
    } else if (mode === 'LAST_30') {
      const past30 = new Date(now);
      past30.setDate(now.getDate() - 30);
      sDate = past30.toISOString().split('T')[0];
      eDate = now.toISOString().split('T')[0];
    } else if (mode === 'THIS_MONTH') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      sDate = firstDay.toISOString().split('T')[0];
      eDate = now.toISOString().split('T')[0];
    }

    setStartDate(sDate);
    setEndDate(eDate);

    if (mode !== 'CUSTOM' && onDateFilterChange) {
      onDateFilterChange(sDate, eDate);
    }
  };

  const handleCustomDateSubmit = () => {
    if (onDateFilterChange) {
      onDateFilterChange(startDate, endDate);
    }
  };

  const clearDateFilter = () => {
    setDateFilterMode('ALL');
    setStartDate('');
    setEndDate('');
    if (onDateFilterChange) onDateFilterChange('', '');
  };

  return (
    <>
      <div className="neu-card overflow-hidden">
        {/* Table Header Controls */}
        <div className="p-6 border-b border-crm-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-crm-heading tracking-tight">{title}</h3>
            <p className="text-xs text-crm-muted">{subTitle}</p>
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Assign Selected Leads Button */}
            {!isSalesRep && selectedLeadIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setAssignLeadObj(null);
                  setAssignType('BOTH');
                  setIsBulkAssignOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-all cursor-pointer"
                title={`Assign ${selectedLeadIds.length} selected leads to a sales representative`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Assign Selected ({selectedLeadIds.length})</span>
              </button>
            )}

            {/* Delete Selected Leads Button */}
            {!isSalesRep && selectedLeadIds.length > 0 && (
              <button
                type="button"
                onClick={() => { setDeleteError(''); setIsDeleteSelectedOpen(true); }}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                title={`Delete ${selectedLeadIds.length} selected leads`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedLeadIds.length})</span>
              </button>
            )}

            {/* Delete All Leads Button */}
            {!isSalesRep && totalLeads > 0 && selectedLeadIds.length === 0 && (
              <button
                type="button"
                onClick={() => { setConfirmText(''); setDeleteError(''); setIsDeleteAllOpen(true); }}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                title="Delete all leads permanently"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                <span>Delete All Leads</span>
              </button>
            )}

            {/* Export Excel Button (Admin Portal Only) */}
            {isAdmin && (
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                title="Export section leads data to Excel (.xlsx) file"
              >
                <Download className="w-3.5 h-3.5 text-white" />
                <span>Export Excel (.xlsx)</span>
              </button>
            )}

            {/* Search Form */}
            <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2">
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-crm-muted" aria-hidden="true" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search leads..."
                  aria-label="Search leads"
                  className="neu-inset w-full text-xs text-crm-heading placeholder-crm-subtle pl-8 pr-3 py-2 focus:outline-none transition-all"
                />
              </div>
            </form>

            {/* Manual Lead Add Trigger */}
            {onOpenAddLead && !isSalesRep && (
              <button
                onClick={onOpenAddLead}
                className="neu-btn-primary inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>New Lead</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Secondary Filter Bar */}
        <div className="px-6 py-3 bg-crm-surfaceMuted/60 border-b border-crm-border space-y-3 text-xs select-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Pipeline Stage Filter (Only in All Leads section) */}
              {(!activeTab || activeTab === 'ALL' || activeTab === 'ASSIGNED') && (
                <div className="neu-inset flex items-center space-x-1.5 px-3 py-1.5">
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium text-crm-muted">Stage:</span>
                  <select
                    value={stage || 'ALL'}
                    onChange={(e) => onStageChange && onStageChange(e.target.value)}
                    className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Stages</option>
                    <option value="FOLLOW_UP">Follow-Up</option>
                    <option value="NEW_LEAD">New Lead</option>
                    <option value="SITE_VISIT">Site Visit</option>
                    <option value="ACTIVE_NEGOTIATION">Active Negotiation</option>
                    <option value="CLOSED_DEAL">Closed Deal</option>
                    <option value="DISQUALIFIED">Lead Lost</option>
                  </select>
                </div>
              )}

              {/* Project Wise Filter */}
              <div className="neu-inset flex items-center space-x-1.5 px-3 py-1.5">
                <Building2 className="w-3.5 h-3.5 text-crm-accent shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-crm-muted">Project:</span>
                <select
                  value={project || 'ALL'}
                  onChange={(e) => onProjectChange && onProjectChange(e.target.value)}
                  className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer max-w-[180px] truncate"
                >
                  <option value="ALL">All Projects</option>
                  {projectOptions.map((proj) => (
                    <option key={proj} value={proj}>
                      {proj}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assigned Sales Representative Filter (For Admin & Manager) */}
              {!isSalesRep && (
                <div className="neu-inset flex items-center space-x-1.5 px-3 py-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-crm-accent shrink-0" aria-hidden="true" />
                  <span className="text-xs font-medium text-crm-muted">Assigned Rep:</span>
                  <select
                    value={salesRepId || 'ALL'}
                    onChange={(e) => onSalesRepChange && onSalesRepChange(e.target.value)}
                    className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Representatives</option>
                    <option value="UNASSIGNED">Unassigned</option>
                    {teamUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role === 'SALES_REPRESENTATIVE' ? 'Sales Rep' : u.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* More Filters Toggle Button */}
              <button
                type="button"
                onClick={() => setShowMoreFilters((prev) => !prev)}
                aria-expanded={showMoreFilters}
                className="neu-btn inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5 text-crm-muted" aria-hidden="true" />
                <span>More filters</span>
                <ChevronDown className={`w-3.5 h-3.5 text-crm-subtle transition-transform ${showMoreFilters ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>

            {/* Active Filters Reset Button */}
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center space-x-1.5 px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5 text-rose-600" />
                <span>Reset Filters ({activeFilterCount})</span>
              </button>
            )}
          </div>

          {/* Collapsible More Filters Section */}
          {showMoreFilters && (
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
              {/* Date Filter Dropdown & Picker */}
              <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={dateFilterMode}
                  onChange={(e) => handleFilterModeSelect(e.target.value)}
                  className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer pr-1"
                >
                  <option value="ALL">All Dates</option>
                  <option value="TODAY">Today</option>
                  <option value="LAST_7">Last 7 Days</option>
                  <option value="LAST_30">Last 30 Days</option>
                  <option value="THIS_MONTH">This Month</option>
                  <option value="CUSTOM">Custom Range</option>
                </select>

                {/* Custom Date Pickers */}
                {dateFilterMode === 'CUSTOM' && (
                  <div className="flex items-center space-x-1.5 pl-2 border-l border-slate-200">
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-white text-xs border border-slate-200 rounded px-1.5 py-0.5"
                    />
                    <span className="text-slate-400 text-xs">to</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-white text-xs border border-slate-200 rounded px-1.5 py-0.5"
                    />
                    <button
                      type="button"
                      onClick={handleCustomDateSubmit}
                      className="px-2 py-0.5 bg-blue-600 text-white text-xs font-semibold rounded"
                    >
                      Apply
                    </button>
                  </div>
                )}

                {dateFilterMode !== 'ALL' && (
                  <button
                    type="button"
                    onClick={clearDateFilter}
                    title="Reset Date Filter"
                    className="p-1 text-slate-400 hover:text-slate-600 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Call Status Filter (Only in All Leads section) */}
              {(!activeTab || activeTab === 'ALL' || activeTab === 'ASSIGNED') && (
                <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                  <PhoneCall className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-500">Call Status:</span>
                  <select
                    value={callStatus || 'ALL'}
                    onChange={(e) => onCallStatusChange && onCallStatusChange(e.target.value)}
                    className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Connected">Connected</option>
                    <option value="Interested">Interested</option>
                    <option value="Not Interested">Not Interested</option>
                    <option value="Not Connected">Not Connected</option>
                    <option value="Wrong Number">Wrong Number</option>
                    <option value="Powered Off">Powered Off</option>
                  </select>
                </div>
              )}

              {/* Lead Source Filter (Admin/Manager only) */}
              {!isSalesRep && (
                <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                  <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-500">Source:</span>
                  <select
                    value={source || 'ALL'}
                    onChange={(e) => onSourceChange && onSourceChange(e.target.value)}
                    className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Sources</option>
                    {dynamicSources.map((src) => (
                      <option key={src} value={src}>{src}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Site Visit Status Filter (In Site Visit Section - Hidden in Sales Rep portal) */}
              {activeTab === 'SITE_VISIT' && !isSalesRep && (
                <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                  <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-500">Visit Status:</span>
                  <select
                    value={siteVisitStatus || 'ALL'}
                    onChange={(e) => onSiteVisitStatusChange && onSiteVisitStatusChange(e.target.value)}
                    className="bg-transparent text-xs text-crm-heading font-medium focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="DUE">Due</option>
                    <option value="PENDING">Pending</option>
                    <option value="COMPLETED">Complete</option>
                    <option value="NOT_DONE">Not Done</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-crm-sidebar text-slate-200 font-semibold uppercase tracking-wider text-xs select-none border-b border-slate-800">
                {/* Checkbox Select All Column Header - Admin/Manager Only */}
                {!isSalesRep && (
                  <th className="py-3.5 px-4 text-center w-10">
                    <input
                      type="checkbox"
                      checked={leads.length > 0 && selectedLeadIds.length === leads.length}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded border-slate-500 text-crm-accent focus:ring-crm-accent cursor-pointer accent-blue-600"
                      title="Select / Deselect all leads on this page"
                    />
                  </th>
                )}
                <th className="py-3.5 px-6">Lead Name</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Project</th>
                {/* <th className="py-3.5 px-6">City</th> */}
                <th className="py-3.5 px-6">Budget</th>
                {/* <th className="py-3.5 px-6">Property Size</th> */}
                {/* <th className="py-3.5 px-6">Purchase Purpose</th> */}
                {/* <th className="py-3.5 px-6">Holding Period</th> */}
                {/* {!isSalesRep && <th className="py-3.5 px-6">Source</th>} */}
                {/* <th className="py-3.5 px-6">Lead Date</th> */}
                {/* {!hideAssignmentColumns && <th className="py-3.5 px-6">Assigned Manager</th>} */}
                {!hideAssignmentColumns && <th className="py-3.5 px-6">Assigned Sales Rep</th>}
                {shouldShowPipelineStage && <th className="py-3.5 px-6 text-center">Pipeline Stage</th>}
                {shouldShowSiteVisitStatus && <th className="py-3.5 px-6 text-center">Site Visit Status</th>}
                {shouldShowActionsColumn && <th className="py-3.5 px-6 text-center">Actions</th>}
              </tr>
            </thead>

            <tbody className="divide-y divide-crm-border text-slate-700 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center space-y-2">
                      <div className="w-6 h-6 border-2 border-crm-accent border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-xs">Loading leads database...</span>
                    </div>
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                        <FileQuestion className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-crm-heading">No leads found</p>
                        <p className="text-xs text-crm-muted max-w-sm mt-0.5">
                          No real estate leads match your active filters or date range. Click "+ New Lead" or "Import Excel" to add leads.
                        </p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const isSelected = selectedLeadIds.includes(lead.id);
                  return (
                    <tr
                      key={lead.id}
                      className={`group transition-colors border-l-4 ${isSelected && !isSalesRep
                        ? 'bg-crm-accentSoft border-l-blue-700'
                        : 'border-l-transparent hover:border-l-blue-600 hover:bg-slate-50'
                        }`}
                    >
                      {/* Row Checkbox - Admin/Manager Only */}
                      {!isSalesRep && (
                        <td className="py-3 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectLead(lead.id)}
                            className="w-4 h-4 rounded border-slate-300 text-crm-accent focus:ring-crm-accent cursor-pointer accent-blue-600"
                          />
                        </td>
                      )}

                      {/* Lead Name (with phone and email as small gray text under the name) */}
                      <td className="py-3 px-6 font-semibold text-crm-heading">
                        <div className="flex flex-col space-y-1">
                          {onOpenLeadDetailsModal ? (
                            <button
                              type="button"
                              onClick={() => onOpenLeadDetailsModal(lead)}
                              className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline text-left cursor-pointer"
                              title="Click to view contact details & client history"
                            >
                              {lead.name}
                            </button>
                          ) : (
                            <span className="text-sm text-crm-heading font-semibold">{lead.name}</span>
                          )}

                          {(lead.phone || lead.email) && (
                            <div className="text-xs font-normal text-slate-400 flex flex-wrap items-center gap-x-2">
                              {lead.phone && <span>{lead.phone}</span>}
                              {lead.email && <span>{lead.email}</span>}
                            </div>
                          )}

                          {(() => {
                            const latestFollowUp = (lead.followUps && lead.followUps.length > 0)
                              ? lead.followUps[lead.followUps.length - 1]
                              : null;
                            const followUpDateToDisplay = latestFollowUp ? latestFollowUp.followUpDate : lead.followUpDate;

                            if (!followUpDateToDisplay) return null;

                            return (
                              <div>
                                <span className="inline-flex items-center space-x-1 text-xs font-normal bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                                  <Calendar className="w-3 h-3 text-amber-600" />
                                  <span>Follow-up: {formatDate(followUpDateToDisplay)}</span>
                                </span>
                              </div>
                            );
                          })()}

                          {lead.assistanceRequested && (
                            <div>
                              <span
                                className="inline-flex items-center space-x-1 text-xs font-normal bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-full cursor-help"
                                title={`Assistance Requested: ${lead.assistanceNotes || 'Review required'}`}
                              >
                                <LifeBuoy className="w-3 h-3 text-rose-600 shrink-0" />
                                <span>Assistance Requested</span>
                                {lead.assistanceTarget && lead.assistanceTarget !== 'ALL' && (
                                  <span className="text-xs text-rose-600 font-normal">({lead.assistanceTarget})</span>
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Call Status Column */}
                      <td className="py-3 px-6">
                        {lead.callStatus ? (
                          <span className={`inline-block px-2.5 py-1 rounded-md text-xs border ${lead.callStatus === 'Interested'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : lead.callStatus === 'Not Interested'
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : lead.callStatus === 'Connected'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : lead.callStatus === 'Wrong Number'
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : lead.callStatus === 'Powered Off'
                                    ? 'bg-slate-100 text-slate-700 border-slate-300'
                                    : 'bg-amber-100 text-amber-800 border-amber-300'
                            }`}>
                            {lead.callStatus}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-xs">Not Recorded</span>
                        )}
                      </td>

                      {/* Project */}
                      <td className="py-3 px-6">
                        <div className="flex items-center space-x-2">
                          <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
                          <span className="text-crm-heading">
                            {lead.property || 'Unspecified Project'}
                          </span>
                        </div>
                      </td>

                      {/* City
                      <td className="py-3 px-6 text-slate-700 font-medium whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{lead.city || 'N/A'}</span>
                        </div>
                      </td>
                      */}

                      {/* Budget */}
                      <td className="py-3 px-6 text-emerald-700">
                        {formatCurrency(lead.budget)}
                      </td>

                      {/* Property Size
                      <td className="py-3 px-6 text-slate-700 font-medium">
                        <span>{lead.desiredPropertySize || 'N/A'}</span>
                      </td>
                      */}

                      {/* Purchase Purpose
                      <td className="py-3 px-6 text-slate-700">
                        <span>{lead.purpose || 'N/A'}</span>
                      </td>
                      */}

                      {/* Holding Period
                      <td className="py-3 px-6 text-slate-600 font-medium">
                        <span>{lead.holdingPeriod || 'N/A'}</span>
                      </td>
                      */}

                      {/* Source (Admin/Manager only)
                      {!isSalesRep && (
                        <td className="py-3 px-6">
                          <span className="inline-block px-2.5 py-1 rounded-md text-xs bg-slate-100 text-slate-700 border border-slate-200">
                            {lead.source || 'Excel Import'}
                          </span>
                        </td>
                      )}
                      */}

                      {/* Lead Date
                      <td className="py-3 px-6 text-slate-500 font-normal">
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{formatDate(lead.leadDate || lead.createdAt)}</span>
                        </div>
                      </td>
                      */}

                      {/* Manager Cell with Quick Assign Button
                      {!hideAssignmentColumns && (
                        <td className="py-3 px-6">
                          <div className="flex items-center space-x-1.5">
                            {lead.assignedManager ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 gap-1">
                                {lead.assignedManager.name}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-xs">Unassigned</span>
                            )}
                            <button
                              onClick={() => { setAssignLeadObj(lead); setAssignType('MANAGER'); }}
                              title="Assign Manager"
                              className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                      */}

                      {/* Sales Rep Cell with Quick Assign Button */}
                      {!hideAssignmentColumns && (
                        <td className="py-3 px-6">
                          <div className="flex items-center space-x-1.5">
                            {lead.assignedSalesRepresentative ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 gap-1">
                                <UserCheck className="w-3 h-3" />
                                {lead.assignedSalesRepresentative.name}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-xs">Unassigned</span>
                            )}
                            <button
                              onClick={() => { setAssignLeadObj(lead); setAssignType('SALES_REP'); }}
                              title="Assign Sales Rep"
                              className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}

                      {/* Dedicated Pipeline Stage Cell (Read-Only Status Display) */}
                      {shouldShowPipelineStage && (
                        <td className="py-3 px-6 text-center">
                          {(() => {
                            const st = lead.stage || 'NEW_LEAD';
                            if (st === 'SITE_VISIT') return <span className="inline-block px-2.5 py-1 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200 select-none">Site Visit</span>;
                            if (st === 'ACTIVE_NEGOTIATION') return <span className="inline-block px-2.5 py-1 rounded-full text-xs bg-amber-50 text-amber-700 border border-amber-200 select-none">Negotiation</span>;
                            if (st === 'CLOSED_DEAL') return <span className="inline-block px-2.5 py-1 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 select-none">Closed Deal</span>;
                            if (st === 'DISQUALIFIED') return <span className="inline-block px-2.5 py-1 rounded-full text-xs bg-rose-50 text-rose-700 border border-rose-200 select-none">Lead Lost</span>;
                            return <span className="inline-block px-2.5 py-1 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200 select-none">New Lead</span>;
                          })()}
                        </td>
                      )}

                      {/* Site Visit Status Column with Live Status Changer for Sales Rep and Clean Read-Only Badge for Admin */}
                      {shouldShowSiteVisitStatus && (
                        <td className="py-3 px-6 text-center">
                          {(() => {
                            const latestVisit = (lead.siteVisits && lead.siteVisits.length > 0)
                              ? lead.siteVisits[lead.siteVisits.length - 1]
                              : null;

                            const currentStatus = latestVisit ? latestVisit.status : 'DUE';
                            const isUpdating = updatingSiteVisitId === lead.id;
                            const pendingCount = (lead.siteVisits || []).filter(v => v.status === 'PENDING').length;

                            const statusLabel =
                              currentStatus === 'COMPLETED'
                                ? 'Complete'
                                : currentStatus === 'PENDING'
                                  ? (pendingCount > 1 ? `Pending (${pendingCount}/5)` : 'Pending')
                                  : currentStatus === 'NOT_DONE'
                                    ? 'Not Done'
                                    : 'Due';

                            const statusBadgeStyle =
                              currentStatus === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : currentStatus === 'PENDING'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : currentStatus === 'NOT_DONE'
                                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                                    : 'bg-blue-50 text-blue-800 border-blue-300';

                            return (
                              <div className="flex flex-col items-center justify-center space-y-1">
                                {isSalesRep ? (
                                  <div className="relative inline-flex items-center">
                                    <select
                                      value={currentStatus}
                                      disabled={isUpdating}
                                      onChange={(e) => handleSiteVisitStatusChange(lead, e.target.value)}
                                      className={`text-xs uppercase tracking-wider px-3 py-1.5 rounded-lg border appearance-none pr-7 cursor-pointer transition-all ${statusBadgeStyle} hover:opacity-90`}
                                      title="Click to update site visit status"
                                    >
                                      <option value="DUE">Due</option>
                                      <option value="PENDING">Pending {pendingCount > 1 ? `(${pendingCount}/5)` : ''}</option>
                                      <option value="COMPLETED">Complete</option>
                                      <option value="NOT_DONE">Not Done</option>
                                    </select>
                                    <div className="pointer-events-none absolute right-2 flex items-center">
                                      {isUpdating ? (
                                        <div className="w-3 h-3 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <span className={`inline-block px-3 py-1.5 rounded-lg text-xs border uppercase tracking-wider select-none ${statusBadgeStyle}`}>
                                    {statusLabel}
                                  </span>
                                )}

                                {latestVisit?.scheduledDate && (
                                  <div className="text-xs text-slate-500 flex items-center space-x-1">
                                    <Calendar className="w-3 h-3 text-slate-400" />
                                    <span>{formatDate(latestVisit.scheduledDate)} {latestVisit.scheduledTime ? `at ${latestVisit.scheduledTime}` : ''}</span>
                                  </div>
                                )}

                                {currentStatus === 'PENDING' && !isSalesRep && pendingCount > 0 && (
                                  <span className="text-xs text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded">
                                    Attempt {pendingCount}/5
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                      )}

                      {/* Streamlined Actions Column */}
                      {shouldShowActionsColumn && (
                        <td className="py-3 px-6 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {onOpenQualifyModal && (
                              <button
                                type="button"
                                onClick={() => onOpenQualifyModal(lead)}
                                title="Submit Response & Follow-up"
                                className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <PhoneCall className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>First Response</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => { setDisqualifyError(''); setLeadToDisqualify(lead); }}
                              title="Mark Lead as Lost"
                              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              <span>Lead Lost</span>
                            </button>

                            {!isSalesRep && (
                              <button
                                type="button"
                                onClick={() => { setDeleteError(''); setLeadToDelete(lead); }}
                                title="Delete Lead"
                                className="p-2 text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 hover:border-rose-600 rounded-lg transition-all cursor-pointer flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>


        {/* Table Pagination Footer */}
        <div className="p-4 border-t border-crm-border bg-slate-50 flex items-center justify-between text-xs text-crm-muted">
          <div>
            Showing page <span className="font-bold text-crm-heading">{page}</span> of{' '}
            <span className="font-bold text-crm-heading">{totalPages || 1}</span> ({totalLeads} total leads)
            {!isSalesRep && selectedLeadIds.length > 0 && (
              <span className="ml-3 px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded-md">
                {selectedLeadIds.length} selected
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onPageChange && onPageChange(page - 1)}
              disabled={page <= 1 || loading}
              className={`p-1.5 rounded-lg border transition-colors ${page <= 1 || loading
                ? 'border-slate-200 text-slate-300 cursor-not-allowed bg-white'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100 bg-white cursor-pointer'
                }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg">
              {page}
            </span>
            <button
              onClick={() => onPageChange && onPageChange(page + 1)}
              disabled={page >= totalPages || loading}
              className={`p-1.5 rounded-lg border transition-colors ${page >= totalPages || loading
                ? 'border-slate-200 text-slate-300 cursor-not-allowed bg-white'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100 bg-white cursor-pointer'
                }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Floating Bulk Action Bar (Admin / Manager) */}
      {!isSalesRep && selectedLeadIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 text-white backdrop-blur-md px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-4 animate-slideUp select-none">
          <div className="flex items-center space-x-2 pr-3 border-r border-slate-700">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
            <span className="text-xs font-bold text-white">
              {selectedLeadIds.length} lead{selectedLeadIds.length > 1 ? 's' : ''} selected
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setAssignLeadObj(null);
                setAssignType('BOTH');
                setIsBulkAssignOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer hover:scale-105"
            >
              <UserCheck className="w-4 h-4" />
              <span>Assign to Sales Rep</span>
            </button>

            <button
              type="button"
              onClick={() => { setDeleteError(''); setIsDeleteSelectedOpen(true); }}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 hover:border-rose-600 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedLeadIds([])}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title="Clear selection"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Assign Lead Modal (Single & Bulk) */}
      <AssignLeadModal
        isOpen={!!assignLeadObj || isBulkAssignOpen}
        onClose={() => {
          setAssignLeadObj(null);
          setIsBulkAssignOpen(false);
        }}
        lead={assignLeadObj}
        leadIds={isBulkAssignOpen ? selectedLeadIds : undefined}
        assignType={assignType}
        onSuccess={() => {
          setSelectedLeadIds([]);
          setIsBulkAssignOpen(false);
          setAssignLeadObj(null);
          if (onRefresh) onRefresh();
        }}
      />

      {/* Site Visit Modal */}
      <SiteVisitModal
        isOpen={!!siteVisitLead}
        onClose={() => setSiteVisitLead(null)}
        lead={siteVisitLead}
        onSuccess={() => { if (onRefresh) onRefresh(); setSiteVisitLead(null); }}
      />

      {/* Stage Update Modal */}
      <StageUpdateModal
        isOpen={!!stageLead}
        onClose={() => setStageLead(null)}
        lead={stageLead}
        onSuccess={(newStage) => {
          if (onRefresh) onRefresh();
          if (newStage === 'SITE_VISIT' && stageLead) {
            setSiteVisitLead(stageLead);
          }
          setStageLead(null);
        }}
      />


      {/* Disqualify Single Lead Confirmation Modal */}
      {leadToDisqualify && (
        <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 my-auto relative">
            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <XCircle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">Mark Lead as Lost?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to mark lead <span className="font-bold text-slate-900">"{leadToDisqualify.name}"</span> as lost?
                  This lead will be moved to the <span className="font-bold text-rose-600">Lead Lost</span> section.
                </p>
              </div>
            </div>

            {disqualifyError && (
              <div className="mt-3 p-2 bg-red-50 text-red-600 text-xs rounded border border-red-200 font-medium">
                {disqualifyError}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end space-x-3">
              <button
                type="button"
                disabled={disqualifying}
                onClick={() => setLeadToDisqualify(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={disqualifying}
                onClick={handleDisqualifySingleLead}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                {disqualifying ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Marking as Lost...</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Lead Lost</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Lead Confirmation Modal */}
      {leadToDelete && (
        <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 my-auto relative">
            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">Delete Real Estate Lead?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to delete lead <span className="font-bold text-slate-900">"{leadToDelete.name}"</span>?
                  This record will be permanently deleted from the database.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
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
                onClick={() => { setLeadToDelete(null); setDeletePassword(''); setDeleteError(''); }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteSingleLead}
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
                    <span>Delete Lead</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Selected Leads Modal */}
      {isDeleteSelectedOpen && (
        <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 my-auto relative">
            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">Delete Selected Leads?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to delete <span className="font-bold text-rose-600">{selectedLeadIds.length} selected lead(s)</span>?
                  These records will be permanently removed from the MySQL database.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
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
                    <span>Delete {selectedLeadIds.length} Leads</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Leads Modal */}
      {isDeleteAllOpen && (
        <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 my-auto relative">
            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900">Delete ALL Real Estate Leads?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Warning: This action will permanently remove <span className="font-bold text-red-600">ALL {totalLeads} leads</span> from the MySQL database. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Admin Security Password:
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => { setDeletePassword(e.target.value); setDeleteError(''); }}
                  placeholder="Enter deletion password..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Type <span className="text-red-600 font-bold">DELETE</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-red-500"
                />
              </div>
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
                onClick={() => { setIsDeleteAllOpen(false); setConfirmText(''); setDeletePassword(''); setDeleteError(''); }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting || confirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleDeleteAllLeads}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center space-x-1.5 ${confirmText.trim().toUpperCase() === 'DELETE' && !deleting
                  ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer'
                  : 'bg-red-300 text-white cursor-not-allowed'
                  }`}
              >
                {deleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Deleting Database...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete All</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};


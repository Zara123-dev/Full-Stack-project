import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import {
  UserCheck,
  PhoneCall,
  CheckCircle2,
  Sparkles,
  Target,
  ListFilter,
  Building2,
  CalendarClock,
  TrendingUp,
  Clock,
  ArrowRight,
  Trophy,
  Flame,
  Phone,
  Calendar,
  Users,
  Handshake,
  XCircle
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { MetricCard } from '../../components/common/MetricCard';
import { LeadTable } from '../../components/leads/LeadTable';
import { AddLeadModal } from '../../components/leads/AddLeadModal';
import { LeadCallQualifyModal } from '../../components/leads/LeadCallQualifyModal';
import { FollowUpModal } from '../../components/leads/FollowUpModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getSalesLeads } from '../../services/leadService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ProfilePage } from '../../pages/ProfilePage';
import { AiAssistantPage } from '../../pages/AiAssistantPage';
import { SalesTasksPage } from './SalesTasksPage';
import { useAuth } from '../../context/AuthContext';

// Mini Sparkline SVG Component
const Sparkline = ({ color = '#10B981' }) => (
  <svg className="w-16 h-7 overflow-visible" viewBox="0 0 80 30" fill="none">
    <path
      d="M2 24 C 15 20, 25 28, 40 14 C 55 2, 65 18, 78 4"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// ----------------------------------------------------
// 1. DEDICATED SALES PIPELINE PAGE (/sales/pipeline)
// ----------------------------------------------------
export const SalesPipelinePage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Default active tab passed via state or default to 'ASSIGNED'
  const initialTab = location.state?.tab || 'ASSIGNED';
  const initialSearch = location.state?.search || '';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [leads, setLeads] = useState([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(initialSearch);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [callStatus, setCallStatus] = useState('ALL');
  const [project, setProject] = useState('ALL');
  const [stage, setStage] = useState('ALL');
  const [siteVisitStatus, setSiteVisitStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Modals
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [qualifyLeadObj, setQualifyLeadObj] = useState(null);
  const [followUpLeadObj, setFollowUpLeadObj] = useState(null);
  const [detailsLeadObj, setDetailsLeadObj] = useState(null);

  // Tab Counts for Metric Badges
  const [qualifiedCount, setQualifiedCount] = useState(0);
  const [siteVisitCount, setSiteVisitCount] = useState(0);
  const [negotiationCount, setNegotiationCount] = useState(0);
  const [closedCount, setClosedCount] = useState(0);
  const [disqualifiedCount, setDisqualifiedCount] = useState(0);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);

      let statusParam = 'ALL';
      let stageParam = 'ALL';
      if (activeTab === 'QUALIFIED') statusParam = 'QUALIFIED';
      if (activeTab === 'SITE_VISIT') stageParam = 'SITE_VISIT';
      if (activeTab === 'ACTIVE_NEGOTIATION') stageParam = 'ACTIVE_NEGOTIATION';
      if (activeTab === 'CLOSED_DEAL') stageParam = 'CLOSED_DEAL';
      if (activeTab === 'DISQUALIFIED') statusParam = 'DISQUALIFIED';

      const finalStage = stageParam === 'ALL' ? stage : stageParam;

      const data = await getSalesLeads({
        page,
        limit: 10,
        search,
        status: statusParam,
        stage: finalStage,
        siteVisitStatus: activeTab === 'SITE_VISIT' ? siteVisitStatus : 'ALL',
        startDate,
        endDate,
        callStatus,
        project
      });

      if (data.success) {
        setLeads(data.leads || []);
        setTotalLeads(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to fetch sales rep leads:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, activeTab, startDate, endDate, callStatus, project, stage, siteVisitStatus]);

  const fetchCounts = useCallback(async () => {
    try {
      const [qRes, svRes, negRes, closedRes, disqRes] = await Promise.all([
        getSalesLeads({ limit: 1, status: 'QUALIFIED' }),
        getSalesLeads({ limit: 1, stage: 'SITE_VISIT' }),
        getSalesLeads({ limit: 1, stage: 'ACTIVE_NEGOTIATION' }),
        getSalesLeads({ limit: 1, stage: 'CLOSED_DEAL' }),
        getSalesLeads({ limit: 1, status: 'DISQUALIFIED' }),
      ]);
      if (qRes.success) setQualifiedCount(qRes.pagination?.total || 0);
      if (svRes.success) setSiteVisitCount(svRes.pagination?.total || 0);
      if (negRes.success) setNegotiationCount(negRes.pagination?.total || 0);
      if (closedRes.success) setClosedCount(closedRes.pagination?.total || 0);
      if (disqRes.success) setDisqualifiedCount(disqRes.pagination?.total || 0);
    } catch (e) {
      console.error('Failed to fetch lead tab counts:', e);
    }
  }, []);

  useEffect(() => {
    fetchLeads();
    fetchCounts();
  }, [fetchLeads, fetchCounts]);

  useEffect(() => {
    if (location.state?.tab) {
      setActiveTab(location.state.tab);
    }
    if (location.state?.search !== undefined) {
      setSearch(location.state.search);
    }
  }, [location.state]);

  const handleDateFilterChange = (sDate, eDate) => {
    setStartDate(sDate);
    setEndDate(eDate);
    setPage(1);
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setPage(1);
  };

  return (
    <PortalLayout
      title="Sales Representative Lead Pipeline"
      breadcrumb={`Sales Portal / ${activeTab === 'DISQUALIFIED' ? 'Lead Lost' : activeTab === 'CLOSED_DEAL' ? 'Closed Deals Section' : activeTab === 'ACTIVE_NEGOTIATION' ? 'Active Negotiation Section' : activeTab === 'SITE_VISIT' ? 'Site Visit Section' : activeTab === 'QUALIFIED' ? 'Qualified Leads' : 'Assigned Leads'}`}
      onRefreshLeads={() => { fetchLeads(); fetchCounts(); }}
    >
      <div className="space-y-6 select-none">

        {/* Section Navigation Tabs Bar */}
        <div className="bg-white rounded-xl border border-crm-border p-2 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleTabChange('ASSIGNED')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === 'ASSIGNED'
                  ? 'bg-crm-sidebar text-white shadow-md'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Assigned Leads</span>
            </button>

            <button
              onClick={() => handleTabChange('QUALIFIED')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === 'QUALIFIED'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <Target className="w-4 h-4 text-emerald-300" />
              <span>Qualified Leads Section</span>
              {qualifiedCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-emerald-500 text-white rounded-full font-extrabold">
                  {qualifiedCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleTabChange('SITE_VISIT')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === 'SITE_VISIT'
                  ? 'bg-sky-600 text-white shadow-md'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <Building2 className="w-4 h-4 text-sky-300" />
              <span>Site Visit Section</span>
              {siteVisitCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-sky-500 text-white rounded-full font-extrabold">
                  {siteVisitCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleTabChange('ACTIVE_NEGOTIATION')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === 'ACTIVE_NEGOTIATION'
                  ? 'bg-amber-600 text-white shadow-md'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <Handshake className="w-4 h-4 text-amber-300" />
              <span>Active Negotiation</span>
              {negotiationCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-amber-500 text-white rounded-full font-extrabold">
                  {negotiationCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleTabChange('CLOSED_DEAL')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === 'CLOSED_DEAL'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <Trophy className="w-4 h-4 text-emerald-300" />
              <span>Closed Deals</span>
              {closedCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-emerald-500 text-white rounded-full font-extrabold">
                  {closedCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleTabChange('DISQUALIFIED')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${activeTab === 'DISQUALIFIED'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <XCircle className="w-4 h-4 text-rose-300" />
              <span>Lead Lost</span>
              {disqualifiedCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-rose-500 text-white rounded-full font-extrabold">
                  {disqualifiedCount}
                </span>
              )}
            </button>
          </div>

          <div className="text-xs text-slate-500 font-medium px-3 flex items-center space-x-1.5">
            <ListFilter className="w-3.5 h-3.5 text-slate-400" />
            <span>Showing: <strong>{activeTab === 'DISQUALIFIED' ? 'Lead Lost' : activeTab === 'CLOSED_DEAL' ? 'Closed Deals (Completed Sales)' : activeTab === 'ACTIVE_NEGOTIATION' ? 'Active Negotiation Stage Leads' : activeTab === 'SITE_VISIT' ? 'Site Visit Stage Leads' : activeTab === 'QUALIFIED' ? 'Qualified Prospects (3+ Questions)' : 'All Admin Assigned Leads'}</strong></span>
          </div>
        </div>

        {/* Full Interactive Leads Table */}
        <LeadTable
          leads={leads}
          totalLeads={totalLeads}
          page={page}
          totalPages={totalPages}
          loading={loading}
          hideAssignmentColumns={true}
          isSalesRep={true}
          activeTab={activeTab}
          onSearch={setSearch}
          onPageChange={setPage}
          onDateFilterChange={handleDateFilterChange}
          callStatus={callStatus}
          project={project}
          stage={stage}
          siteVisitStatus={siteVisitStatus}
          onCallStatusChange={(val) => { setCallStatus(val); setPage(1); }}
          onProjectChange={(val) => { setProject(val); setPage(1); }}
          onStageChange={(val) => { setStage(val); setPage(1); }}
          onSiteVisitStatusChange={(val) => { setSiteVisitStatus(val); setPage(1); }}
          onResetAllFilters={() => {
            setSearch('');
            setStartDate('');
            setEndDate('');
            setCallStatus('ALL');
            setProject('ALL');
            setStage('ALL');
            setSiteVisitStatus('ALL');
            setPage(1);
          }}
          onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
          onOpenFollowUpModal={(lead) => setFollowUpLeadObj(lead)}
          onOpenLeadDetailsModal={(lead) => setDetailsLeadObj(lead)}
          onRefresh={() => { fetchLeads(); fetchCounts(); }}
          title={
            activeTab === 'DISQUALIFIED'
              ? 'Lead Lost Section'
              : activeTab === 'CLOSED_DEAL'
                ? 'Closed Deals (Completed Sales)'
                : activeTab === 'ACTIVE_NEGOTIATION'
                  ? 'Leads In Active Negotiation'
                  : activeTab === 'SITE_VISIT'
                    ? 'Site Visit Leads (Scheduled Property Visits)'
                    : activeTab === 'QUALIFIED'
                      ? 'Qualified Leads (3-4 Qualification Fields Answered)'
                      : 'Admin Assigned Leads'
          }
          subTitle={
            activeTab === 'DISQUALIFIED'
              ? 'Archived and non-viable leads marked as lost'
              : activeTab === 'CLOSED_DEAL'
                ? 'Successfully finalized transactions and closed deals assigned to your account'
                : activeTab === 'ACTIVE_NEGOTIATION'
                  ? 'High-value prospects currently in active offer and term negotiations'
                  : activeTab === 'SITE_VISIT'
                    ? 'Leads currently in Site Visit stage with property visits scheduled'
                    : activeTab === 'QUALIFIED'
                      ? 'Leads that met 3 or 4 qualification questions during lead summary'
                      : 'Exclusive leads assigned to your account by Admin / Manager'
          }
        />
      </div>

      {/* Modals */}
      <AddLeadModal
        isOpen={isAddLeadOpen}
        onClose={() => setIsAddLeadOpen(false)}
        onSuccess={() => { fetchLeads(); fetchCounts(); }}
      />

      <LeadCallQualifyModal
        isOpen={!!qualifyLeadObj}
        lead={qualifyLeadObj}
        onClose={() => setQualifyLeadObj(null)}
        onBack={() => {
          const l = qualifyLeadObj;
          setQualifyLeadObj(null);
          setDetailsLeadObj(l);
        }}
        onSuccess={() => { fetchLeads(); fetchCounts(); }}
      />

      <FollowUpModal
        isOpen={!!followUpLeadObj}
        lead={followUpLeadObj}
        onClose={() => setFollowUpLeadObj(null)}
        onSuccess={() => { fetchLeads(); fetchCounts(); }}
      />

      <LeadDetailsModal
        isOpen={!!detailsLeadObj}
        lead={detailsLeadObj}
        onClose={() => setDetailsLeadObj(null)}
        onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
        onSuccess={() => { fetchLeads(); fetchCounts(); }}
      />
    </PortalLayout>
  );
};


// ----------------------------------------------------
// 2. BEAUTIFUL SALES OVERVIEW DASHBOARD (/sales)
// ----------------------------------------------------
const SalesOverviewPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [allLeadsList, setAllLeadsList] = useState([]);
  const [qualifiedCount, setQualifiedCount] = useState(0);
  const [siteVisitCount, setSiteVisitCount] = useState(0);
  const [negotiationCount, setNegotiationCount] = useState(0);
  const [closedCount, setClosedCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [chartTimeframe, setChartTimeframe] = useState('Weekly');
  const [selectedSeries, setSelectedSeries] = useState(null);
  const [qualifyLeadObj, setQualifyLeadObj] = useState(null);

  const fetchOverviewData = useCallback(async () => {
    try {
      setLoading(true);
      const [qRes, svRes, negRes, closedRes, allRes] = await Promise.all([
        getSalesLeads({ limit: 1, status: 'QUALIFIED' }),
        getSalesLeads({ limit: 1, stage: 'SITE_VISIT' }),
        getSalesLeads({ limit: 1, stage: 'ACTIVE_NEGOTIATION' }),
        getSalesLeads({ limit: 1, stage: 'CLOSED_DEAL' }),
        getSalesLeads({ limit: 10 })
      ]);
      if (qRes.success) setQualifiedCount(qRes.pagination?.total || 0);
      if (svRes.success) setSiteVisitCount(svRes.pagination?.total || 0);
      if (negRes.success) setNegotiationCount(negRes.pagination?.total || 0);
      if (closedRes.success) setClosedCount(closedRes.pagination?.total || 0);
      if (allRes.success) setAllLeadsList(allRes.leads || []);
    } catch (e) {
      console.error('Failed to fetch sales overview data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverviewData();
  }, [fetchOverviewData]);

  // Derived metrics
  const totalAssignedCount = allLeadsList.length > 0 ? (allLeadsList[0]?.totalCount || allLeadsList.length) : 0;
  const qualConversionRate = totalAssignedCount > 0 ? Math.round((qualifiedCount / totalAssignedCount) * 100) : 0;

  // Collect upcoming follow-ups scheduled within the next 24 hours
  const now = new Date();
  const hours24Later = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const upcomingFollowUps = allLeadsList
    .filter(l => l.followUpDate || (l.followUps && l.followUps.length > 0))
    .map(l => {
      const latest = l.followUps && l.followUps.length > 0
        ? l.followUps[l.followUps.length - 1]
        : { followUpDate: l.followUpDate, notes: l.followUpNotes };
      return {
        lead: l,
        date: latest.followUpDate,
        notes: latest.notes,
        count: l.followUps?.length || 1
      };
    })
    .filter(item => {
      if (!item.date) return false;
      const fDate = new Date(item.date);
      // Include follow-ups due in next 24 hours or overdue
      return fDate <= hours24Later;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const getTabForLead = (lead) => {
    if (!lead) return 'ASSIGNED';
    if (lead.status === 'DISQUALIFIED') return 'DISQUALIFIED';
    if (lead.stage === 'CLOSED_DEAL') return 'CLOSED_DEAL';
    if (lead.stage === 'ACTIVE_NEGOTIATION') return 'ACTIVE_NEGOTIATION';
    if (lead.stage === 'SITE_VISIT') return 'SITE_VISIT';
    if (lead.status === 'QUALIFIED') return 'QUALIFIED';
    return 'ASSIGNED';
  };

  const navigateToLeadInPipeline = (lead) => {
    if (!lead) return;
    const targetTab = getTabForLead(lead);
    const searchKey = lead.name || lead.phone || '';
    navigate('/sales/pipeline', { state: { tab: targetTab, search: searchKey } });
  };

  const navigateToPipelineTab = (tabName) => {
    navigate('/sales/pipeline', { state: { tab: tabName } });
  };

  return (
    <PortalLayout
      title="Sales Representative Dashboard"
      breadcrumb="Sales Portal / Overview Dashboard"
      onRefreshLeads={fetchOverviewData}
    >
      <div className="space-y-8 select-none">

        {/* Sales Rep Welcome Header Banner */}
        <div className="bg-gradient-to-r from-crm-sidebar via-slate-900 to-indigo-950 text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-700/60">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-emerald-400 font-extrabold text-xs uppercase tracking-wider mb-1">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>Personal Sales Performance Command Center</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              Welcome back, {user?.name || 'Sales Representative'}!
            </h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 font-medium">
              Here is your daily assigned lead activity, follow-up schedule & performance overview.
            </p>
          </div>

          {/* Decorative Background Graphic */}
          <div className="absolute right-0 bottom-0 top-0 opacity-10 pointer-events-none flex items-end">
            <div className="w-72 h-36 bg-gradient-to-t from-emerald-400 to-transparent" />
          </div>
        </div>

        {/* 5 KPI METRIC CARDS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4.5">

          {/* Card 1: Assigned Leads */}
          <div
            onClick={() => navigateToPipelineTab('ASSIGNED')}
            title="Click to view Assigned Leads in Pipeline"
            className="bg-white rounded-xl p-5 border-2 border-slate-200 hover:border-crm-sidebar shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="p-2 rounded-xl bg-slate-100 text-slate-700 border border-slate-200">
                <UserCheck className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Assigned</span>
                <ArrowRight className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-crm-heading tracking-tight mb-1">
              {totalAssignedCount}
            </div>
            <div className="pt-1">
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                Active Pool
              </span>
            </div>
          </div>

          {/* Card 2: Qualified Prospects */}
          <div
            onClick={() => navigateToPipelineTab('QUALIFIED')}
            title="Click to view Qualified Prospects in Pipeline"
            className="bg-white rounded-xl p-5 border-2 border-emerald-200 hover:border-emerald-500 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200">
                <Target className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-emerald-600 uppercase">Qualified</span>
                <ArrowRight className="w-3 h-3 text-emerald-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-emerald-950 tracking-tight mb-1">
              {qualifiedCount}
            </div>
            <div className="pt-1">
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                3+ Questions
              </span>
            </div>
          </div>

          {/* Card 3: Site Visit Stage */}
          <div
            onClick={() => navigateToPipelineTab('SITE_VISIT')}
            title="Click to view Site Visits in Pipeline"
            className="bg-white rounded-xl p-5 border-2 border-sky-200 hover:border-sky-500 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="p-2 rounded-xl bg-sky-100 text-sky-700 border border-sky-200">
                <Building2 className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-sky-600 uppercase">Site Visit</span>
                <ArrowRight className="w-3 h-3 text-sky-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-sky-950 tracking-tight mb-1">
              {siteVisitCount}
            </div>
            <div className="pt-1">
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                Scheduled
              </span>
            </div>
          </div>

          {/* Card 4: Active Negotiation */}
          <div
            onClick={() => navigateToPipelineTab('ACTIVE_NEGOTIATION')}
            title="Click to view Active Negotiations in Pipeline"
            className="bg-white rounded-xl p-5 border-2 border-amber-300 hover:border-amber-600 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-800 border border-amber-300">
                <Handshake className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-amber-700 uppercase">Negotiation</span>
                <ArrowRight className="w-3 h-3 text-amber-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-amber-950 tracking-tight mb-1">
              {negotiationCount}
            </div>
            <div className="pt-1">
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                Offers & Terms
              </span>
            </div>
          </div>

          {/* Card 5: Closed Deals */}
          <div
            onClick={() => navigateToPipelineTab('CLOSED_DEAL')}
            title="Click to view Closed Deals in Pipeline"
            className="bg-white rounded-xl p-5 border-2 border-rose-300 hover:border-rose-600 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-800 border border-rose-300">
                <Trophy className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="flex items-center space-x-1">
                <span className="text-[11px] font-bold text-rose-700 uppercase">Closed Deals</span>
                <ArrowRight className="w-3 h-3 text-rose-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-rose-950 tracking-tight mb-1">
              {closedCount}
            </div>
            <div className="pt-1">
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-300">
                Closed Won
              </span>
            </div>
          </div>

        </div>

        {/* ROW 2: PERFORMANCE TREND CHART & UPCOMING FOLLOW-UPS WIDGET */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* Left 7 Cols: Sales Activity & Conversion Graph */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-crm-border shadow-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="w-4.5 h-4.5 text-blue-600" />
                <h3 className="font-bold text-crm-heading text-base tracking-tight">Sales Lead Progression Trend</h3>
              </div>
              <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-[10px] font-semibold">
                {['Weekly', 'Monthly'].map((tf) => (
                  <button
                    key={tf}
                    onClick={() => {
                      setChartTimeframe(tf);
                      setSelectedSeries(null);
                    }}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${chartTimeframe === tf ? 'bg-crm-sidebar text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom SVG Line Chart */}
            <div className="pt-2">
              {(() => {
                const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const now = new Date();

                const getPastDayName = (daysAgo) => {
                  const d = new Date();
                  d.setDate(now.getDate() - daysAgo);
                  return dayNames[d.getDay()];
                };

                const getPastMonthName = (monthsAgo) => {
                  const d = new Date();
                  d.setMonth(now.getMonth() - monthsAgo);
                  return monthNames[d.getMonth()];
                };

                const weeklyData = [
                  { label: getPastDayName(6), assigned: 10, qual: 4, siteVisit: 2, negotiation: 1, closed: 1 },
                  { label: getPastDayName(5), assigned: 14, qual: 6, siteVisit: 3, negotiation: 2, closed: 1 },
                  { label: getPastDayName(4), assigned: 18, qual: 8, siteVisit: 4, negotiation: 3, closed: 2 },
                  { label: getPastDayName(3), assigned: 12, qual: 5, siteVisit: 3, negotiation: 2, closed: 1 },
                  { label: getPastDayName(2), assigned: 16, qual: 7, siteVisit: 5, negotiation: 4, closed: 2 },
                  { label: getPastDayName(1), assigned: 8, qual: 3, siteVisit: 1, negotiation: 1, closed: 0 },
                  {
                    label: getPastDayName(0),
                    assigned: totalAssignedCount,
                    qual: qualifiedCount,
                    siteVisit: siteVisitCount,
                    negotiation: negotiationCount,
                    closed: closedCount
                  },
                ];

                const monthlyData = [
                  { label: getPastMonthName(5), assigned: 0, qual: 0, siteVisit: 0, negotiation: 0, closed: 0 },
                  { label: getPastMonthName(4), assigned: 0, qual: 0, siteVisit: 0, negotiation: 0, closed: 0 },
                  { label: getPastMonthName(3), assigned: 0, qual: 0, siteVisit: 0, negotiation: 0, closed: 0 },
                  { label: getPastMonthName(2), assigned: 0, qual: 0, siteVisit: 0, negotiation: 0, closed: 0 },
                  { label: getPastMonthName(1), assigned: 0, qual: 0, siteVisit: 0, negotiation: 0, closed: 0 },
                  {
                    label: getPastMonthName(0),
                    assigned: totalAssignedCount,
                    qual: qualifiedCount,
                    siteVisit: siteVisitCount,
                    negotiation: negotiationCount,
                    closed: closedCount
                  },
                ];

                const chartData = chartTimeframe === 'Monthly' ? monthlyData : weeklyData;

                const seriesConfig = [
                  { key: 'assigned', label: 'Assigned', color: '#1E293B', dotBg: 'bg-slate-800' },
                  { key: 'qual', label: 'Qualified', color: '#10B981', dotBg: 'bg-emerald-500' },
                  { key: 'siteVisit', label: 'Site Visit', color: '#0284C7', dotBg: 'bg-sky-500' },
                  { key: 'negotiation', label: 'Negotiation', color: '#7C3AED', dotBg: 'bg-purple-600' },
                  { key: 'closed', label: 'Closed Deals', color: '#E11D48', dotBg: 'bg-rose-600' },
                ];

                const visibleSeries = selectedSeries
                  ? seriesConfig.filter((s) => s.key === selectedSeries)
                  : seriesConfig;

                const maxVal = Math.max(25, totalAssignedCount + 5);
                const plotLeft = 40;
                const plotRight = 480;
                const plotWidth = plotRight - plotLeft;

                const getX = (i) => plotLeft + (i / (chartData.length - 1)) * plotWidth;
                const getY = (val) => 130 - (val / maxVal) * 110;

                const getPath = (key) => {
                  const pts = chartData.map((d, i) => ({ x: getX(i), y: getY(d[key] || 0) }));
                  return pts.reduce((acc, pt, i, a) => {
                    if (i === 0) return `M ${pt.x},${pt.y}`;
                    const prev = a[i - 1];
                    const cx = prev.x + (pt.x - prev.x) / 2;
                    return `${acc} C ${cx},${prev.y} ${cx},${pt.y} ${pt.x},${pt.y}`;
                  }, '');
                };

                return (
                  <div className="space-y-4">
                    <svg className="w-full h-auto overflow-visible" viewBox="0 0 500 170">
                      {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                        const gridY = 130 - pct * 110;
                        const val = Math.round(pct * maxVal);
                        return (
                          <g key={idx}>
                            <line x1={plotLeft} y1={gridY} x2={plotRight} y2={gridY} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="4,4" />
                            <text x={plotLeft - 8} y={gridY + 4} textAnchor="end" className="text-[10px] font-bold fill-slate-400">{val}</text>
                          </g>
                        );
                      })}

                      <line x1={plotLeft} y1="130" x2={plotRight} y2="130" stroke="#94A3B8" strokeWidth="1.5" />

                      {/* Series Lines */}
                      {visibleSeries.map((s) => (
                        <path
                          key={s.key}
                          d={getPath(s.key)}
                          fill="none"
                          stroke={s.color}
                          strokeWidth={selectedSeries === s.key ? "3.5" : "2.5"}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          onClick={() => setSelectedSeries(selectedSeries === s.key ? null : s.key)}
                          className="transition-all duration-300 hover:stroke-width-[4px] cursor-pointer"
                        />
                      ))}

                      {/* Data Node Circles */}
                      {visibleSeries.map((s) =>
                        chartData.map((d, i) => {
                          const cx = getX(i);
                          const cy = getY(d[s.key] || 0);
                          const val = d[s.key] || 0;
                          return (
                            <circle
                              key={`${s.key}-${i}`}
                              cx={cx}
                              cy={cy}
                              r={selectedSeries === s.key ? "5.5" : "4"}
                              fill="#FFFFFF"
                              stroke={s.color}
                              strokeWidth="2"
                              onClick={() => setSelectedSeries(selectedSeries === s.key ? null : s.key)}
                              className="cursor-pointer hover:r-6 transition-all duration-200 shadow-sm"
                            >
                              <title>{`${s.label} (${d.label}): ${val}`}</title>
                            </circle>
                          );
                        })
                      )}

                      {/* X Axis Labels */}
                      {chartData.map((d, i) => (
                        <text key={i} x={getX(i)} y="152" textAnchor="middle" className="text-[10px] font-bold fill-slate-600 select-none">
                          {d.label}
                        </text>
                      ))}
                    </svg>

                    {/* Interactive Legend Buttons */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-around gap-2 text-xs font-bold text-slate-700 select-none">
                      {seriesConfig.map((s) => {
                        const isSelected = selectedSeries === s.key;
                        const isFiltered = selectedSeries !== null;
                        const isDimmed = isFiltered && !isSelected;

                        return (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() => setSelectedSeries(isSelected ? null : s.key)}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all duration-200 cursor-pointer ${isSelected
                                ? 'bg-slate-900 text-white border-slate-900 shadow-md scale-105 ring-2 ring-slate-400/30'
                                : isDimmed
                                  ? 'bg-slate-100/70 text-slate-400 border-slate-200/50 hover:border-slate-300 hover:text-slate-800 hover:bg-white opacity-60 hover:opacity-100'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300 shadow-xs'
                              }`}
                            title={isSelected ? "Click to show all series" : `Click to show only ${s.label}`}
                          >
                            <span className={`w-3 h-3 rounded-full ${s.dotBg} shadow-xs shrink-0`} />
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                      {selectedSeries && (
                        <button
                          type="button"
                          onClick={() => setSelectedSeries(null)}
                          className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline px-2 py-1 transition-all cursor-pointer"
                          title="Show all series"
                        >
                          Show All
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Right 5 Cols: Scheduled Follow-Ups & Reminders Panel (24h Window) */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-crm-border shadow-card flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-crm-heading text-base tracking-tight">24h Follow-Up Reminders</h3>
                  <p className="text-[11px] font-medium text-slate-400">Client calls coming up within 24 hours</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-200">
                {upcomingFollowUps.length} Due in 24h
              </span>
            </div>

            <div className="my-3 space-y-3 flex-1 overflow-y-auto max-h-[260px] pr-1">
              {upcomingFollowUps.length === 0 ? (
                <div className="py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-600">No follow-ups coming up in the next 24 hours.</p>
                  <p className="text-[11px] text-slate-400 mt-1">Visit Lead Pipeline to view or set future follow-ups.</p>
                </div>
              ) : (
                upcomingFollowUps.map((item, idx) => (
                  <div
                    key={item.lead.id || idx}
                    onClick={() => navigateToLeadInPipeline(item.lead)}
                    title={`Click to view ${item.lead.name} in Lead Pipeline`}
                    className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/90 hover:border-amber-400 hover:bg-amber-100/70 hover:shadow-sm transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 text-xs truncate group-hover:text-amber-900 group-hover:underline">{item.lead.name}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-200 text-amber-900">
                          Follow Up #{item.count}
                        </span>
                      </div>

                      <div className="text-[11px] text-amber-900 font-medium flex items-center space-x-2">
                        <span className="font-bold bg-white px-1.5 py-0.5 rounded border border-amber-300 text-[10px]">
                          📅 {new Date(item.date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </div>

                      {item.notes && (
                        <p className="text-[11px] text-slate-600 italic truncate max-w-xs">
                          "{item.notes}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center space-x-1 text-xs font-bold text-amber-700 group-hover:text-amber-900 shrink-0">
                      <ArrowRight className="w-4 h-4 text-amber-600 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Need to set a new follow-up?</span>
              <button
                onClick={() => navigate('/sales/pipeline')}
                className="text-blue-600 font-bold hover:underline cursor-pointer"
              >
                Go to Lead Pipeline →
              </button>
            </div>
          </div>
        </div>

        {/* RECENT ASSIGNED LEADS SUMMARY CARD (Clean Dashboard Preview) */}
        <div className="bg-white rounded-2xl border border-crm-border shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-crm-heading text-base tracking-tight">Recent Assigned Leads Overview</h3>
                <p className="text-[11px] font-medium text-slate-400">Quick snapshot of your latest assigned client inquiries</p>
              </div>
            </div>

            <button
              onClick={() => navigate('/sales/pipeline')}
              className="px-4 py-2 bg-crm-sidebar hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center space-x-1.5 shadow-xs"
            >
              <span>View Full Lead Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-crm-sidebar text-slate-200 border-b border-slate-800">
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider">Lead Name</th>
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider">Call Status</th>
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider">Target Project</th>
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider">City</th>
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider">Budget</th>
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider">Stage</th>
                  <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {allLeadsList.slice(0, 5).map((l, i) => (
                  <tr
                    key={l.id || i}
                    className="group transition-all duration-200 border-l-4 border-l-transparent hover:border-l-blue-600 hover:bg-blue-100/60 hover:shadow-md"
                  >
                    <td className="px-6 py-4 font-bold text-crm-heading whitespace-nowrap">
                      {l.name}
                      <span className="block text-[10px] font-normal text-slate-400">{l.phone || 'No phone'}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${l.callStatus === 'Interested' ? 'bg-emerald-100 text-emerald-800' :
                          l.callStatus === 'Not Interested' ? 'bg-rose-100 text-rose-800' :
                            l.callStatus === 'Connected' ? 'bg-teal-100 text-teal-800' :
                              l.callStatus === 'Wrong Number' ? 'bg-rose-100 text-rose-800' :
                                l.callStatus === 'Powered Off' ? 'bg-purple-100 text-purple-800' :
                                  l.callStatus === 'Not Connected' ? 'bg-amber-100 text-amber-800' :
                                    'bg-slate-100 text-slate-600'
                        }`}>
                        {l.callStatus || 'Not Recorded'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-700 font-semibold">{l.property || 'General Inquiry'}</td>
                    <td className="px-6 py-4 text-slate-600 font-medium whitespace-nowrap">{l.city || 'N/A'}</td>
                    <td className="px-6 py-4 font-bold text-emerald-700 whitespace-nowrap">
                      {l.budget ? formatCurrency(l.budget) : 'Unspecified'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
                        {l.stage || 'NEW_LEAD'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => setQualifyLeadObj(l)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-xs transition-colors inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>First Response</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Qualification Modal */}
      <LeadCallQualifyModal
        isOpen={!!qualifyLeadObj}
        lead={qualifyLeadObj}
        onClose={() => setQualifyLeadObj(null)}
        onSuccess={fetchOverviewData}
      />
    </PortalLayout>
  );
};


// ----------------------------------------------------
// 3. MAIN ROUTER COMPONENT FOR SALES PORTAL
// ----------------------------------------------------
export const SalesDashboard = () => {
  return (
    <Routes>
      <Route index element={<SalesOverviewPage />} />
      <Route path="dashboard" element={<SalesOverviewPage />} />
      <Route path="pipeline" element={<SalesPipelinePage />} />
      <Route path="tasks" element={<SalesTasksPage />} />
      <Route path="ai-assistant" element={<AiAssistantPage />} />
      <Route path="profile" element={<ProfilePage />} />
    </Routes>
  );
};



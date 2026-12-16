import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useSearchParams } from 'react-router-dom';
import { 
  Briefcase, 
  Users, 
  CheckCircle, 
  Clock, 
  Info, 
  CalendarCheck,
  TrendingUp,
  LifeBuoy
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { MetricCard } from '../../components/common/MetricCard';
import { LeadTable } from '../../components/leads/LeadTable';
import { AddLeadModal } from '../../components/leads/AddLeadModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getManagerLeads, getLeadById } from '../../services/leadService';
import { ProfilePage } from '../../pages/ProfilePage';

const ManagerOverview = () => {
  const [searchParams] = useSearchParams();
  const [leads, setLeads] = useState([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [callStatus, setCallStatus] = useState('ALL');
  const [source, setSource] = useState('ALL');
  const [salesRepId, setSalesRepId] = useState('ALL');
  const [stage, setStage] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [detailsLeadObj, setDetailsLeadObj] = useState(null);

  // Auto-open lead details modal from URL params if leadId is passed
  useEffect(() => {
    const leadIdParam = searchParams.get('leadId');
    const searchParam = searchParams.get('search');

    if (searchParam && searchParam !== search) {
      setSearch(searchParam);
      setPage(1);
    }

    if (leadIdParam) {
      getLeadById(leadIdParam)
        .then((res) => {
          if (res?.success && res.lead) {
            setDetailsLeadObj(res.lead);
          }
        })
        .catch((err) => console.warn('Failed to auto-fetch lead for manager modal:', err));
    }
  }, [searchParams]);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getManagerLeads({
        page,
        limit: 10,
        search,
        startDate,
        endDate,
        callStatus,
        source,
        salesRepId,
        stage
      });

      if (data.success) {
        setLeads(data.leads || []);
        setTotalLeads(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to fetch manager leads:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, startDate, endDate, callStatus, source, salesRepId, stage]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleDateFilterChange = (sDate, eDate) => {
    setStartDate(sDate);
    setEndDate(eDate);
    setPage(1);
  };

  const handleResetAllFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setCallStatus('ALL');
    setSource('ALL');
    setSalesRepId('ALL');
    setStage('ALL');
    setPage(1);
  };

  return (
    <PortalLayout
      title="Manager Operations Portal"
      breadcrumb="Manager Portal / Assigned Leads"
      onRefreshLeads={fetchLeads}
    >
      <div className="space-y-8">
        {/* Metric Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <MetricCard
            title="ASSIGNED PORTFOLIO LEADS"
            value={totalLeads.toString()}
            change="+6.5%"
            trend="up"
            subtext="supervised by manager"
            icon={Briefcase}
            variant="purple"
          />
          <MetricCard
            title="SALES REPS UNDER SUPERVISION"
            value="3"
            change="Active"
            trend="up"
            subtext="team members"
            icon={Users}
            variant="blue"
          />
          <MetricCard
            title="ASSISTANCE REQUESTS"
            value={leads.filter((l) => l.assistanceRequested).length.toString()}
            change={leads.filter((l) => l.assistanceRequested).length > 0 ? "Action Required" : "All Clear"}
            trend={leads.filter((l) => l.assistanceRequested).length > 0 ? "up" : "down"}
            subtext="reps needing help"
            icon={LifeBuoy}
            variant={leads.filter((l) => l.assistanceRequested).length > 0 ? "rose" : "amber"}
          />
          <MetricCard
            title="QUALIFIED PROSPECTS"
            value={Math.ceil(totalLeads * 0.4).toString()}
            change="+12%"
            trend="up"
            subtext="commercial buyers"
            icon={CheckCircle}
            variant="emerald"
          />
        </div>

        {/* Manager Assigned Leads Table */}
        <LeadTable
          leads={leads}
          totalLeads={totalLeads}
          page={page}
          totalPages={totalPages}
          loading={loading}
          onSearch={setSearch}
          onPageChange={setPage}
          onDateFilterChange={handleDateFilterChange}
          callStatus={callStatus}
          source={source}
          salesRepId={salesRepId}
          stage={stage}
          onCallStatusChange={(val) => { setCallStatus(val); setPage(1); }}
          onSourceChange={(val) => { setSource(val); setPage(1); }}
          onSalesRepChange={(val) => { setSalesRepId(val); setPage(1); }}
          onStageChange={(val) => { setStage(val); setPage(1); }}
          onResetAllFilters={handleResetAllFilters}
          onOpenAddLead={() => setIsAddLeadOpen(true)}
          onOpenLeadDetailsModal={(lead) => setDetailsLeadObj(lead)}
          onRefresh={fetchLeads}
          title="Leads Assigned to Manager"
          subTitle="Monitor, manage, and create real estate leads for your sales team"
        />

        {/* Future V2 Manager Module Placeholders */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-6 border border-crm-border shadow-card relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <CalendarCheck className="w-5 h-5 text-purple-600" />
                <h4 className="font-bold text-crm-heading text-sm">Site Visit & Meeting Management</h4>
              </div>
              <span className="px-2.5 py-1 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded-md">
                [V2 Future Module Placeholder]
              </span>
            </div>
            <div className="h-36 bg-slate-50 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center p-6 text-center">
              <Info className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-xs font-semibold text-slate-600">Client Site Visit Scheduler & Log</p>
              <p className="text-[11px] text-slate-400 max-w-sm mt-1">
                Will allow managers to schedule property walkthroughs and approve site visit logs.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 border border-crm-border shadow-card relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
                <h4 className="font-bold text-crm-heading text-sm">Active Deal Negotiations & Approvals</h4>
              </div>
              <span className="px-2.5 py-1 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded-md">
                [V2 Future Module Placeholder]
              </span>
            </div>
            <div className="h-36 bg-slate-50 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center p-6 text-center">
              <Info className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-xs font-semibold text-slate-600">Commercial Offer & Discount Approval Pipeline</p>
              <p className="text-[11px] text-slate-400 max-w-sm mt-1">
                Will provide managers authorization controls to approve price adjustments and commission structures.
              </p>
            </div>
          </div>
        </div>
      </div>

      <AddLeadModal
        isOpen={isAddLeadOpen}
        onClose={() => setIsAddLeadOpen(false)}
        onSuccess={fetchLeads}
      />

      <LeadDetailsModal
        isOpen={!!detailsLeadObj}
        lead={detailsLeadObj}
        onClose={() => setDetailsLeadObj(null)}
        onSuccess={fetchLeads}
      />
    </PortalLayout>
  );
};

export const ManagerDashboard = () => {
  return (
    <Routes>
      <Route index element={<ManagerOverview />} />
      <Route path="profile" element={<ProfilePage />} />
    </Routes>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import { Building2, MapPin, Calendar, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { LeadTable } from '../../components/leads/LeadTable';
import { AddLeadModal } from '../../components/leads/AddLeadModal';
import { LeadCallQualifyModal } from '../../components/leads/LeadCallQualifyModal';
import { FollowUpModal } from '../../components/leads/FollowUpModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getAdminLeads } from '../../services/leadService';
import { getSiteVisits } from '../../services/siteVisitService';

export const AdminSiteVisitsPage = () => {
  const [leads, setLeads] = useState([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [project, setProject] = useState('ALL');
  const [siteVisitStatus, setSiteVisitStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Site visit status metric counts
  const [visitCounts, setVisitCounts] = useState({ due: 0, pending: 0, completed: 0, notDone: 0, total: 0 });

  // Modals state
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [qualifyLeadObj, setQualifyLeadObj] = useState(null);
  const [followUpLeadObj, setFollowUpLeadObj] = useState(null);
  const [detailsLeadObj, setDetailsLeadObj] = useState(null);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const [svLeadsData, visitsData] = await Promise.all([
        getAdminLeads({
          page,
          limit: 10,
          search,
          stage: 'SITE_VISIT',
          siteVisitStatus,
          sortBy,
          sortOrder,
          startDate,
          endDate,
          project
        }),
        getSiteVisits({ limit: 500, stage: 'SITE_VISIT', project })
      ]);

      if (svLeadsData.success) {
        setLeads(svLeadsData.leads || []);
        setTotalLeads(svLeadsData.pagination?.total || 0);
        setTotalPages(svLeadsData.pagination?.totalPages || 1);
      }

      if (visitsData.success) {
        if (visitsData.metrics) {
          setVisitCounts(visitsData.metrics);
        } else {
          const vList = visitsData.siteVisits || [];
          const latestVisitsByLead = new Map();
          for (const v of vList) {
            if (!latestVisitsByLead.has(v.leadId)) {
              latestVisitsByLead.set(v.leadId, v);
            }
          }
          const uniqueLatestVisits = Array.from(latestVisitsByLead.values());
          const due = uniqueLatestVisits.filter(v => v.status === 'DUE').length;
          const pending = uniqueLatestVisits.filter(v => v.status === 'PENDING').length;
          const completed = uniqueLatestVisits.filter(v => v.status === 'COMPLETED').length;
          const notDone = uniqueLatestVisits.filter(v => v.status === 'NOT_DONE').length;
          setVisitCounts({ due, pending, completed, notDone, total: uniqueLatestVisits.length });
        }
      }
    } catch (err) {
      console.error('Failed to load site visit leads:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, sortBy, sortOrder, startDate, endDate, project, siteVisitStatus]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleSearch = (query) => { setSearch(query); setPage(1); };
  const handleSort = (field, order) => { setSortBy(field); setSortOrder(order); setPage(1); };
  const handleDateFilterChange = (sDate, eDate) => { setStartDate(sDate); setEndDate(eDate); setPage(1); };
  const handleProjectChange = (val) => { setProject(val); setPage(1); };
  const handleResetAllFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setProject('ALL');
    setSiteVisitStatus('ALL');
    setPage(1);
  };

  return (
    <PortalLayout
      title="Site Visits Management"
      breadcrumb="Admin Portal / Site Visit Section"
      onRefreshLeads={fetchLeads}
    >
      <div className="space-y-6 select-none">
        {/* Banner Explaining Site Visit Section */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
              <MapPin className="w-4 h-4" />
              <span>Property Walkthrough Pipeline</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Site Visit Directory</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 font-medium max-w-2xl">
              Showing all leads currently in the <strong>Site Visit</strong> pipeline stage with scheduled property walkthroughs.
            </p>
          </div>
          <div className="z-10 flex items-center space-x-3 shrink-0">
            <div className="bg-sky-500/20 border border-sky-400/30 rounded-xl p-3 text-right">
              <span className="text-xs text-sky-200 block font-semibold">Total Site Visits</span>
              <span className="text-2xl font-black text-sky-300 font-mono">{totalLeads} Leads</span>
            </div>
          </div>
        </div>

        {/* Status Metrics Cards - Clickable filter cards aligned with top-most status per lead */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div
            onClick={() => { setSiteVisitStatus(siteVisitStatus === 'DUE' ? 'ALL' : 'DUE'); setPage(1); }}
            className={`bg-white p-4 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all hover:shadow-md ${
              siteVisitStatus === 'DUE' ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20' : 'border-crm-border hover:border-blue-200'
            }`}
            title="Filter by Due Visits"
          >
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Due Visits</span>
              <span className="text-xl font-black text-blue-600 font-mono">{visitCounts.due}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          <div
            onClick={() => { setSiteVisitStatus(siteVisitStatus === 'PENDING' ? 'ALL' : 'PENDING'); setPage(1); }}
            className={`bg-white p-4 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all hover:shadow-md ${
              siteVisitStatus === 'PENDING' ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/20' : 'border-crm-border hover:border-amber-200'
            }`}
            title="Filter by Pending Visits"
          >
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending Visits</span>
              <span className="text-xl font-black text-amber-600 font-mono">{visitCounts.pending}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>

          <div
            onClick={() => { setSiteVisitStatus(siteVisitStatus === 'COMPLETED' ? 'ALL' : 'COMPLETED'); setPage(1); }}
            className={`bg-white p-4 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all hover:shadow-md ${
              siteVisitStatus === 'COMPLETED' ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20' : 'border-crm-border hover:border-emerald-200'
            }`}
            title="Filter by Completed Visits"
          >
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Completed</span>
              <span className="text-xl font-black text-emerald-600 font-mono">{visitCounts.completed}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>

          <div
            onClick={() => { setSiteVisitStatus(siteVisitStatus === 'NOT_DONE' ? 'ALL' : 'NOT_DONE'); setPage(1); }}
            className={`bg-white p-4 rounded-xl border shadow-2xs flex items-center justify-between cursor-pointer transition-all hover:shadow-md ${
              siteVisitStatus === 'NOT_DONE' ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/20' : 'border-crm-border hover:border-rose-200'
            }`}
            title="Filter by Not Done Visits"
          >
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Not Done</span>
              <span className="text-xl font-black text-rose-600 font-mono">{visitCounts.notDone}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Lead Table with activeTab="SITE_VISIT" */}
        <LeadTable
          leads={leads}
          totalLeads={totalLeads}
          page={page}
          totalPages={totalPages}
          loading={loading}
          activeTab="SITE_VISIT"
          project={project}
          siteVisitStatus={siteVisitStatus}
          onSiteVisitStatusChange={(val) => { setSiteVisitStatus(val); setPage(1); }}
          onProjectChange={handleProjectChange}
          onResetAllFilters={handleResetAllFilters}
          onSearch={handleSearch}
          onPageChange={setPage}
          onSort={handleSort}
          onDateFilterChange={handleDateFilterChange}
          onOpenAddLead={() => setIsAddLeadOpen(true)}
          onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
          onOpenFollowUpModal={(lead) => setFollowUpLeadObj(lead)}
          onOpenLeadDetailsModal={(lead) => setDetailsLeadObj(lead)}
          onRefresh={fetchLeads}
          sortBy={sortBy}
          sortOrder={sortOrder}
          title="Site Visit Real Estate Leads"
          subTitle="Leads with property visits scheduled by Sales Representative"
        />
      </div>

      <AddLeadModal isOpen={isAddLeadOpen} onClose={() => setIsAddLeadOpen(false)} onSuccess={fetchLeads} />

      <LeadCallQualifyModal
        isOpen={!!qualifyLeadObj}
        lead={qualifyLeadObj}
        onClose={() => setQualifyLeadObj(null)}
        onBack={() => {
          const l = qualifyLeadObj;
          setQualifyLeadObj(null);
          setDetailsLeadObj(l);
        }}
        onSuccess={fetchLeads}
      />

      <FollowUpModal
        isOpen={!!followUpLeadObj}
        lead={followUpLeadObj}
        onClose={() => setFollowUpLeadObj(null)}
        onSuccess={fetchLeads}
      />

      <LeadDetailsModal
        isOpen={!!detailsLeadObj}
        lead={detailsLeadObj}
        onClose={() => setDetailsLeadObj(null)}
        onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
        onSuccess={fetchLeads}
      />
    </PortalLayout>
  );
};


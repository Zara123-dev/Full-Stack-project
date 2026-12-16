import React, { useState, useEffect, useCallback } from 'react';
import { Handshake } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { LeadTable } from '../../components/leads/LeadTable';
import { AddLeadModal } from '../../components/leads/AddLeadModal';
import { LeadCallQualifyModal } from '../../components/leads/LeadCallQualifyModal';
import { FollowUpModal } from '../../components/leads/FollowUpModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getAdminLeads } from '../../services/leadService';

export const AdminNegotiationsPage = () => {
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
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [qualifyLeadObj, setQualifyLeadObj] = useState(null);
  const [followUpLeadObj, setFollowUpLeadObj] = useState(null);
  const [detailsLeadObj, setDetailsLeadObj] = useState(null);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAdminLeads({
        page,
        limit: 10,
        search,
        stage: 'ACTIVE_NEGOTIATION',
        sortBy,
        sortOrder,
        startDate,
        endDate,
        project
      });

      if (data.success) {
        setLeads(data.leads || []);
        setTotalLeads(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load negotiation leads:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, sortBy, sortOrder, startDate, endDate, project]);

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
    setPage(1);
  };

  return (
    <PortalLayout
      title="Active Negotiations"
      breadcrumb="Admin Portal / Active Negotiations"
      onRefreshLeads={fetchLeads}
    >
      <div className="space-y-6 select-none">
        {/* Banner */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Handshake className="w-4 h-4" />
              <span>Deal Closure Pipeline</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Active Negotiations</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 font-medium max-w-2xl">
              Showing leads currently in <strong>Active Negotiation</strong> with offer details & terms being finalized.
            </p>
          </div>
          <div className="z-10 bg-amber-500/20 border border-amber-400/30 rounded-xl p-3 text-right shrink-0">
            <span className="text-xs text-amber-200 block font-semibold">In Negotiation</span>
            <span className="text-2xl font-black text-amber-300 font-mono">{totalLeads} Leads</span>
          </div>
        </div>

        {/* Lead Table */}
        <LeadTable
          leads={leads}
          totalLeads={totalLeads}
          page={page}
          totalPages={totalPages}
          loading={loading}
          activeTab="ACTIVE_NEGOTIATION"
          project={project}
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
          title="Leads In Active Negotiation"
          subTitle="High-value prospects in final stage discussions"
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


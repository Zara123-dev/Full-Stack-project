import React, { useState, useEffect, useCallback } from 'react';
import { Trophy } from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { LeadTable } from '../../components/leads/LeadTable';
import { AddLeadModal } from '../../components/leads/AddLeadModal';
import { LeadCallQualifyModal } from '../../components/leads/LeadCallQualifyModal';
import { FollowUpModal } from '../../components/leads/FollowUpModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getAdminLeads } from '../../services/leadService';
import { formatCurrency } from '../../utils/formatters';

export const AdminClosedDealsPage = () => {
  const [leads, setLeads] = useState([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [totalDealValue, setTotalDealValue] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [callStatus, setCallStatus] = useState('ALL');
  const [source, setSource] = useState('ALL');
  const [project, setProject] = useState('ALL');
  const [salesRepId, setSalesRepId] = useState('ALL');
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
        stage: 'CLOSED_DEAL',
        sortBy,
        sortOrder,
        startDate,
        endDate,
        callStatus,
        source,
        project,
        salesRepId
      });

      if (data.success) {
        setLeads(data.leads || []);
        setTotalLeads(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
        const sum = (data.leads || []).reduce((acc, l) => acc + (l.dealValue || 0), 0);
        setTotalDealValue(sum);
      }
    } catch (err) {
      console.error('Failed to load closed deals:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, sortBy, sortOrder, startDate, endDate, callStatus, source, project, salesRepId]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleSearch = (query) => { setSearch(query); setPage(1); };
  const handleSort = (field, order) => { setSortBy(field); setSortOrder(order); setPage(1); };
  const handleDateFilterChange = (sDate, eDate) => { setStartDate(sDate); setEndDate(eDate); setPage(1); };
  const handleCallStatusChange = (val) => { setCallStatus(val); setPage(1); };
  const handleSourceChange = (val) => { setSource(val); setPage(1); };
  const handleProjectChange = (val) => { setProject(val); setPage(1); };
  const handleSalesRepChange = (val) => { setSalesRepId(val); setPage(1); };

  const handleResetAllFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setCallStatus('ALL');
    setSource('ALL');
    setProject('ALL');
    setSalesRepId('ALL');
    setPage(1);
  };

  return (
    <PortalLayout
      title="Closed Deals Directory"
      breadcrumb="Admin Portal / Closed Deals"
      onRefreshLeads={fetchLeads}
    >
      <div className="space-y-6 select-none">
        {/* Banner */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Trophy className="w-4 h-4" />
              <span>Successful Conversions & Revenue</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Closed Deals Directory</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 font-medium max-w-2xl">
              Showing leads successfully converted into <strong>Closed Deals</strong> with completed transactions.
            </p>
          </div>
          <div className="z-10 bg-emerald-500/20 border border-emerald-400/30 rounded-xl p-3 text-right shrink-0">
            <span className="text-xs text-emerald-200 block font-semibold">Total Revenue Record</span>
            <span className="text-2xl font-black text-emerald-300 font-mono">{formatCurrency(totalDealValue)}</span>
          </div>
        </div>

        {/* Lead Table */}
        <LeadTable
          leads={leads}
          totalLeads={totalLeads}
          page={page}
          totalPages={totalPages}
          loading={loading}
          activeTab="CLOSED_DEAL"
          project={project}
          source={source}
          salesRepId={salesRepId}
          callStatus={callStatus}
          onProjectChange={handleProjectChange}
          onSourceChange={handleSourceChange}
          onSalesRepChange={handleSalesRepChange}
          onCallStatusChange={handleCallStatusChange}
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
          title="Completed & Closed Deals"
          subTitle="Leads with finalized contracts and closed sales"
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

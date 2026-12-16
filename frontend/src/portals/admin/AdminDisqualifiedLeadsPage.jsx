import React, { useState, useEffect, useCallback } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { LeadTable } from '../../components/leads/LeadTable';
import { LeadCallQualifyModal } from '../../components/leads/LeadCallQualifyModal';
import { FollowUpModal } from '../../components/leads/FollowUpModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getAdminLeads } from '../../services/leadService';

export const AdminDisqualifiedLeadsPage = () => {
  const [leads, setLeads] = useState([]);
  const [totalLeads, setTotalLeads] = useState(0);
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
        sortBy,
        sortOrder,
        startDate,
        endDate,
        callStatus,
        source,
        project,
        salesRepId,
        stage: 'DISQUALIFIED'
      });

      if (data.success) {
        setLeads(data.leads || []);
        setTotalLeads(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load disqualified leads:', err);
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
      title="Lead Lost Repository"
      breadcrumb="Admin Portal / Lead Lost"
      onRefreshLeads={fetchLeads}
    >
      <div className="space-y-6 select-none">
        {/* Full Interactive Leads Table */}
        <LeadTable
          leads={leads}
          totalLeads={totalLeads}
          page={page}
          totalPages={totalPages}
          loading={loading}
          activeTab="DISQUALIFIED"
          onSearch={handleSearch}
          onPageChange={setPage}
          onSort={handleSort}
          onDateFilterChange={handleDateFilterChange}
          callStatus={callStatus}
          source={source}
          project={project}
          salesRepId={salesRepId}
          onCallStatusChange={handleCallStatusChange}
          onSourceChange={handleSourceChange}
          onProjectChange={handleProjectChange}
          onSalesRepChange={handleSalesRepChange}
          onResetAllFilters={handleResetAllFilters}
          onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
          onOpenFollowUpModal={(lead) => setFollowUpLeadObj(lead)}
          onOpenLeadDetailsModal={(lead) => setDetailsLeadObj(lead)}
          onRefresh={fetchLeads}
          sortBy={sortBy}
          sortOrder={sortOrder}
          title="Lead Lost Repository"
          subTitle="Central repository of archived and non-viable leads marked by sales reps or administrators"
        />
      </div>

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

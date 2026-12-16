import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { LeadTable } from '../../components/leads/LeadTable';
import { AddLeadModal } from '../../components/leads/AddLeadModal';
import { LeadCallQualifyModal } from '../../components/leads/LeadCallQualifyModal';
import { FollowUpModal } from '../../components/leads/FollowUpModal';
import { LeadDetailsModal } from '../../components/leads/LeadDetailsModal';
import { getAdminLeads, getLeadById } from '../../services/leadService';

export const AdminLeadsPage = () => {
  const [searchParams] = useSearchParams();
  const [leads, setLeads] = useState([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [callStatus, setCallStatus] = useState('ALL');
  const [source, setSource] = useState('ALL');
  const [project, setProject] = useState('ALL');
  const [salesRepId, setSalesRepId] = useState('ALL');
  const [stage, setStage] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);

  // Modals state
  const [qualifyLeadObj, setQualifyLeadObj] = useState(null);
  const [followUpLeadObj, setFollowUpLeadObj] = useState(null);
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
        .catch((err) => console.warn('Failed to auto-fetch lead for modal:', err));
    }
  }, [searchParams]);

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
        stage
      });

      if (data.success) {
        setLeads(data.leads || []);
        setTotalLeads(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load admin leads:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, sortBy, sortOrder, startDate, endDate, callStatus, source, project, salesRepId, stage]);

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
  const handleStageChange = (val) => { setStage(val); setPage(1); };

  const handleResetAllFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setCallStatus('ALL');
    setSource('ALL');
    setProject('ALL');
    setSalesRepId('ALL');
    setStage('ALL');
    setPage(1);
  };

  return (
    <PortalLayout
      title="All Leads & Pipeline Management"
      breadcrumb="Admin Portal / All Leads"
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
          onSearch={handleSearch}
          onPageChange={setPage}
          onSort={handleSort}
          onDateFilterChange={handleDateFilterChange}
          callStatus={callStatus}
          source={source}
          project={project}
          salesRepId={salesRepId}
          stage={stage}
          onCallStatusChange={handleCallStatusChange}
          onSourceChange={handleSourceChange}
          onProjectChange={handleProjectChange}
          onSalesRepChange={handleSalesRepChange}
          onStageChange={handleStageChange}
          onResetAllFilters={handleResetAllFilters}
          onOpenAddLead={() => setIsAddLeadOpen(true)}
          onOpenQualifyModal={(lead) => setQualifyLeadObj(lead)}
          onOpenFollowUpModal={(lead) => setFollowUpLeadObj(lead)}
          onOpenLeadDetailsModal={(lead) => setDetailsLeadObj(lead)}
          onRefresh={fetchLeads}
          sortBy={sortBy}
          sortOrder={sortOrder}
          title="All Real Estate Leads"
          subTitle="Central lead repository populated via Excel imports and manual entries"
        />
      </div>

      <AddLeadModal
        isOpen={isAddLeadOpen}
        onClose={() => setIsAddLeadOpen(false)}
        onSuccess={fetchLeads}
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

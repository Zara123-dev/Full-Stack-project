import api from './api';
import * as XLSX from 'xlsx';

export const getAdminLeads = async (params = {}) => {
  const response = await api.get('/leads', { params });
  return response.data;
};

export const getManagerLeads = async (params = {}) => {
  const response = await api.get('/manager/leads', { params });
  return response.data;
};

export const getSalesLeads = async (params = {}) => {
  const response = await api.get('/sales/leads', { params });
  return response.data;
};

export const createLead = async (leadData) => {
  const response = await api.post('/leads', leadData);
  return response.data;
};

export const uploadExcelLeads = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/leads/import', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const downloadSampleTemplate = async () => {
  const response = await api.get('/leads/sample-template', {
    responseType: 'blob',
  });

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'growthdesk_sample_leads.xlsx');
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const exportLeadsExcel = async (params = {}) => {
  const activeTag = (params.activeTab || params.stage || params.status || 'all')
    .toString()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_');
  const timestamp = new Date().toISOString().split('T')[0];
  const defaultFilename = `growthdesk_${activeTag}_leads_${timestamp}.xlsx`;

  try {
    // 1. Try Primary Backend Excel Endpoint
    const response = await api.get('/leads/export-csv', {
      params,
      responseType: 'blob',
    });

    if (response && response.data) {
      let filename = defaultFilename;
      const disposition = response.headers && response.headers['content-disposition'];
      if (disposition && disposition.includes('filename=')) {
        const matches = /filename="?([^"]+)"?/.exec(disposition);
        if (matches && matches[1]) filename = matches[1];
      }
      if (!filename.endsWith('.xlsx')) {
        filename = filename.replace(/\.[^/.]+$/, '') + '.xlsx';
      }

      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return;
    }
  } catch (backendErr) {
    console.warn('Backend export-excel failed, using resilient XLSX fallback:', backendErr);
  }

  // 2. Resilient Client-Side Fallback: Build .xlsx using XLSX library
  try {
    const leadsRes = await api.get('/leads', { params: { ...params, limit: 10000 } });
    const leads = leadsRes.data?.leads || [];

    const headers = [
      'ID',
      'Client Name',
      'Phone',
      'Email',
      'Project / Property',
      'Budget',
      'Desired Size',
      'Purpose',
      'Holding Period',
      'Decision Maker',
      'Call Status',
      'Lead Source',
      'Status',
      'Stage',
      'Deal Value',
      'Assigned Sales Rep',
      'Assigned Manager',
      'Created At'
    ];

    const rows = leads.map((lead) => [
      lead.id,
      lead.name || '',
      lead.phone || '',
      lead.email || '',
      lead.property || '',
      lead.budget !== null && lead.budget !== undefined ? lead.budget : '',
      lead.desiredPropertySize || '',
      lead.purpose || '',
      lead.holdingPeriod || '',
      lead.decisionMaker || '',
      lead.callStatus || '',
      lead.source || '',
      lead.status || '',
      lead.stage || '',
      lead.dealValue !== null && lead.dealValue !== undefined ? lead.dealValue : '',
      lead.assignedSalesRepresentative?.name || 'Unassigned',
      lead.assignedManager?.name || 'Unassigned',
      lead.createdAt ? new Date(lead.createdAt).toISOString().split('T')[0] : ''
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });

    const blob = new Blob([excelBuffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', defaultFilename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Lead export error:', err);
    alert('Unable to export leads data as Excel file. Please ensure you are logged in as Admin.');
  }
};

export const exportLeadsCSV = exportLeadsExcel;

export const deleteLead = async (id) => {
  const response = await api.delete(`/leads/${id}`);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const deleteAllLeads = async () => {
  const response = await api.delete('/leads/all');
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const deleteBulkLeads = async (ids) => {
  const response = await api.post('/leads/delete-bulk', { ids });
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const assignLead = async (id, data) => {
  const response = await api.patch(`/leads/${id}/assign`, data);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const assignBulkLeads = async (data) => {
  const response = await api.patch('/leads/assign-bulk', data);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const getSystemUsers = async () => {
  const response = await api.get('/auth/users');
  return response.data;
};

export const qualifyLead = async (id, data) => {
  const response = await api.patch(`/sales/leads/${id}/qualify`, data);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const setFollowUpDate = async (id, data) => {
  const response = await api.patch(`/sales/leads/${id}/follow-up`, data);
  return response.data;
};

export const updateLeadStage = async (id, stage, extraData = {}) => {
  const response = await api.patch(`/leads/${id}/stage`, { stage, ...extraData });
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const getUncontactedReminders = async () => {
  const response = await api.get('/leads/uncontacted-reminders');
  return response.data;
};

export const getUnassignedReminders = async () => {
  const response = await api.get('/leads/unassigned-reminders');
  return response.data;
};

export const getProjects = async () => {
  const response = await api.get('/leads/projects');
  return response.data;
};

export const getSources = async () => {
  const response = await api.get('/leads/sources');
  return response.data;
};

export const getSidebarStageAnalytics = async (params = {}) => {
  const response = await api.get('/leads/sidebar-stats', { params });
  return response.data;
};

export const getCallStatusAnalytics = async () => {
  const response = await api.get('/leads/call-status-analytics');
  return response.data;
};

export const requestLeadAssistance = async (id, data) => {
  const response = await api.post(`/leads/${id}/request-assistance`, data);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const getLeadById = async (id) => {
  const response = await api.get(`/leads/${id}`);
  return response.data;
};

export const resolveLeadAssistance = async (id) => {
  const response = await api.patch(`/leads/${id}/resolve-assistance`);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};


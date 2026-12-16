import api from './api';

export const getSiteVisits = async (params = {}) => {
  const response = await api.get('/site-visits', { params });
  return response.data;
};

export const createSiteVisit = async (data) => {
  const response = await api.post('/site-visits', data);
  return response.data;
};

export const updateSiteVisitStatus = async (id, status, notes) => {
  const response = await api.patch(`/site-visits/${id}/status`, { status, notes });
  return response.data;
};

export const getNegotiationLeads = async (params = {}) => {
  const response = await api.get('/leads/negotiations', { params });
  return response.data;
};

export const getClosedDeals = async (params = {}) => {
  const response = await api.get('/leads/closed-deals', { params });
  return response.data;
};

export const updateLeadStage = async (id, stageData) => {
  const response = await api.patch(`/leads/${id}/stage`, stageData);
  window.dispatchEvent(new Event('leadStageUpdated'));
  return response.data;
};

export const deleteSiteVisit = async (id) => {
  const response = await api.delete(`/site-visits/${id}`);
  return response.data;
};

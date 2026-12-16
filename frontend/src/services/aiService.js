import api from './api';

export const getAiStatus = async () => {
  const response = await api.get('/ai/status');
  return response.data;
};

export const sendAiMessage = async (message, conversationId = null) => {
  const payload = { message };
  if (conversationId) payload.conversationId = conversationId;
  const response = await api.post('/ai/chat', payload);
  return response.data;
};

export const confirmAiAction = async (actionId, confirmed) => {
  const response = await api.post('/ai/confirm', { actionId, confirmed });
  return response.data;
};

export const clearAiConversation = async (conversationId) => {
  if (!conversationId) return { success: true };
  const response = await api.delete(`/ai/conversation/${conversationId}`);
  return response.data;
};


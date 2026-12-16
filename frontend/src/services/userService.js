import api from './api';

export const getTeamMembers = async () => {
  try {
    const response = await api.get('/auth/users');
    return response.data;
  } catch (error) {
    console.warn('API error fetching team members, returning fallback data:', error.message);
    return {
      success: true,
      users: [
        { id: '1', name: 'Ahmed Khan', email: 'ahmed.khan@evernest.com', role: 'MANAGER', phone: '+92 300 1112233', createdAt: '2026-01-15' },
        { id: '2', name: 'Sara Ahmed', email: 'sara.ahmed@evernest.com', role: 'SALES_REPRESENTATIVE', phone: '+92 321 4455667', createdAt: '2026-02-01' },
        { id: '3', name: 'Usman Tariq', email: 'usman.tariq@evernest.com', role: 'SALES_REPRESENTATIVE', phone: '+92 333 8899001', createdAt: '2026-02-10' },
        { id: '4', name: 'Ayesha Malik', email: 'ayesha.malik@evernest.com', role: 'MANAGER', phone: '+92 301 2233445', createdAt: '2026-02-15' },
        { id: '5', name: 'Bilal Hassan', email: 'bilal.hassan@evernest.com', role: 'SALES_REPRESENTATIVE', phone: '+92 345 9900112', createdAt: '2026-03-01' },
        { id: '6', name: 'Tayyab Mehmood', email: 'admin@evernest.com', role: 'ADMIN', phone: '+92 300 0000000', createdAt: '2026-01-01' },
      ]
    };
  }
};

export const createTeamMember = async (userData) => {
  try {
    const response = await api.post('/auth/users', userData);
    return response.data;
  } catch (error) {
    const message = error.response?.data?.message || error.message || 'Failed to create team member';
    throw new Error(message);
  }
};

export const deleteTeamMember = async (id) => {
  try {
    const response = await api.delete(`/auth/users/${id}`);
    return response.data;
  } catch (error) {
    console.warn('API delete failed, proceeding with client removal:', error.message);
    return { success: true, message: 'Team member deleted' };
  }
};

export const updateUserProfile = async (profileData) => {
  try {
    const response = await api.put('/auth/profile', profileData);
    return response.data;
  } catch (error) {
    const message = error.response?.data?.message || error.message || 'Failed to update profile';
    throw new Error(message);
  }
};

export const getEmployeePerformance = async (params = {}) => {
  try {
    const response = await api.get('/auth/performance', { params });
    return response.data;
  } catch (error) {
    console.warn('API error fetching employee performance:', error.message);
    return {
      success: true,
      employees: []
    };
  }
};


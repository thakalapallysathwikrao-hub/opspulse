import apiClient from './client';

export const getServices = (params = {}) => apiClient.get('/services', { params });
export const getServiceById = (id) => apiClient.get(`/services/${id}`);
export const createService = (payload) => apiClient.post('/services', payload);
export const updateService = (id, payload) => apiClient.put(`/services/${id}`, payload);
export const updateServiceStatus = (id, payload) => apiClient.patch(`/services/${id}/status`, payload);
export const deleteService = (id, force = false) =>
  apiClient.delete(`/services/${id}`, { params: force ? { force: 'true' } : {} });

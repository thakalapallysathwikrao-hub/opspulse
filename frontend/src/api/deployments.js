import apiClient from './client';

export const getDeployments = (params = {}) => apiClient.get('/deployments', { params });
export const getDeploymentById = (id) => apiClient.get(`/deployments/${id}`);
export const createDeployment = (payload) => apiClient.post('/deployments', payload);
export const updateDeploymentStatus = (id, payload) =>
  apiClient.patch(`/deployments/${id}/status`, payload);
export const deleteDeployment = (id) => apiClient.delete(`/deployments/${id}`);

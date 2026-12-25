import apiClient from './client';

export const getIncidents = (params = {}) => apiClient.get('/incidents', { params });
export const getIncidentById = (id) => apiClient.get(`/incidents/${id}`);
export const createIncident = (payload) => apiClient.post('/incidents', payload);
export const updateIncident = (id, payload) => apiClient.put(`/incidents/${id}`, payload);
export const updateIncidentStatus = (id, payload) => apiClient.patch(`/incidents/${id}/status`, payload);
export const assignIncident = (id, payload) => apiClient.patch(`/incidents/${id}/assign`, payload);
export const addIncidentUpdate = (id, payload) => apiClient.post(`/incidents/${id}/updates`, payload);
export const deleteIncident = (id) => apiClient.delete(`/incidents/${id}`);

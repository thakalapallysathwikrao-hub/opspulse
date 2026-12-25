import apiClient from './client';

export const getUsers = (params = {}) => apiClient.get('/users', { params });
export const createUser = (payload) => apiClient.post('/users', payload);
export const updateUser = (id, payload) => apiClient.put(`/users/${id}`, payload);
export const deleteUser = (id) => apiClient.delete(`/users/${id}`);

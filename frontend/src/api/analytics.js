import apiClient from './client';

export const getOverviewAnalytics = () => apiClient.get('/analytics/overview');
export const getIncidentAnalytics = (days = 14) =>
  apiClient.get('/analytics/incidents', { params: { days } });
export const getDeploymentAnalytics = (days = 14) =>
  apiClient.get('/analytics/deployments', { params: { days } });
export const getHealthStatus = () => apiClient.get('/health');
export const getRecentActivity = (limit = 15) =>
  apiClient.get('/activity', { params: { limit } });

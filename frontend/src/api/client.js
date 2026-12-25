import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const serverMessage = error.response?.data?.message;
    const validationErrors = error.response?.data?.errors;
    const status = error.response?.status;

    let message = serverMessage || error.message || 'An unexpected error occurred.';
    if (!error.response && error.code === 'ERR_NETWORK') {
      message = 'Cannot reach the OpsPulse backend server. Verify the API is running.';
    }

    const enrichedError = new Error(message);
    enrichedError.status = status;
    enrichedError.validationErrors = validationErrors || null;
    enrichedError.data = error.response?.data || null;
    return Promise.reject(enrichedError);
  }
);

export default apiClient;

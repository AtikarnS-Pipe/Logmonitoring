import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

// Add request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`Making ${config.method?.toUpperCase()} request to ${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export const dockerAPI = {
  // Get all containers
  getContainers: () => api.get('/api/docker/containers'),
  
  // Get container details
  getContainerDetails: (containerId) => api.get(`/api/docker/containers/${containerId}`),
  
  // Discover API routes for a container
  discoverRoutes: (containerId) => api.post(`/api/docker/containers/${containerId}/discover`),
  
  // Get container logs
  getContainerLogs: (containerId, tail = 100) => 
    api.get(`/api/docker/containers/${containerId}/logs?tail=${tail}`),
};

export const logMonitorAPI = {
  // Start log monitoring
  startLogMonitoring: (containerId) =>
    api.post(`/api/monitor/start/${containerId}`),
  
  // Stop log monitoring
  stopLogMonitoring: (containerId) => api.post(`/api/monitor/stop/${containerId}`),
  
  // Get monitoring status
  getMonitoringStatus: () => api.get('/api/monitor/status'),
  
  // Get container monitoring status
  getContainerStatus: (containerId) => api.get(`/api/monitor/status/${containerId}`),
  
  // Get log history
  getLogHistory: (containerId, limit = 100) => 
    api.get(`/api/monitor/logs/${containerId}?limit=${limit}`),
  
  // Get health statistics
  getHealthStats: (containerId) => api.get(`/api/monitor/stats/${containerId}`),
  
  // Get API activity summary
  getApiActivity: (containerId, minutes = 5) => 
    api.get(`/api/monitor/activity/${containerId}?minutes=${minutes}`),
};

// Keep the old monitorAPI for backward compatibility during transition
export const monitorAPI = logMonitorAPI;

export default api; 
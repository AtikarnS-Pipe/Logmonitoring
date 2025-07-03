import axios from 'axios';

// Factory function to create API instance for a specific server
const createServerAPI = (serverUrl) => {
  const api = axios.create({
    baseURL: serverUrl,
    timeout: 30000,
  });

  // Add request interceptor for logging
  api.interceptors.request.use(
    (config) => {
      console.log(`Making ${config.method?.toUpperCase()} request to ${serverUrl}${config.url}`);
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

  return api;
};

// Multi-server API service
export class MultiServerAPI {
  constructor() {
    this.serverAPIs = new Map(); // serverUrl -> api instance
  }

  // Add a server to the API service
  addServer(serverUrl, name) {
    const api = createServerAPI(serverUrl);
    this.serverAPIs.set(serverUrl, { api, name });
    return api;
  }

  // Remove a server from the API service
  removeServer(serverUrl) {
    this.serverAPIs.delete(serverUrl);
  }

  // Get API instance for a server
  getServerAPI(serverUrl) {
    const serverData = this.serverAPIs.get(serverUrl);
    return serverData ? serverData.api : null;
  }

  // Get all servers
  getServers() {
    return Array.from(this.serverAPIs.entries()).map(([url, data]) => ({
      url,
      name: data.name
    }));
  }

  // Test server connection
  async testServer(serverUrl) {
    try {
      const api = this.getServerAPI(serverUrl) || createServerAPI(serverUrl);
      const response = await api.get('/api/health');
      return {
        success: true,
        data: response.data,
        message: 'Server is reachable'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: 'Server is not reachable'
      };
    }
  }

  // Docker API methods for a specific server
  createDockerAPI(serverUrl) {
    const api = this.getServerAPI(serverUrl);
    if (!api) {
      throw new Error(`Server ${serverUrl} not found`);
    }

    return {
      // Get all containers
      getContainers: () => api.get('/api/docker/containers'),
      
      // Get container details
      getContainerDetails: (containerId) => api.get(`/api/docker/containers/${containerId}`),
      
      // Get container logs
      getContainerLogs: (containerId, tail = 100) => 
        api.get(`/api/docker/containers/${containerId}/logs?tail=${tail}`),

      // Start log monitoring
      startLogMonitoring: (containerId) =>
        api.post(`/api/docker/containers/${containerId}/monitor/start`),
      
      // Stop log monitoring
      stopLogMonitoring: (containerId) => 
        api.post(`/api/docker/containers/${containerId}/monitor/stop`),
      
      // Get monitoring status
      getMonitoringStatus: () => api.get('/api/docker/monitor/status'),
      
      // Get container monitoring status
      getContainerStatus: (containerId) => 
        api.get(`/api/docker/containers/${containerId}/monitor/status`),
      
      // Get log history
      getLogHistory: (containerId, limit = 100) => 
        api.get(`/api/docker/containers/${containerId}/monitor/logs?limit=${limit}`),
      
      // Get health statistics for monitored logs
      getHealthStats: (containerId) => 
        api.get(`/api/docker/containers/${containerId}/monitor/stats`),
      
      // Get API activity summary
      getApiActivity: (containerId, minutes = 5) => 
        api.get(`/api/docker/containers/${containerId}/monitor/activity?minutes=${minutes}`),
      
      // Force stop monitoring (clears locks)
      forceStopLogMonitoring: (containerId) =>
        api.post(`/api/docker/containers/${containerId}/monitor/force-stop`),
      
      // Get detailed monitoring status including locks
      getDetailedMonitoringStatus: () => 
        api.get('/api/docker/monitor/status/detailed'),
      
      // Clear all locks (emergency use)
      clearAllLocks: () => 
        api.post('/api/docker/monitor/clear-locks'),
      
      // Check lock status for specific container
      getLockStatus: (containerId) =>
        api.get(`/api/docker/containers/${containerId}/monitor/lock-status`),
      
      // Get Docker (daemon) statistics – container counts, images, volumes, etc.
      getSystemStats: () => api.get('/api/docker/system/stats'),
      
      // Get host-level CPU / memory / storage statistics
      getHostSystemStats: () => api.get('/api/system/stats'),
      
      // Get container stats (real Docker API)
      getContainerStats: (containerId) => 
        api.get(`/api/docker/containers/${containerId}/stats`),
      
      // Get container resource usage summary
      getContainerResources: (containerId) => 
        api.get(`/api/docker/containers/${containerId}/resources`),
      
      // Get all containers with their resource usage
      getContainersWithStats: () => 
        api.get('/api/docker/containers-with-stats'),
    };
  }
}

// Create singleton instance
const multiServerAPI = new MultiServerAPI();

// Backward compatibility - create default API if no servers are configured
// In development, use the proxy (empty string means relative URLs)
// In production, use environment variable or fallback to configured server port
const DEFAULT_SERVER_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.VITE_NODE_ENV === 'development' ? '' : `http://localhost:${import.meta.env.VITE_SERVER_PORT || 5555}`);

// Always add a default server for backward compatibility
multiServerAPI.addServer(DEFAULT_SERVER_URL, 'Default Server');

// Export backward compatible API for legacy code
export const dockerAPI = DEFAULT_SERVER_URL ? multiServerAPI.createDockerAPI(DEFAULT_SERVER_URL) : null;
export const logMonitorAPI = dockerAPI; // Alias for backward compatibility
export const monitorAPI = dockerAPI; // Alias for backward compatibility

export default multiServerAPI; 
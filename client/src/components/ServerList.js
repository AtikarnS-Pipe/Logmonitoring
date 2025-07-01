import React, { useState, useEffect } from 'react';
import { Server, Plus, Trash2, CheckCircle, XCircle, Loader, HardDrive, Cpu, MemoryStick, Container } from 'lucide-react';
import multiServerAPI from '../services/api';

function ServerList({ onServerSelect, selectedServer }) {
  const [servers, setServers] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newServerName, setNewServerName] = useState('');
  const [newServerUrl, setNewServerUrl] = useState('');
  const [testingServers, setTestingServers] = useState(new Set());
  const [serverStatus, setServerStatus] = useState(new Map());
  const [serverStats, setServerStats] = useState(new Map());
  const [loadingStats, setLoadingStats] = useState(new Set());

  useEffect(() => {
    loadServers();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh server stats every 5 seconds
  useEffect(() => {
    const refreshStats = () => {
      servers.forEach(server => {
        const status = serverStatus.get(server.url);
        // Only refresh stats for servers that are online
        if (status && status.success) {
          fetchServerStats(server.url);
        }
      });
    };

    // Set up interval to refresh stats every 5 seconds
    const interval = setInterval(refreshStats, 5000);

    // Cleanup interval on component unmount
    return () => clearInterval(interval);
  }, [servers, serverStatus]); // Re-setup interval when servers or status changes

  const loadServers = () => {
    const savedServers = localStorage.getItem('servers');
    let parsedServers = [];
    
    if (savedServers) {
      parsedServers = JSON.parse(savedServers);
    }

    // In development, automatically add localhost server if no servers exist
    if (parsedServers.length === 0 && process.env.NODE_ENV === 'development') {
      parsedServers = [{
        id: 'localhost-dev',
        name: 'Local Development Server',
        url: 'http://localhost:5001',
        addedAt: new Date().toISOString(),
        isDefault: true
      }];
      saveServers(parsedServers);
    }

    setServers(parsedServers);
    
    // Add servers to API service
    parsedServers.forEach(server => {
      multiServerAPI.addServer(server.url, server.name);
    });

    // Test all servers and fetch stats
    parsedServers.forEach(server => {
      testServerConnection(server.url, false);
      fetchServerStats(server.url);
    });
  };

  const saveServers = (updatedServers) => {
    localStorage.setItem('servers', JSON.stringify(updatedServers));
  };

  const testServerConnection = async (serverUrl, showLoading = true) => {
    if (showLoading) {
      setTestingServers(prev => new Set(prev).add(serverUrl));
    }
    
    try {
      const result = await multiServerAPI.testServer(serverUrl);
      const newStatus = new Map(serverStatus);
      newStatus.set(serverUrl, result);
      setServerStatus(newStatus);
      
      // If connection is successful, fetch stats
      if (result.success) {
        fetchServerStats(serverUrl);
      }
    } catch (error) {
      const newStatus = new Map(serverStatus);
      newStatus.set(serverUrl, { success: false, error: error.message });
      setServerStatus(newStatus);
    }
    
    if (showLoading) {
      setTestingServers(prev => {
        const newSet = new Set(prev);
        newSet.delete(serverUrl);
        return newSet;
      });
    }
  };

  const fetchServerStats = async (serverUrl) => {
    setLoadingStats(prev => new Set(prev).add(serverUrl));
    
    try {
      const dockerAPI = multiServerAPI.createDockerAPI(serverUrl);
      const response = await dockerAPI.getSystemStats();
      
      const newStats = new Map(serverStats);
      newStats.set(serverUrl, response.data.data);
      setServerStats(newStats);
    } catch (error) {
      console.error(`Error fetching stats for ${serverUrl}:`, error);
      // Set empty stats on error
      const newStats = new Map(serverStats);
      newStats.set(serverUrl, null);
      setServerStats(newStats);
    }
    
    setLoadingStats(prev => {
      const newSet = new Set(prev);
      newSet.delete(serverUrl);
      return newSet;
    });
  };

  const addServer = async () => {
    if (!newServerName.trim() || !newServerUrl.trim()) {
      alert('Please enter both server name and URL');
      return;
    }

    // Validate URL format
    try {
      new URL(newServerUrl);
    } catch {
      alert('Please enter a valid URL (e.g., https://api.example.com)');
      return;
    }

    // Test server connection first
    setTestingServers(prev => new Set(prev).add(newServerUrl));
    const testResult = await multiServerAPI.testServer(newServerUrl);
    setTestingServers(prev => {
      const newSet = new Set(prev);
      newSet.delete(newServerUrl);
      return newSet;
    });

    if (!testResult.success) {
      alert(`Cannot connect to server: ${testResult.error}`);
      return;
    }

    const newServer = {
      id: Date.now().toString(),
      name: newServerName.trim(),
      url: newServerUrl.trim(),
      addedAt: new Date().toISOString()
    };

    const updatedServers = [...servers, newServer];
    setServers(updatedServers);
    saveServers(updatedServers);
    
    // Add to API service
    multiServerAPI.addServer(newServer.url, newServer.name);
    
    // Update status and fetch stats
    const newStatus = new Map(serverStatus);
    newStatus.set(newServer.url, testResult);
    setServerStatus(newStatus);
    
    fetchServerStats(newServer.url);

    // Reset form
    setNewServerName('');
    setNewServerUrl('');
    setShowAddForm(false);
  };

  const removeServer = (serverId) => {
    const serverToRemove = servers.find(s => s.id === serverId);
    if (serverToRemove) {
      const updatedServers = servers.filter(s => s.id !== serverId);
      setServers(updatedServers);
      saveServers(updatedServers);
      
      // Remove from API service
      multiServerAPI.removeServer(serverToRemove.url);
      
      // Remove from status and stats
      const newStatus = new Map(serverStatus);
      newStatus.delete(serverToRemove.url);
      setServerStatus(newStatus);
      
      const newStats = new Map(serverStats);
      newStats.delete(serverToRemove.url);
      setServerStats(newStats);

      // If this was the selected server, clear selection
      if (selectedServer && selectedServer.id === serverId) {
        onServerSelect(null);
      }
    }
  };

  const handleServerSelect = (server) => {
    const status = serverStatus.get(server.url);
    if (status && status.success) {
      onServerSelect(server);
    } else {
      alert('Cannot select this server. Please ensure it is online and accessible.');
    }
  };

  const getStatusIcon = (serverUrl) => {
    const status = serverStatus.get(serverUrl);
    const isTesting = testingServers.has(serverUrl);

    if (isTesting) {
      return <Loader className="h-4 w-4 text-blue-500 animate-spin" />;
    }

    if (!status) {
      return <div className="h-4 w-4 rounded-full bg-gray-400" />;
    }

    return status.success ? 
      <CheckCircle className="h-4 w-4 text-green-500" /> : 
      <XCircle className="h-4 w-4 text-red-500" />;
  };

  const renderServerStats = (serverUrl) => {
    const stats = serverStats.get(serverUrl);
    const isLoadingStats = loadingStats.has(serverUrl);
    const status = serverStatus.get(serverUrl);

    if (!status || !status.success) {
      return (
        <div className="text-xs text-gray-500 dark:text-gray-400">
          Server offline
        </div>
      );
    }

    if (isLoadingStats) {
      return (
        <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
          <Loader className="h-3 w-3 animate-spin mr-1" />
          Loading stats...
        </div>
      );
    }

    if (!stats) {
      return (
        <div className="text-xs text-red-500 dark:text-red-400">
          Failed to load stats
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-3 text-sm px-2">
        {/* Container counts */}
        <div className="flex items-center">
          <Container className="h-3 w-3 text-blue-500 mr-1" />
          <span className="text-gray-600 dark:text-gray-300">
            Containers: {stats.containers.running}/{stats.containers.total}
          </span>
        </div>
        
        {/* CPU Usage */}
        <div className="flex items-center">
          <Cpu className="h-3 w-3 text-green-500 mr-1" />
          <span className="text-gray-600 dark:text-gray-300">
            CPU: {stats.cpu.usage}%
          </span>
        </div>
        
        {/* RAM Usage */}
        <div className="flex items-center">
          <MemoryStick className="h-3 w-3 text-yellow-500 mr-1" />
          <span className="text-gray-600 dark:text-gray-300">
            RAM: {stats.memory.used}GB/{stats.memory.total}GB
          </span>
        </div>
        
        {/* Storage Usage */}
        <div className="flex items-center">
          <HardDrive className="h-3 w-3 text-purple-500 mr-1" />
          <span className="text-gray-600 dark:text-gray-300">
            Storage: {stats.storage.percentage}%
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Server className="h-6 w-6 text-blue-600 dark:text-blue-400 mr-3" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Servers</h2>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 flex items-center"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Server
        </button>
      </div>

      {showAddForm && (
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 shadow-lg">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add New Server</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Server Name
              </label>
              <input
                type="text"
                value={newServerName}
                onChange={(e) => setNewServerName(e.target.value)}
                placeholder="e.g., Production Server"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Server URL
              </label>
              <input
                type="url"
                value={newServerUrl}
                onChange={(e) => setNewServerUrl(e.target.value)}
                placeholder="https://api.example.com"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={addServer}
                disabled={testingServers.has(newServerUrl)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center"
              >
                {testingServers.has(newServerUrl) && (
                  <Loader className="h-4 w-4 mr-2 animate-spin" />
                )}
                Add Server
              </button>
            </div>
          </div>
        </div>
      )}

      {servers.length === 0 ? (
        <div className="text-center py-12">
          <Server className="h-12 w-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Servers</h3>
          <p className="text-gray-600 dark:text-gray-300 text-sm">
            Add your first server to start monitoring container logs
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {servers.map((server) => {
            const status = serverStatus.get(server.url);
            const isSelected = selectedServer && selectedServer.id === server.id;
            
            return (
              <div
                key={server.id}
                className={`bg-white dark:bg-gray-800 rounded-lg p-4 border ${
                  isSelected 
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' 
                    : 'border-gray-200 dark:border-gray-700'
                } hover:border-blue-300 dark:hover:border-blue-600 transition-colors duration-200 cursor-pointer`}
                onClick={() => handleServerSelect(server)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center flex-1 gap-3">
                    <div className="mr-3">
                      {getStatusIcon(server.url)}
                    </div>
                    <div className="flex flex-col">
                      <h4 className="font-medium text-gray-900 dark:text-white">{server.name}</h4>
                      <p className="text-sm text-gray-600 dark:text-gray-300">{server.url}</p>
                      {status && (
                        <p className={`text-xs ${status.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {status.success ? 'Online' : `Offline: ${status.error}`}
                        </p>
                      )}
                    </div>
                      {/* System Stats */}
                      <div className="">
                        {renderServerStats(server.url)}
                      </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        testServerConnection(server.url, true);
                      }}
                      disabled={testingServers.has(server.url)}
                      className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm"
                    >
                      Test
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeServer(server.id);
                      }}
                      className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ServerList; 
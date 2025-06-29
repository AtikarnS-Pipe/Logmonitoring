import React, { useState, useEffect } from 'react';
import { ArrowLeft, Activity, StopCircle, PlayCircle, BarChart3, AlertTriangle, CheckCircle, Clock, FileText, Save } from 'lucide-react';
import { monitorAPI } from '../services/api';
import socketService from '../services/socketService';

const MonitoringDashboard = ({ container, routes, onBack, onSavedConfigsUpdate, initialInterval = 5000 }) => {
  const [monitoring, setMonitoring] = useState(false);
  const [results, setResults] = useState([]);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [interval, setInterval] = useState(initialInterval);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [responseData, setResponseData] = useState({});
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState('');

  useEffect(() => {
    // Listen for real-time updates
    socketService.on('monitoring-update', handleMonitoringUpdate);
    
    // Auto-start monitoring when component mounts
    startMonitoring();
    
    return () => {
      socketService.off('monitoring-update');
      stopMonitoring();
    };
  }, []);

  useEffect(() => {
    if (container) {
      fetchStats();
    }
  }, [container]);

  useEffect(() => {
    // Update interval when initialInterval prop changes (e.g., when loading a saved config)
    setInterval(initialInterval);
  }, [initialInterval]);

  const saveConfiguration = () => {
    if (!saveName.trim()) return;
    
    const config = {
      id: Date.now().toString(),
      name: saveName.trim(),
      container: {
        id: container.id,
        name: container.name,
        image: container.image
      },
      routes: routes,
      interval: interval,
      savedAt: new Date().toISOString()
    };

    // Get existing configs
    const existingConfigs = JSON.parse(localStorage.getItem('monitoringConfigs') || '[]');
    const newConfigs = [...existingConfigs, config];
    localStorage.setItem('monitoringConfigs', JSON.stringify(newConfigs));
    
    // Update the parent component's saved configs
    if (onSavedConfigsUpdate) {
      onSavedConfigsUpdate();
    }
    
    setShowSaveModal(false);
    setSaveName('');
  };

  const handleMonitoringUpdate = (data) => {
    if (data.containerId === container.id) {
      setResults(prev => [...prev.slice(-99), data]);
      fetchStats();
      
      // Store response data for each route
      const newResponseData = {};
      data.results.forEach(result => {
        newResponseData[result.url] = result;
      });
      setResponseData(newResponseData);
    }
  };

  const startMonitoring = async () => {
    try {
      setError(null);
      await monitorAPI.startMonitoring(container.id, routes, interval);
      setMonitoring(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start monitoring');
      console.error('Error starting monitoring:', err);
    }
  };

  const stopMonitoring = async () => {
    try {
      setError(null);
      await monitorAPI.stopMonitoring(container.id);
      setMonitoring(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to stop monitoring');
      console.error('Error stopping monitoring:', err);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await monitorAPI.getContainerStats(container.id);
      setStats(response.data.data);
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const formatResponsePayload = (result) => {
    if (!result) return 'No data available';
    
    try {
      const payload = {
        status: result.status,
        responseTime: `${result.responseTime}ms`,
        timestamp: new Date(result.timestamp).toLocaleString(),
        success: result.success,
        contentType: result.contentType,
        contentLength: result.contentLength,
        ...(result.headers && { headers: result.headers }),
        ...(result.responseBody && { responseBody: JSON.parse(result.responseBody) }),
        ...(result.error && { error: result.error }),
        ...(result.errorCode && { errorCode: result.errorCode })
      };
      
      return JSON.stringify(payload, null, 2);
    } catch (error) {
      // If JSON parsing fails, show raw response body
      if (result.responseBody) {
        const payload = {
          status: result.status,
          responseTime: `${result.responseTime}ms`,
          timestamp: new Date(result.timestamp).toLocaleString(),
          success: result.success,
          contentType: result.contentType,
          contentLength: result.contentLength,
          ...(result.headers && { headers: result.headers }),
          responseBody: result.responseBody,
          ...(result.error && { error: result.error }),
          ...(result.errorCode && { errorCode: result.errorCode })
        };
        return JSON.stringify(payload, null, 2);
      }
      return 'Error formatting response data';
    }
  };

  const getOverallHealth = () => {
    if (!stats) return { status: 'unknown', color: 'gray' };
    
    if (stats.successRate >= 95) return { status: 'healthy', color: 'green' };
    if (stats.successRate >= 80) return { status: 'warning', color: 'yellow' };
    return { status: 'critical', color: 'red' };
  };

  const health = getOverallHealth();

  return (
    <div className="w-full">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <button
              onClick={onBack}
              className="mr-4 p-2 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Monitoring Dashboard</h2>
              <p className="text-gray-600 dark:text-gray-300">
                {container.name} - {routes.length} endpoint{routes.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSaveModal(true)}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors duration-200 flex items-center"
          >
            <Save className="h-4 w-4 mr-2" />
            Save Config
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-4 mb-2">
          <div className="flex items-center space-x-2">
            <label htmlFor="interval" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Interval (ms):
            </label>
            <input
              id="interval"
              type="number"
              value={interval}
              onChange={(e) => setInterval(Number(e.target.value))}
              className="w-20 px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              min="1000"
              max="60000"
              step="1000"
            />
          </div>
          
          <button
            onClick={monitoring ? stopMonitoring : startMonitoring}
            className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 flex items-center ${
              monitoring
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {monitoring ? (
              <>
                <StopCircle className="h-4 w-4 mr-2" />
                Stop Monitoring
              </>
            ) : (
              <>
                <PlayCircle className="h-4 w-4 mr-2" />
                Start Monitoring
              </>
            )}
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 mr-2" />
              <p className="text-red-800 dark:text-red-200">{error}</p>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className={`p-2 rounded-lg ${health.color === 'green' ? 'bg-green-100 dark:bg-green-900' : health.color === 'yellow' ? 'bg-yellow-100 dark:bg-yellow-900' : 'bg-red-100 dark:bg-red-900'}`}>
                  {health.color === 'green' ? <CheckCircle className={`h-6 w-6 text-green-600 dark:text-green-400`} /> : <AlertTriangle className={`h-6 w-6 text-${health.color}-600 dark:text-${health.color}-400`} />}
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Overall Health</p>
                  <p className={`text-2xl font-bold text-${health.color}-600 dark:text-${health.color}-400 capitalize`}>
                    {health.status}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900">
                  <BarChart3 className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Success Rate</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.successRate?.toFixed(1) || 0}%
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900">
                  <Clock className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Avg Response Time</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.avgResponseTime?.toFixed(0) || 0}ms
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900">
                  <Activity className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Total Requests</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.totalRequests || 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Route Status */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Route Status</h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              Click on a route to view its response payload
            </p>
          </div>
          <div className="p-6">
            {routes.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-center py-8">No routes selected</p>
            ) : (
              <div className="space-y-3">
                {routes.map((route, index) => {
                  const result = responseData[route.url];
                  const isSelected = selectedRoute === route.url;
                  
                  return (
                    <div
                      key={index}
                      onClick={() => setSelectedRoute(route.url)}
                      className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-400'
                          : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className={`w-3 h-3 rounded-full mr-3 ${
                            result?.success 
                              ? 'bg-green-500' 
                              : result?.success === false 
                                ? 'bg-red-500' 
                                : 'bg-gray-400'
                          }`}></div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {route.method} {route.path}
                            </p>
                            <p className="text-sm text-gray-600 dark:text-gray-300">
                              {route.url}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {result && (
                            <>
                              <p className={`text-sm font-medium ${
                                result.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                              }`}>
                                {result.status || 'N/A'}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {result.responseTime}ms
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Response Payload */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center">
              <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Response Payload</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              {selectedRoute ? `Response from ${selectedRoute}` : 'Select a route to view response data'}
            </p>
          </div>
          <div className="p-6">
            {selectedRoute && responseData[selectedRoute] ? (
              <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 overflow-auto max-h-96">
                <pre className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                  {formatResponsePayload(responseData[selectedRoute])}
                </pre>
              </div>
            ) : (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Route Selected</h3>
                <p className="text-gray-600 dark:text-gray-300">
                  Click on a route in the left panel to see its response data
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save Configuration Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Save Configuration</h3>
            
            <div className="mb-4">
              <label htmlFor="configName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Configuration Name
              </label>
              <input
                id="configName"
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="Enter configuration name..."
                autoFocus
              />
            </div>
            
            <div className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              <p><strong>Container:</strong> {container.name}</p>
              <p><strong>Routes:</strong> {routes.length} endpoint{routes.length !== 1 ? 's' : ''}</p>
              <p><strong>Interval:</strong> {interval/1000}s</p>
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowSaveModal(false)}
                className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={saveConfiguration}
                disabled={!saveName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MonitoringDashboard; 
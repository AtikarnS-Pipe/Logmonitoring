import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Activity, AlertTriangle, CheckCircle, Clock, Terminal, Star } from 'lucide-react';
import multiServerAPI from '../services/api';
import socketService from '../services/socketService';

// Global tracking to prevent multiple instances
let globalActiveContainer = null;

const LogMonitoringDashboard = ({ container, server, onBack, onAddToFavorites, onRemoveFromFavorites, isFavorite }) => {
  const [logHistory, setLogHistory] = useState([]);
  const [healthStats, setHealthStats] = useState(null);
  const [error, setError] = useState(null);
  const logContainerRef = useRef(null);

  useEffect(() => {
    const currentContainerId = container.id;
    console.log(`🔄 COMPONENT MOUNT: Setting up monitoring for container: ${currentContainerId}`);
    console.log(`📊 Global active container before setup: ${globalActiveContainer}`);
    console.log(`🌐 Connecting to server: ${server.url}`);
    
    // Connect to the specific server for WebSocket
    socketService.connect(server.url);
    socketService.switchToServer(server.url);
    
    // If another container is being monitored globally, stop it first
    if (globalActiveContainer && globalActiveContainer !== currentContainerId) {
      console.log(`🛑 STOPPING GLOBAL MONITORING for: ${globalActiveContainer}`);
      try {
        const dockerAPI = multiServerAPI.createDockerAPI(server.url);
        dockerAPI.stopLogMonitoring(globalActiveContainer).catch(console.error);
      } catch (err) {
        console.error('Error stopping previous monitoring:', err);
      }
    }
    
    // Set this as the global active container
    globalActiveContainer = currentContainerId;
    console.log(`✅ SET GLOBAL ACTIVE CONTAINER: ${globalActiveContainer}`);
    
    // Reset state for new container
    setLogHistory([]);
    setHealthStats(null);
    setError(null);
    
    // Nuclear cleanup of all socket listeners
    console.log(`🧹 NUCLEAR SOCKET CLEANUP`);
    socketService.off('log-update');
    
    // Set up single listener
    const handleUpdate = (data) => {
      console.log(`📥 SOCKET RECEIVED: container=${data.containerId}, current=${currentContainerId}, global=${globalActiveContainer}`);
      console.log(`🌐 Socket connection status for ${server.url}: ${socketService.isConnected(server.url)}`);
      
      // Only process if this is for our container AND we're the global active container
      if (data.containerId === currentContainerId && globalActiveContainer === currentContainerId) {
        console.log(`✅ PROCESSING UPDATE for ${currentContainerId}`);
        setLogHistory(prev => {
          const newHistory = [...prev.slice(-99), data.analysis];
          console.log(`📝 Log history updated: ${newHistory.length} entries`);
          return newHistory;
        });
        setHealthStats(data.stats);
      } else {
        console.log(`❌ IGNORING UPDATE: not for active container`);
      }
    };
    
    socketService.on('log-update', handleUpdate);
    
    // Auto-start monitoring for this container (with small delay to prevent race conditions)
    const startMonitoringForContainer = async () => {
      try {
        // Small delay to ensure cleanup is complete
        await new Promise(resolve => setTimeout(resolve, 500));
        
        console.log(`🚀 STARTING API CALL for container: ${currentContainerId}`);
        const dockerAPI = multiServerAPI.createDockerAPI(server.url);
        await dockerAPI.startLogMonitoring(currentContainerId);
        console.log(`✅ API CALL SUCCESS for container: ${currentContainerId}`);
      } catch (err) {
        console.error('❌ API CALL FAILED:', err);
        setError(err.response?.data?.error || 'Failed to start log monitoring');
      }
    };
    
    startMonitoringForContainer();
    
    return () => {
      console.log(`🧽 COMPONENT CLEANUP for container: ${currentContainerId}`);
      console.log(`📊 Global active container during cleanup: ${globalActiveContainer}`);
      
      // Only cleanup if we're still the active container
      if (globalActiveContainer === currentContainerId) {
        console.log(`🛑 CLEANING UP GLOBAL ACTIVE CONTAINER: ${currentContainerId}`);
        globalActiveContainer = null;
        socketService.off('log-update');
        try {
          const dockerAPI = multiServerAPI.createDockerAPI(server.url);
          dockerAPI.stopLogMonitoring(currentContainerId).catch(console.error);
        } catch (err) {
          console.error('Error stopping monitoring during cleanup:', err);
        }
      } else {
        console.log(`⏭️  SKIPPING CLEANUP: not global active container`);
      }
    };
  }, [container.id]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    // Small delay to ensure DOM has updated
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 100);
    
    return () => clearTimeout(timer);
  }, [logHistory]);

  const scrollToBottom = () => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTo({
        top: logContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };





  const handleFavoriteToggle = () => {
    if (isFavorite) {
      onRemoveFromFavorites(container);
    } else {
      onAddToFavorites(container);
    }
  };

  return (
    <div className="w-full h-full">
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center">
            <button
              onClick={onBack}
              className="mr-4 p-2 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Log Monitoring Dashboard</h2>
              <p className="text-gray-600 dark:text-gray-300">
                {container.name} - {server.name} ({server.url})
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Analyzing container logs for API health indicators
              </p>
            </div>
          </div>
          
          <button
            onClick={handleFavoriteToggle}
            className={`p-3 rounded-lg transition-colors duration-200 ${
              isFavorite
                ? 'bg-yellow-100 text-yellow-600 hover:bg-yellow-200 dark:bg-yellow-900 dark:text-yellow-400 dark:hover:bg-yellow-800'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
            }`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="mb-2">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-sm text-gray-600 dark:text-gray-300">
              Live monitoring active - Analyzing container logs for API health
            </span>
          </div>
        </div>

        {/* {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 mr-2" />
              <p className="text-red-800 dark:text-red-200">{error}</p>
            </div>
          </div>
        )} */}

        {healthStats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900">
                  <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Healthy Logs</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.healthyPercent || 0}%
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900">
                  <Clock className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Warnings</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.warning || 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900">
                  <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Errors</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.error || 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center">
                <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900">
                  <Activity className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Total Logs</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.total || 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <Terminal className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Live Log Stream</h3>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
            Real-time analysis of container logs for API health indicators
          </p>
        </div>
        <div className="p-6">
          <div 
            ref={logContainerRef}
            className="bg-gray-900 rounded-lg p-4 h-96 overflow-y-auto font-mono text-sm"
          >
            {logHistory.length === 0 ? (
              <div className="text-gray-400 text-center py-8">
                <Terminal className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No logs available</p>
                <p className="text-xs mt-1">
                  Waiting for log data...
                </p>
              </div>
            ) : (
              logHistory.map((log, index) => (
                <div key={`${log.timestamp}-${index}`} className="mb-2 p-2 rounded bg-gray-800 border-l-4 border-blue-500">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 text-xs mb-1">
                        <span className={`font-mono text-sm ${log.dockerTimestamp ? 'text-blue-400' : 'text-gray-400'}`} 
                              title={`${log.dockerTimestamp ? 'Docker timestamp: ' + log.dockerTimestamp : 'Fallback timestamp: ' + log.timestamp}`}>
                          {log.dockerTimestamp ? 
                            new Date(log.dockerTimestamp).toLocaleTimeString() + '.' + new Date(log.dockerTimestamp).getMilliseconds().toString().padStart(3, '0') :
                            new Date(log.timestamp).toLocaleTimeString()
                          }
                        </span>
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          log.healthStatus === 'healthy' ? 'bg-green-600 text-white' :
                          log.healthStatus === 'warning' ? 'bg-yellow-600 text-white' :
                          log.healthStatus === 'error' ? 'bg-red-600 text-white' :
                          'bg-gray-600 text-white'
                        }`}>
                          {log.healthStatus}
                        </span>
                        {log.httpMethod && (
                          <span className="text-blue-400 font-medium">{log.httpMethod}</span>
                        )}
                        {log.httpStatus && (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            log.httpStatus >= 200 && log.httpStatus < 300 ? 'bg-green-600 text-white' :
                            log.httpStatus >= 400 && log.httpStatus < 500 ? 'bg-yellow-600 text-white' :
                            log.httpStatus >= 500 ? 'bg-red-600 text-white' :
                            'bg-gray-600 text-white'
                          }`}>
                            {log.httpStatus}
                          </span>
                        )}
                        {log.clientIp && (
                          <span className="text-purple-400 text-xs">{log.clientIp}</span>
                        )}
                        {log.path && (
                          <span className="text-green-400 text-xs">{log.path}</span>
                        )}
                      </div>
                      <div className="text-gray-300 text-sm font-mono break-all">
                        {log.logLine}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LogMonitoringDashboard;

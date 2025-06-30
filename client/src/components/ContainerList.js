import React, { useState, useEffect } from 'react';
import { Container, Play, Square, RefreshCw, Search, AlertCircle, Pause, RotateCcw, FileX, Clock, ArrowLeft } from 'lucide-react';
import multiServerAPI from '../services/api';

const ContainerList = ({ onContainerSelect, server, onBack }) => {
  const [containers, setContainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all'); // all, running, stopped

  useEffect(() => {
    if (server) {
      fetchContainers();
    }
  }, [server]);

  const fetchContainers = async () => {
    if (!server) {
      setError('No server selected');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const dockerAPI = multiServerAPI.createDockerAPI(server.url);
      const response = await dockerAPI.getContainers();
      setContainers(response.data.data || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch containers');
      console.error('Error fetching containers:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredContainers = containers.filter(container => {
    const matchesSearch = container.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         container.image.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = filter === 'all' || 
                         (filter === 'running' && container.state === 'running') ||
                         (filter === 'stopped' && container.state !== 'running');
    
    return matchesSearch && matchesFilter;
  });

  const getStateColor = (state) => {
    switch (state.toLowerCase()) {
      case 'running':
        return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
      case 'exited':
        return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
      case 'paused':
        return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
      case 'restarting':
        return 'text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30';
      case 'created':
        return 'text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-900/30';
      default:
        return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-700';
    }
  };

  const getStateIcon = (state) => {
    switch (state.toLowerCase()) {
      case 'running':
        return <Play className="h-4 w-4" />;
      case 'exited':
        return <Square className="h-4 w-4" />;
      case 'paused':
        return <Pause className="h-4 w-4" />;
      case 'restarting':
        return <RotateCcw className="h-4 w-4" />;
      case 'created':
        return <Clock className="h-4 w-4" />;
      default:
        return <FileX className="h-4 w-4" />;
    }
  };

  const canBeMonitored = (state) => {
    return state.toLowerCase() === 'running';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-lg text-gray-600">Loading containers...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-900 border border-red-200 dark:border-red-700 rounded-lg p-6">
        <div className="flex items-center">
          <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400 mr-2" />
          <h3 className="text-lg font-medium text-red-800 dark:text-red-200">Error Loading Containers</h3>
        </div>
        <p className="text-red-700 dark:text-red-300 mt-2">{error}</p>
        <button
          onClick={fetchContainers}
          className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors duration-200"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex items-center">
          {onBack && (
            <button
              onClick={onBack}
              className="mr-4 p-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Docker Containers</h2>
            <p className="text-gray-600 dark:text-gray-300 mt-1">
              {server ? `Server: ${server.name} (${server.url})` : 'Select a server to view containers'}
            </p>
          </div>
        </div>
        
        <button
          onClick={fetchContainers}
          disabled={!server}
          className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </button>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search containers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">All Containers</option>
          <option value="running">Running Only</option>
          <option value="stopped">Stopped Only</option>
        </select>
      </div>

      {/* Container Grid */}
      {filteredContainers.length === 0 ? (
        <div className="text-center py-12">
          <Container className="h-12 w-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Containers Found</h3>
          <p className="text-gray-600 dark:text-gray-300">
            {searchTerm || filter !== 'all' 
              ? 'Try adjusting your search or filter criteria.'
              : 'No Docker containers are available.'
            }
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredContainers.map((container) => {
            const isMonitorable = canBeMonitored(container.state);
            return (
            <div
              key={container.id}
              onClick={() => onContainerSelect(container)}
              className={`bg-white dark:bg-gray-800 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer border p-6 ${
                isMonitorable 
                  ? 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600' 
                  : 'border-gray-300 dark:border-gray-600 opacity-75 hover:border-yellow-300 dark:hover:border-yellow-600'
              }`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <Container className="h-6 w-6 text-blue-600 mr-2" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                    {container.name}
                  </h3>
                </div>
                
                <div className={`flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStateColor(container.state)}`}>
                  {getStateIcon(container.state)}
                  <span className="ml-1 capitalize">{container.state}</span>
                </div>
              </div>
              
              <div className="space-y-2 mb-4">
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Image:</span>
                  <p className="text-sm text-gray-900 dark:text-gray-100 truncate">{container.image}</p>
                </div>
                
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Status:</span>
                  <p className="text-sm text-gray-900 dark:text-gray-100">{container.status}</p>
                </div>
              </div>
              
              {container.ports && container.ports.length > 0 && (
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Ports:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {container.ports.slice(0, 3).map((port, index) => (
                      <span
                        key={index}
                        className="bg-blue-100 dark:bg-blue-800 text-xs text-blue-800 dark:text-blue-200 px-2 py-1 rounded"
                      >
                        {port.publicPort ? `${port.publicPort}:${port.privatePort}` : port.privatePort}
                      </span>
                    ))}
                    {container.ports.length > 3 && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        +{container.ports.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              )}
              
              {!isMonitorable && (
                <div className="mt-4 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                  <div className="flex items-center">
                    <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400 mr-2" />
                    <span className="text-xs text-yellow-800 dark:text-yellow-200">
                      Container must be running to monitor APIs
                    </span>
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ContainerList; 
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

  const formatPorts = (ports) => {
    if (!ports || ports.length === 0) return 'None';
    
    const portStrings = ports.slice(0, 2).map(port => {
      return port.publicPort ? `${port.publicPort}:${port.privatePort}` : port.privatePort;
    });
    
    if (ports.length > 2) {
      portStrings.push(`+${ports.length - 2} more`);
    }
    
    return portStrings.join(', ');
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
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{server ? `Server Name: ${server.name}` : 'Select a server to view containers'}</h2>
            <p className="text-gray-600 dark:text-gray-300 mt-1">
              {server ? `(${server.url})` : ''}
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

      {/* Container Table */}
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
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Container
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Image
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    State
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Ports
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredContainers.map((container) => {
                  const isMonitorable = canBeMonitored(container.state);
                  return (
                    <tr
                      key={container.id}
                      onClick={() => onContainerSelect(container)}
                      className={`hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-150 cursor-pointer ${
                        !isMonitorable ? 'opacity-60' : ''
                      }`}
                    >
                      {/* Container Name */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <Container className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-3" />
                          <div>
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
                              {container.name}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-xs">
                              {container.id.substring(0, 12)}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Image */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white max-w-xs truncate" title={container.image}>
                          {container.image}
                        </div>
                      </td>

                      {/* State */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStateColor(container.state)}`}>
                          {getStateIcon(container.state)}
                          <span className="ml-1 capitalize">{container.state}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white max-w-xs truncate" title={container.status}>
                          {container.status}
                        </div>
                      </td>

                      {/* Ports */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {formatPorts(container.ports)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          className={`inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md transition-colors duration-200 ${
                            isMonitorable
                              ? 'text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-400 dark:bg-blue-900/20 dark:hover:bg-blue-900/40'
                              : 'text-yellow-700 bg-yellow-100 hover:bg-yellow-200 dark:text-yellow-400 dark:bg-yellow-900/20 dark:hover:bg-yellow-900/40'
                          }`}
                        >
                          {isMonitorable ? 'Monitor Logs' : 'View Details'}
                        </button>
                        {!isMonitorable && (
                          <div className="mt-1 flex items-center text-xs text-yellow-600 dark:text-yellow-400">
                            <AlertCircle className="h-3 w-3 mr-1" />
                            <span>Not running</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContainerList; 
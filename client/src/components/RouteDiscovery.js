import React, { useState, useEffect } from 'react';
import { ArrowLeft, Search, CheckCircle, XCircle, Globe, Clock, AlertCircle, Play } from 'lucide-react';
import { dockerAPI } from '../services/api';

const RouteDiscovery = ({ container, onRoutesSelect, onBack }) => {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRoutes, setSelectedRoutes] = useState([]);
  const [customRoute, setCustomRoute] = useState('');

  useEffect(() => {
    if (container) {
      discoverRoutes();
    }
  }, [container]);

  const discoverRoutes = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await dockerAPI.discoverRoutes(container.id);
      setRoutes(response.data.data.routes || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to discover routes');
      console.error('Error discovering routes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRouteToggle = (route) => {
    setSelectedRoutes(prev => {
      const isSelected = prev.some(r => r.url === route.url);
      if (isSelected) {
        return prev.filter(r => r.url !== route.url);
      } else {
        return [...prev, route];
      }
    });
  };

  const handleAddCustomRoute = () => {
    if (customRoute.trim()) {
      const newRoute = {
        url: customRoute.trim(),
        method: 'GET',
        discovered: false,
        custom: true
      };
      
      setRoutes(prev => [...prev, newRoute]);
      setSelectedRoutes(prev => [...prev, newRoute]);
      setCustomRoute('');
    }
  };

  const handleStartMonitoring = () => {
    if (selectedRoutes.length > 0) {
      // Transition to monitoring dashboard - monitoring will auto-start
      onRoutesSelect(selectedRoutes);
    }
  };

  const getStatusColor = (route) => {
    if (route.custom) return 'text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900';
    if (!route.discovered) return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900';
    if (route.status >= 200 && route.status < 300) return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900';
    if (route.status >= 300 && route.status < 400) return 'text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900';
    if (route.status >= 400) return 'text-red-600 bg-red-100';
    return 'text-gray-600 bg-gray-100';
  };

  const getStatusIcon = (route) => {
    if (route.custom) return <Globe className="h-4 w-4" />;
    if (!route.discovered) return <XCircle className="h-4 w-4" />;
    if (route.status >= 200 && route.status < 400) return <CheckCircle className="h-4 w-4" />;
    return <AlertCircle className="h-4 w-4" />;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-900 mr-4"
          >
            <ArrowLeft className="h-5 w-5 mr-1" />
            Back
          </button>
          <h2 className="text-2xl font-bold text-gray-900">Discovering API Routes</h2>
        </div>
        
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-lg text-gray-600">Discovering routes...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="flex items-center">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-900 mr-4"
          >
            <ArrowLeft className="h-5 w-5 mr-1" />
            Back
          </button>
          <h2 className="text-2xl font-bold text-gray-900">Route Discovery Error</h2>
        </div>
        
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex items-center">
            <AlertCircle className="h-6 w-6 text-red-600 mr-2" />
            <h3 className="text-lg font-medium text-red-800">Error Discovering Routes</h3>
          </div>
          <p className="text-red-700 mt-2">{error}</p>
          <button
            onClick={discoverRoutes}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors duration-200"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-900 mr-4"
          >
            <ArrowLeft className="h-5 w-5 mr-1" />
            Back
          </button>
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">API Routes</h2>
            <p className="text-gray-600 mt-1">
              Container: <span className="font-medium">{container.name}</span>
            </p>
          </div>
        </div>
        
        <button
          onClick={handleStartMonitoring}
          disabled={selectedRoutes.length === 0}
          className={`flex items-center px-6 py-2 rounded-lg font-medium transition-colors duration-200 ${
            selectedRoutes.length > 0
              ? 'bg-green-600 text-white hover:bg-green-700'
              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          }`}
        >
          <Play className="h-4 w-4 mr-2" />
          Start Monitoring ({selectedRoutes.length})
        </button>
      </div>

      {/* Add Custom Route */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add Custom Route</h3>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Enter URL (e.g., http://localhost:3000/api/health)"
            value={customRoute}
            onChange={(e) => setCustomRoute(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleAddCustomRoute()}
            className="flex-1 bg-white dark:bg-gray-700 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <button
            onClick={handleAddCustomRoute}
            className="px-4 py-2 bg-blue-600 text-white dark:text-white rounded-lg hover:bg-blue-700 transition-colors duration-200"
          >
            Add Route
          </button>
        </div>
      </div>

      {/* Routes List */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Discovered Routes ({routes.length})
          </h3>
          <p className="text-gray-600 mt-1">
            Select the routes you want to monitor
          </p>
        </div>
        
        {routes.length === 0 ? (
          <div className="text-center py-12">
            <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Routes Found</h3>
            <p className="text-gray-600">
              No API routes were discovered. Add custom routes above to start monitoring.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {routes.map((route, index) => (
              <div
                key={`${route.url}-${index}`}
                className={`p-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200 ${
                  selectedRoutes.some(r => r.url === route.url) ? 'bg-blue-50' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedRoutes.some(r => r.url === route.url)}
                      onChange={() => handleRouteToggle(route)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-900 dark:text-white font-mono bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                          {route.method || 'GET'}
                        </span>
                        <span className="text-sm text-gray-900 dark:text-white break-all">
                          {route.url}
                        </span>
                      </div>
                      
                      <div className="flex items-center space-x-4 mt-2">
                        <div className={`flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(route)}`}>
                          {getStatusIcon(route)}
                          <span className="ml-1">
                            {route.custom ? 'Custom' : 
                             !route.discovered ? 'Unreachable' :
                             route.status || 'Unknown'}
                          </span>
                        </div>
                        
                        {route.responseTime && (
                          <div className="flex items-center text-xs text-gray-500">
                            <Clock className="h-3 w-3 mr-1" />
                            {route.responseTime}ms
                          </div>
                        )}
                        
                        {route.contentType && (
                          <div className="text-xs text-gray-500">
                            {route.contentType}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default RouteDiscovery; 
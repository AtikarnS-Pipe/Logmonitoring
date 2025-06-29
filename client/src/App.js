import React, { useState, useEffect } from 'react';
import { Monitor, Container, Activity, Settings, Moon, Sun, Star, Trash2, Calendar } from 'lucide-react';
import ContainerList from './components/ContainerList';
import LogMonitoringDashboard from './components/LogMonitoringDashboard';
import socketService from './services/socketService';

function App() {
  const [currentView, setCurrentView] = useState('containers');
  const [selectedContainer, setSelectedContainer] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    // Initialize socket connection
    socketService.connect();
    
    socketService.on('connect', () => {
      setIsConnected(true);
    });

    socketService.on('disconnect', () => {
      setIsConnected(false);
    });

    // Load dark mode preference
    const savedDarkMode = localStorage.getItem('darkMode') === 'true';
    setDarkMode(savedDarkMode);
    if (savedDarkMode) {
      document.documentElement.classList.add('dark');
    }

    // Load favorites
    loadFavorites();

    return () => {
      socketService.disconnect();
    };
  }, []);

  const loadFavorites = () => {
    const saved = localStorage.getItem('favoriteConfigs');
    if (saved) {
      setFavorites(JSON.parse(saved));
    }
  };

  const deleteFavorite = (favoriteId) => {
    const newFavorites = favorites.filter(fav => fav.id !== favoriteId);
    setFavorites(newFavorites);
    localStorage.setItem('favoriteConfigs', JSON.stringify(newFavorites));
  };

  const loadFavorite = (favorite) => {
    // Set the container from favorite config
    setSelectedContainer(favorite.container);
    
    // Navigate directly to the log monitoring dashboard
    setCurrentView('monitoring');
  };

  const addToFavorites = (container) => {
    const favoriteConfig = {
      id: Date.now().toString(),
      name: `${container.name} - Log Monitor`,
      container: container,
      type: 'log-monitoring',
      savedAt: new Date().toISOString()
    };

    const newFavorites = [...favorites, favoriteConfig];
    setFavorites(newFavorites);
    localStorage.setItem('favoriteConfigs', JSON.stringify(newFavorites));
    return favoriteConfig.id;
  };

  const removeFromFavorites = (container) => {
    const newFavorites = favorites.filter(fav => fav.container.id !== container.id);
    setFavorites(newFavorites);
    localStorage.setItem('favoriteConfigs', JSON.stringify(newFavorites));
  };

  const isFavorite = (container) => {
    return favorites.some(fav => fav.container.id === container.id);
  };

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    localStorage.setItem('darkMode', newDarkMode.toString());
    
    if (newDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleContainerSelect = (container) => {
    setSelectedContainer(container);
    // Skip route discovery for log monitoring - go directly to monitoring
    setCurrentView('monitoring');
  };

  const handleBackToContainers = () => {
    setSelectedContainer(null);
    setCurrentView('containers');
  };

  const renderContent = () => {
    switch (currentView) {
      case 'containers':
        return (
          <ContainerList 
            onContainerSelect={handleContainerSelect}
          />
        );
      case 'monitoring':
        return (
          <LogMonitoringDashboard 
            container={selectedContainer}
            onBack={handleBackToContainers}
            onAddToFavorites={addToFavorites}
            onRemoveFromFavorites={removeFromFavorites}
            isFavorite={isFavorite(selectedContainer)}
          />
        );
      default:
        return <ContainerList onContainerSelect={handleContainerSelect} />;
    }
  };

  return (
    <div className="min-h-screen h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 transition-colors duration-300 flex">
      {/* Permanent Sidebar */}
      <div className="w-80 bg-white dark:bg-gray-800 shadow-lg border-r border-gray-200 dark:border-gray-700 flex flex-col">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center">
            <Star className="h-6 w-6 text-yellow-500 dark:text-yellow-400 mr-3" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Favorites</h3>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
            {favorites.length} favorite{favorites.length !== 1 ? 's' : ''}
          </p>
        </div>
        
        <div className="flex-1 p-6 space-y-4 overflow-y-auto">
          {favorites.length === 0 ? (
            <div className="text-center py-12">
              <Star className="h-12 w-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Favorites</h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm">
                Star your favorite containers to see them here
              </p>
            </div>
          ) : (
            favorites.map((favorite) => (
              <div key={favorite.id} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors duration-200">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <Star className="h-4 w-4 text-yellow-500 mr-2" />
                    <h4 className="font-medium text-gray-900 dark:text-white truncate">{favorite.name}</h4>
                  </div>
                  <button
                    onClick={() => deleteFavorite(favorite.id)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-900 p-2 rounded-full"
                    title="Remove from favorites"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-300 space-y-1 mb-3">
                  <p><strong>Container:</strong> {favorite.container.name}</p>
                  <p><strong>Image:</strong> {favorite.container.image}</p>
                  <p><strong>Type:</strong> {favorite.type === 'log-monitoring' ? 'Log Monitoring' : 'Endpoint Monitoring'}</p>
                  <div className="flex items-center text-xs text-gray-500 dark:text-gray-400 mt-2">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(favorite.savedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  onClick={() => loadFavorite(favorite)}
                  className="w-full px-3 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors duration-200"
                >
                  Load Favorite
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white dark:bg-gray-800 shadow-lg border-b border-gray-200 dark:border-gray-700 transition-colors duration-300">
          <div className="mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div className="flex items-center cursor-pointer"
              onClick={() => setCurrentView('containers')}
              >
                <Monitor className="h-8 w-8 text-blue-600 dark:text-blue-400 mr-3" />
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">API Monitor</h1>
              </div>
              
              <div className="flex items-center space-x-4">
                <button
                  onClick={toggleDarkMode}
                  className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
                  title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                </button>

                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-2 ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    {isConnected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
                
                <nav className="flex space-x-1">
                  <button
                    onClick={() => setCurrentView('containers')}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 flex items-center ${
                      currentView === 'containers'
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <Container className="h-4 w-4 mr-2" />
                                      Containers
                </button>
                
                {selectedContainer && (
                  <button
                    onClick={() => setCurrentView('monitoring')}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 flex items-center ${
                      currentView === 'monitoring'
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <Activity className="h-4 w-4 mr-2" />
                    Log Monitor
                  </button>
                )}
                </nav>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 pb-2 overflow-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

export default App; 
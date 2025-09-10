import React, { useState, useEffect } from 'react';
import { Monitor, Container, Activity, Moon, Sun, Server } from 'lucide-react';
import Layout from "./components/Sidebar/Layout.jsx";
import ServerList from './components/ServerList.jsx';
import ContainerList from './components/ContainerList.jsx';
import LogMonitoringDashboard from './components/LogMonitoringDashboard.jsx';

function App() {
  const [currentView, setCurrentView] = useState('servers'); // servers, containers, monitoring
  const [selectedServer, setSelectedServer] = useState(null);
  const [selectedContainer, setSelectedContainer] = useState(null);
  const [darkMode, setDarkMode] = useState(false);
  
  // Favorites state management
  const FAVORITES_KEY = "containerFavorites";
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  useEffect(() => {
    // Load dark mode preference
    const savedDarkMode = localStorage.getItem('darkMode') === 'true';
    setDarkMode(savedDarkMode);
    if (savedDarkMode) {
      document.documentElement.classList.add('dark');
    }
  }, []);

  // Load favorites when server changes
  useEffect(() => {
    if (!selectedServer) {
      setFavoriteIds(new Set());
      return;
    }
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "{}");
    const ids = new Set(stored[selectedServer.url] || []);
    setFavoriteIds(ids);
  }, [selectedServer]);

  // Helper to persist favorites for current server
  const persistFavorites = (idsSet) => {
    if (!selectedServer) return;
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "{}");
    stored[selectedServer.url] = Array.from(idsSet);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(stored));
  };

  const addToFavorites = (container) => {
    const newSet = new Set(favoriteIds);
    newSet.add(container.id);
    setFavoriteIds(newSet);
    persistFavorites(newSet);
  };

  const removeFromFavorites = (container) => {
    const newSet = new Set(favoriteIds);
    newSet.delete(container.id);
    setFavoriteIds(newSet);
    persistFavorites(newSet);
  };

  const toggleFavorite = (container) => {
    if (favoriteIds.has(container.id)) {
      removeFromFavorites(container);
    } else {
      addToFavorites(container);
    }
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

  const handleServerSelect = (server) => {
    setSelectedServer(server);
    setSelectedContainer(null); // Clear container selection when switching servers
    setCurrentView('containers');
  };

  const handleContainerSelect = (container) => {
    setSelectedContainer(container);
    setCurrentView('monitoring');
  };

  const handleBackToServers = () => {
    setSelectedServer(null);
    setSelectedContainer(null);
    setCurrentView('servers');
  };

  const handleBackToContainers = () => {
    setSelectedContainer(null);
    setCurrentView('containers');
  };

  const renderContent = () => {
    switch (currentView) {
      case 'servers':
        return (
          <ServerList 
            onServerSelect={handleServerSelect}
            selectedServer={selectedServer}
          />
        );
      case 'containers':
        return (
          <ContainerList 
            server={selectedServer}
            onContainerSelect={handleContainerSelect}
            onBack={handleBackToServers}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
          />
        );
      case 'monitoring':
        return (
          <LogMonitoringDashboard 
            container={selectedContainer}
            server={selectedServer}
            onBack={handleBackToContainers}
            onAddToFavorites={addToFavorites}
            onRemoveFromFavorites={removeFromFavorites}
            isFavorite={selectedContainer ? favoriteIds.has(selectedContainer.id) : false}
            onToggleFavorite={toggleFavorite}
          />
        );
      default:
        return (
          <ServerList 
            onServerSelect={handleServerSelect}
            selectedServer={selectedServer}
          />
        );
    }
  };

  const getBreadcrumbs = () => {
    const breadcrumbs = [
      { name: 'Servers', active: currentView === 'servers' }
    ];
    
    if (selectedServer) {
      breadcrumbs.push({
        name: selectedServer.name,
        active: currentView === 'containers'
      });
    }
    
    if (selectedContainer) {
      breadcrumbs.push({
        name: selectedContainer.name,
        active: currentView === 'monitoring'
      });
    }
    
    return breadcrumbs;
  };

  return (
    <div className="min-h-screen h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 transition-colors duration-300 flex flex-col">
      {/* <header className="bg-white dark:bg-gray-800 shadow-lg border-b border-gray-200 dark:border-gray-700 transition-colors duration-300">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center cursor-pointer"
                 onClick={() => setCurrentView('servers')}
            >
              <Monitor className="h-8 w-8 text-blue-600 dark:text-blue-400 mr-3" />
              <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Logs Monitor</h1>
                <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-300">
                  {getBreadcrumbs().map((breadcrumb, index) => (
                    <React.Fragment key={index}>
                      {index > 0 && <span>→</span>}
                      <span className={breadcrumb.active ? 'text-blue-600 dark:text-blue-400 font-medium' : ''}>
                        {breadcrumb.name}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <button
                onClick={toggleDarkMode}
                className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              <nav className="flex space-x-1">
                <button
                  onClick={() => setCurrentView('servers')}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors duration-200 flex items-center ${
                    currentView === 'servers'
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <Server className="h-4 w-4 mr-2" />
                  Servers
                </button>
                
                {selectedServer && (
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
                )}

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
                    Monitor
                  </button>
                )}
              </nav>
            </div>
          </div>
        </div>
      </header> */}

      <Layout
      currentView={currentView}
      setCurrentView={setCurrentView}
      darkMode={darkMode}
      toggleDarkMode={toggleDarkMode}
      breadcrumbs={getBreadcrumbs()}
    >
      {renderContent()}
    </Layout>
    </div>
  );
}

export default App; 
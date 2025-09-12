import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import LogMonitoringDashboard from "../components/LogMonitoringDashboard.jsx";

function MonitoringPage() {
  const navigate = useNavigate();
  const { containerId } = useParams();
  const [selectedServer, setSelectedServer] = useState(null);
  const [selectedContainer, setSelectedContainer] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  const FAVORITES_KEY = "containerFavorites";

  useEffect(() => {
    // Load selected server and container from localStorage
    const storedServer = localStorage.getItem("selectedServer");
    const storedContainer = localStorage.getItem("selectedContainer");

    if (storedServer && storedContainer) {
      const server = JSON.parse(storedServer);
      const container = JSON.parse(storedContainer);

      setSelectedServer(server);
      setSelectedContainer(container);

      // Load favorites for this server
      const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "{}");
      const ids = new Set(stored[server.url] || []);
      setFavoriteIds(ids);
    } else {
      // If no server or container is selected, redirect to servers page
      navigate("/dashboard");
    }
  }, [containerId, navigate]);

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

  const handleBack = () => {
    if (selectedServer) {
      navigate(`/dashboard/containers/${selectedServer.id}`);
    } else {
      navigate("/dashboard");
    }
  };

  if (!selectedServer || !selectedContainer) {
    return <div>Loading...</div>;
  }

  return (
    <LogMonitoringDashboard
      container={selectedContainer}
      server={selectedServer}
      onBack={handleBack}
      onAddToFavorites={addToFavorites}
      onRemoveFromFavorites={removeFromFavorites}
      isFavorite={
        selectedContainer ? favoriteIds.has(selectedContainer.id) : false
      }
      onToggleFavorite={toggleFavorite}
    />
  );
}

export default MonitoringPage;

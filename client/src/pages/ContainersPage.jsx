import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ContainerList from "../components/ContainerList.jsx";

function ContainersPage() {
  const navigate = useNavigate();
  const { serverId } = useParams();
  const [selectedServer, setSelectedServer] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  const FAVORITES_KEY = "containerFavorites";

  useEffect(() => {
    // Load selected server from localStorage
    const storedServer = localStorage.getItem("selectedServer");
    if (storedServer) {
      const server = JSON.parse(storedServer);
      setSelectedServer(server);

      // Load favorites for this server
      const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "{}");
      const ids = new Set(stored[server.url] || []);
      setFavoriteIds(ids);
    } else {
      // If no server is selected, redirect to servers page
      navigate("/dashboard");
    }
  }, [serverId, navigate]);

  // Helper to persist favorites for current server
  const persistFavorites = (idsSet) => {
    if (!selectedServer) return;
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "{}");
    stored[selectedServer.url] = Array.from(idsSet);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(stored));
  };

  const toggleFavorite = (container) => {
    const newSet = new Set(favoriteIds);
    if (favoriteIds.has(container.id)) {
      newSet.delete(container.id);
    } else {
      newSet.add(container.id);
    }
    setFavoriteIds(newSet);
    persistFavorites(newSet);
  };

  const handleContainerSelect = (container) => {
    // Store selected container in localStorage
    localStorage.setItem("selectedContainer", JSON.stringify(container));
    navigate(`/dashboard/monitoring/${container.id}`);
  };

  const handleBack = () => {
    navigate("/dashboard");
  };

  if (!selectedServer) {
    return <div>Loading...</div>;
  }

  return (
    <ContainerList
      server={selectedServer}
      onContainerSelect={handleContainerSelect}
      onBack={handleBack}
      favoriteIds={favoriteIds}
      onToggleFavorite={toggleFavorite}
    />
  );
}

export default ContainersPage;

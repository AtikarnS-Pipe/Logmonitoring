import React from "react";
import { useNavigate } from "react-router-dom";
import ServerList from "../components/ServerList.jsx";

function ServersPage() {
  const navigate = useNavigate();

  const handleServerSelect = (server) => {
    // Store selected server in localStorage for sharing between routes
    localStorage.setItem("selectedServer", JSON.stringify(server));
    navigate(`/dashboard/containers/${server.id}`);
  };

  return (
    <ServerList onServerSelect={handleServerSelect} selectedServer={null} />
  );
}

export default ServersPage;

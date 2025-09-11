import { useState, useEffect, useCallback } from "react";
import ServerStats from "./ServerStats.jsx";
import ServerSummaryCards from "./ServerSummaryCards.jsx";
import ServerControls from "./ServerControls.jsx";
import {
  Server,
  Trash2,
  CheckCircle,
  XCircle,
  Loader,
  PenSquare,
} from "lucide-react";
import multiServerAPI from "../services/api";

function ServerList({ onServerSelect, selectedServer }) {
  const [servers, setServers] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [editingServer, setEditingServer] = useState(null);
  const [newServerName, setNewServerName] = useState("");
  const [newServerUrl, setNewServerUrl] = useState("");
  const [editServerName, setEditServerName] = useState("");
  const [editServerUrl, setEditServerUrl] = useState("");
  const [testingServers, setTestingServers] = useState(new Set());
  const [serverStatus, setServerStatus] = useState(new Map());
  const [serverStats, setServerStats] = useState(new Map());
  const [displayStats, setDisplayStats] = useState(new Map()); // For smooth transitions
  const [loadingStats, setLoadingStats] = useState(new Set());
  const [sortBy, setSortBy] = useState("name"); // 'name' or 'status'
  const [sortDirection, setSortDirection] = useState("asc"); // 'asc' or 'desc'
  const [refreshingAll, setRefreshingAll] = useState(false);

  // New states for search and filter
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all', 'online', 'offline'

  const fetchServerStats = useCallback(
    async (serverUrl) => {
      setLoadingStats((prev) => new Set(prev).add(serverUrl));

      try {
        const dockerAPI = multiServerAPI.createDockerAPI(serverUrl);

        // Fetch Docker stats (container counts, storage, etc.)
        const dockerResponse = await dockerAPI.getSystemStats();

        // Try to get system stats from the new endpoint
        let systemStats = null;
        try {
          const systemAPI = multiServerAPI.getServerAPI(serverUrl);
          const systemStatsResponse = await systemAPI.get("/api/system/stats");
          systemStats = systemStatsResponse.data.data;
        } catch (error) {
          console.warn(`System stats not available for ${serverUrl}:`, error);
        }

        // Combine the data
        const combinedStats = {
          containers: dockerResponse.data.data.containers,
          docker: dockerResponse.data.data.docker,
          storage: dockerResponse.data.data.storage,
          system: systemStats
            ? {
                cpu: systemStats.cpu,
                memory: systemStats.memory,
                storage: systemStats.storage,
              }
            : null,
        };

        const newStats = new Map(serverStats);
        newStats.set(serverUrl, combinedStats);
        setServerStats(newStats);
      } catch (error) {
        console.error(`Error fetching stats for ${serverUrl}:`, error);
        // Set empty stats on error
        const newStats = new Map(serverStats);
        newStats.set(serverUrl, null);
        setServerStats(newStats);
      }

      setLoadingStats((prev) => {
        const newSet = new Set(prev);
        newSet.delete(serverUrl);
        return newSet;
      });
    },
    [serverStats]
  );

  useEffect(() => {
    loadServers();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update display stats when serverStats changes
  useEffect(() => {
    const newDisplayStats = new Map();
    serverStats.forEach((stats, serverUrl) => {
      if (stats) {
        newDisplayStats.set(serverUrl, {
          runningContainers: stats.containers?.running || 0,
          exitedContainers:
            (stats.containers?.total || 0) - (stats.containers?.running || 0),
          cpuUsage: stats.system?.cpu?.usage || 0,
          cpuCores: stats.system?.cpu?.cores || 0,
          memoryUsed: stats.system?.memory?.used || 0,
          memoryTotal: stats.system?.memory?.total || 0,
          memoryPercentage: stats.system?.memory?.percentage || 0,
          storageUsed: stats.system?.storage?.used || 0,
          storageTotal: stats.system?.storage?.total || 0,
          storagePercentage: stats.system?.storage?.percentage || 0,
        });
      }
    });
    setDisplayStats(newDisplayStats);
  }, [serverStats]);

  // Auto-refresh server stats every 5 seconds
  useEffect(() => {
    const refreshStats = () => {
      servers.forEach((server) => {
        const status = serverStatus.get(server.url);
        // Only refresh stats for servers that are online
        if (status && status.success) {
          fetchServerStats(server.url);
        }
      });
    };

    servers.forEach((server) => {
      const status = serverStatus.get(server.url);
      console.log(`Server: ${server.name}, Status:`, status);
    });

    // Set up interval to refresh stats every 5 seconds
    const interval = setInterval(refreshStats, 5000);

    // Cleanup interval on component unmount
    return () => clearInterval(interval);
  }, [servers, serverStatus, fetchServerStats]); // Re-setup interval when servers, status, or fetchServerStats changes

  const loadServers = () => {
    const savedServers = localStorage.getItem("servers");
    let parsedServers = [];

    if (savedServers) {
      parsedServers = JSON.parse(savedServers);
    }

    // In development, automatically add localhost server if no servers exist
    if (parsedServers.length === 0 && import.meta.env.DEV) {
      parsedServers = [
        {
          id: "localhost-dev",
          name: "Local Development Server",
          url: `http://localhost:${import.meta.env.VITE_SERVER_PORT || 5555}`,
          addedAt: new Date().toISOString(),
          isDefault: true,
        },
      ];
      saveServers(parsedServers);
    }

    setServers(parsedServers);

    // Add servers to API service
    parsedServers.forEach((server) => {
      multiServerAPI.addServer(server.url, server.name);
    });

    // Test all servers and fetch stats
    parsedServers.forEach((server) => {
      testServerConnection(server.url, false);
      fetchServerStats(server.url);
    });
  };

  const saveServers = (updatedServers) => {
    localStorage.setItem("servers", JSON.stringify(updatedServers));
  };

  const testServerConnection = async (serverUrl, showLoading = true) => {
    if (showLoading) {
      setTestingServers((prev) => new Set(prev).add(serverUrl));
    }

    try {
      const result = await multiServerAPI.testServer(serverUrl);
      const newStatus = new Map(serverStatus);
      newStatus.set(serverUrl, result);
      setServerStatus(newStatus);

      // If connection is successful, fetch stats
      if (result.success) {
        fetchServerStats(serverUrl);
      }
    } catch (error) {
      const newStatus = new Map(serverStatus);
      newStatus.set(serverUrl, { success: false, error: error.message });
      setServerStatus(newStatus);
    }

    if (showLoading) {
      setTestingServers((prev) => {
        const newSet = new Set(prev);
        newSet.delete(serverUrl);
        return newSet;
      });
    }
  };

  const addServer = async () => {
    if (!newServerName.trim() || !newServerUrl.trim()) {
      alert("Please enter both server name and URL");
      return;
    }

    // Validate URL format
    try {
      new URL(newServerUrl);
    } catch {
      alert("Please enter a valid URL (e.g., https://api.example.com)");
      return;
    }

    // Test server connection first
    setTestingServers((prev) => new Set(prev).add(newServerUrl));
    const testResult = await multiServerAPI.testServer(newServerUrl);
    setTestingServers((prev) => {
      const newSet = new Set(prev);
      newSet.delete(newServerUrl);
      return newSet;
    });

    if (!testResult.success) {
      alert(`Cannot connect to server: ${testResult.error}`);
      return;
    }

    const newServer = {
      id: Date.now().toString(),
      name: newServerName.trim(),
      url: newServerUrl.trim(),
      addedAt: new Date().toISOString(),
    };

    const updatedServers = [...servers, newServer];
    setServers(updatedServers);
    saveServers(updatedServers);

    // Add to API service
    multiServerAPI.addServer(newServer.url, newServer.name);

    // Update status and fetch stats
    const newStatus = new Map(serverStatus);
    newStatus.set(newServer.url, testResult);
    setServerStatus(newStatus);

    fetchServerStats(newServer.url);

    // Reset form
    setNewServerName("");
    setNewServerUrl("");
    setShowAddForm(false);
  };

  const editServer = async () => {
    if (!editServerName.trim() || !editServerUrl.trim()) {
      alert("Please enter both server name and URL");
      return;
    }

    // Validate URL format
    try {
      new URL(editServerUrl);
    } catch {
      alert("Please enter a valid URL (e.g., https://api.example.com)");
      return;
    }

    // Test server connection first if URL changed
    if (editServerUrl !== editingServer.url) {
      setTestingServers((prev) => new Set(prev).add(editServerUrl));
      const testResult = await multiServerAPI.testServer(editServerUrl);
      setTestingServers((prev) => {
        const newSet = new Set(prev);
        newSet.delete(editServerUrl);
        return newSet;
      });

      if (!testResult.success) {
        alert(`Cannot connect to server: ${testResult.error}`);
        return;
      }
    }

    // Update server in the list
    const updatedServers = servers.map((server) =>
      server.id === editingServer.id
        ? { ...server, name: editServerName.trim(), url: editServerUrl.trim() }
        : server
    );

    setServers(updatedServers);
    saveServers(updatedServers);

    // Update API service if URL changed
    if (editServerUrl !== editingServer.url) {
      multiServerAPI.removeServer(editingServer.url);
      multiServerAPI.addServer(editServerUrl, editServerName.trim());

      // Remove old status and stats
      const newStatus = new Map(serverStatus);
      newStatus.delete(editingServer.url);
      setServerStatus(newStatus);

      const newStats = new Map(serverStats);
      newStats.delete(editingServer.url);
      setServerStats(newStats);

      // Test new connection and fetch stats
      testServerConnection(editServerUrl, false);
      fetchServerStats(editServerUrl);
    } else {
      // Just update the name in API service
      multiServerAPI.removeServer(editingServer.url);
      multiServerAPI.addServer(editServerUrl, editServerName.trim());
    }

    // Reset edit form
    setEditServerName("");
    setEditServerUrl("");
    setEditingServer(null);
    setShowEditForm(false);
  };

  const handleEditServer = (server) => {
    setEditingServer(server);
    setEditServerName(server.name);
    setEditServerUrl(server.url);
    setShowEditForm(true);
  };

  const removeServer = (serverId) => {
    const serverToRemove = servers.find((s) => s.id === serverId);
    if (serverToRemove) {
      const updatedServers = servers.filter((s) => s.id !== serverId);
      setServers(updatedServers);
      saveServers(updatedServers);

      // Remove from API service
      multiServerAPI.removeServer(serverToRemove.url);

      // Remove from status and stats
      const newStatus = new Map(serverStatus);
      newStatus.delete(serverToRemove.url);
      setServerStatus(newStatus);

      const newStats = new Map(serverStats);
      newStats.delete(serverToRemove.url);
      setServerStats(newStats);

      // If this was the selected server, clear selection
      if (selectedServer && selectedServer.id === serverId) {
        onServerSelect(null);
      }
    }
  };

  const handleServerSelect = (server) => {
    const status = serverStatus.get(server.url);
    if (status && status.success) {
      onServerSelect(server);
    } else {
      alert(
        "Cannot select this server. Please ensure it is online and accessible."
      );
    }
  };

  const getStatusIcon = (serverUrl) => {
    const status = serverStatus.get(serverUrl);
    const isTesting = testingServers.has(serverUrl);

    // Use a consistent container with smooth transitions
    const baseClasses =
      "h-4 w-4 transition-all duration-500 ease-in-out transform";

    if (isTesting) {
      return (
        <Loader
          className={`${baseClasses} text-blue-500 animate-spin scale-100 opacity-100`}
        />
      );
    }

    if (!status) {
      return (
        <div
          className={`${baseClasses} rounded-full bg-gray-400 opacity-70 scale-90`}
        />
      );
    }

    return status.success ? (
      <CheckCircle
        className={`${baseClasses} text-green-500 scale-100 opacity-100`}
        key={`${serverUrl}-online`}
      />
    ) : (
      <XCircle
        className={`${baseClasses} text-red-500 scale-100 opacity-100`}
        key={`${serverUrl}-offline`}
      />
    );
  };

  const refreshAllServers = async () => {
    if (servers.length === 0) return;

    setRefreshingAll(true);

    try {
      // Test all server connections and fetch stats in parallel
      const refreshPromises = servers.map(async (server) => {
        try {
          await testServerConnection(server.url, false);
          await fetchServerStats(server.url);
        } catch (error) {
          console.error(`Error refreshing server ${server.name}:`, error);
        }
      });

      await Promise.all(refreshPromises);
    } catch (error) {
      console.error("Error during refresh:", error);
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleStatusSort = () => {
    if (sortBy === "status") {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortBy("status");
      setSortDirection("asc"); // Start with online first
    }
  };

  // Filter and search servers
  const getFilteredServers = () => {
    let filteredServers = servers;

    // Apply search filter
    if (searchTerm.trim()) {
      filteredServers = filteredServers.filter(
        (server) =>
          server.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          server.url.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply status filter
    if (statusFilter !== "all") {
      filteredServers = filteredServers.filter((server) => {
        const status = serverStatus.get(server.url);
        const isOnline = status && status.success;
        return statusFilter === "online" ? isOnline : !isOnline;
      });
    }

    return filteredServers;
  };

  const getSortedServers = () => {
    const filteredServers = getFilteredServers();
    const sortedServers = [...filteredServers].sort((a, b) => {
      if (sortBy === "name") {
        const nameA = a.name.toLowerCase();
        const nameB = b.name.toLowerCase();
        if (sortDirection === "asc") {
          return nameA.localeCompare(nameB);
        } else {
          return nameB.localeCompare(nameA);
        }
      } else if (sortBy === "status") {
        const statusA = serverStatus.get(a.url);
        const statusB = serverStatus.get(b.url);
        const onlineA = statusA && statusA.success ? 1 : 0;
        const onlineB = statusB && statusB.success ? 1 : 0;

        if (sortDirection === "asc") {
          // Online first
          return onlineB - onlineA;
        } else {
          // Offline first
          return onlineA - onlineB;
        }
      }
      return 0;
    });
    return sortedServers;
  };

  // Calculate filtered servers and summary data
  const filteredServers = getFilteredServers();
  const sortedServers = getSortedServers();

  const totalServers = filteredServers.length;
  const onlineServers = filteredServers.filter((server) => {
    const status = serverStatus.get(server.url);
    return status && status.success;
  }).length;
  const offlineServers = totalServers - onlineServers;

  return (
    <>
      {/* Refreshing Banner */}
      {loadingStats.size > 0 && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center space-x-3 animate-in slide-in-from-top-2 duration-500">
          <Loader className="h-5 w-5 animate-spin" />
          <span className="font-medium">Refreshing server stats...</span>
        </div>
      )}

      <div className=" space-y-4">
        {/* Page Header */}
        {/* <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <Server className="h-6 w-6 text-blue-600 dark:text-blue-400 mr-3" />
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mr-3">
              Servers
            </h2>
            <a
              className="text-sm text-gray-600 dark:text-gray-300 underline"
              href="https://docs.google.com/spreadsheets/d/1Dn6hYVZOGGXr2pO5hBwZGoSXlCiFeGhS7ktNhTTAWm8/edit?gid=368575825#gid=368575825"
              target="_blank"
            >
              Server list
            </a>
          </div>
          <button
            onClick={refreshAllServers}
            disabled={refreshingAll || servers.length === 0}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center"
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${refreshingAll ? "animate-spin" : ""}`}
            />
            {refreshingAll ? "Refreshing..." : "Refresh All"}
          </button>
        </div> */}

        {/* Server Summary Cards */}
        <ServerSummaryCards
          totalServers={totalServers}
          onlineServers={onlineServers}
          offlineServers={offlineServers}
        />

        {/* Server Controls */}
        <ServerControls
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onAddServerClick={() => setShowAddForm(!showAddForm)}
        />

        

        {servers.length === 0 ? (
          <div className="text-center py-12">
            <Server className="h-12 w-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No Servers
            </h3>
            <p className="text-gray-600 dark:text-gray-300 text-sm">
              Add your first server to start monitoring container logs
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Server Cards Grid - Responsive */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {sortedServers.map((server) => {
                const status = serverStatus.get(server.url);
                const isSelected =
                  selectedServer && selectedServer.id === server.id;

                return (
                  <div
                    key={server.id}
                    className={`bg-white dark:bg-gray-800 rounded-lg p-4 border ${
                      isSelected
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                        : "border-gray-200 dark:border-gray-700"
                    } hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-300 ease-in-out cursor-pointer`}
                    onClick={() => handleServerSelect(server)}
                  >
                    {/* Header with server info and actions */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-md bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                          <Server className="w-6 h-6 text-gray-600 dark:text-gray-300" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <h4 className="font-semibold text-gray-900 dark:text-white transition-colors duration-200 truncate">
                            {server.name}
                          </h4>
                          <p className="text-sm text-gray-600 dark:text-gray-300 transition-colors duration-200 truncate">
                            {server.url}
                          </p>
                        </div>
                      </div>

                      {/* Status and Actions */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 border ${
                            status && status.success
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-300 dark:border-green-500"
                              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-300 dark:border-red-500"
                          }`}
                        >
                          <span
                            className={`inline-block w-2 h-2 rounded-full ${
                              status && status.success
                                ? "bg-green-500"
                                : "bg-red-500"
                            }`}
                          ></span>
                          {status && status.success ? "Online" : "Offline"}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditServer(server);
                          }}
                          className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300 p-1 rounded hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                        >
                          <PenSquare className="h-4 w-4" />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            testServerConnection(server.url, true);
                          }}
                          disabled={testingServers.has(server.url)}
                          className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm px-2 py-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                        >
                          Test
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeServer(server.id);
                          }}
                          className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Stats Section */}
                    <div className="transition-all duration-300 ease-in-out">
                      <ServerStats
                        loading={loadingStats.has(server.url)}
                        statusSuccess={status ? status.success : false}
                        hasStats={!!serverStats.get(server.url)}
                        displayData={displayStats.get(server.url) || {}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {/* Add Server Modal */}
        {showAddForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4 shadow-xl">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Add New Server
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
                Register a new server to monitor its status and performance.
              </p>

              <div className="space-y-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    value={newServerName}
                    onChange={(e) => setNewServerName(e.target.value)}
                    placeholder="Web server 01"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    URL
                  </label>
                  <input
                    type="url"
                    value={newServerUrl}
                    onChange={(e) => setNewServerUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={addServer}
                  disabled={testingServers.has(newServerUrl)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center transition-colors"
                >
                  {testingServers.has(newServerUrl) && (
                    <Loader className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Add server
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Server Modal */}
        {showEditForm && editingServer && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4 shadow-xl">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Edit Server
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
                Update the server details to monitor its status and performance.
              </p>

              <div className="space-y-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    value={editServerName}
                    onChange={(e) => setEditServerName(e.target.value)}
                    placeholder="Web server 01"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    URL
                  </label>
                  <input
                    type="url"
                    value={editServerUrl}
                    onChange={(e) => setEditServerUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => {
                    setShowEditForm(false);
                    setEditingServer(null);
                    setEditServerName("");
                    setEditServerUrl("");
                  }}
                  className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={editServer}
                  disabled={testingServers.has(editServerUrl)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center transition-colors"
                >
                  {testingServers.has(editServerUrl) && (
                    <Loader className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}
    </>
  );
}

export default ServerList;

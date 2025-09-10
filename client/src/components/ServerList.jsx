import { useState, useEffect, useCallback } from "react";
import ServerStats from "./ServerStats.jsx";
import {
  Server,
  Plus,
  Trash2,
  CheckCircle,
  XCircle,
  Loader,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Search,
  Copy,
  Settings,
  Wifi,
  WifiOff,
} from "lucide-react";
import multiServerAPI from "../services/api";

function ServerList({ onServerSelect, selectedServer }) {
  const [servers, setServers] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newServerName, setNewServerName] = useState("");
  const [newServerUrl, setNewServerUrl] = useState("");
  const [testingServers, setTestingServers] = useState(new Set());
  const [serverStatus, setServerStatus] = useState(new Map());
  const [serverStats, setServerStats] = useState(new Map());
  const [displayStats, setDisplayStats] = useState(new Map()); // For smooth transitions
  const [loadingStats, setLoadingStats] = useState(new Set());
  const [sortBy, setSortBy] = useState("name"); // 'name' or 'status'
  const [sortDirection, setSortDirection] = useState("asc"); // 'asc' or 'desc'
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [activeFilter, setActiveFilter] = useState("All"); // All, Online, Offline
  const [searchTerm, setSearchTerm] = useState("");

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

  const getSortedServers = () => {
    const sortedServers = [...servers].sort((a, b) => {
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

  // Calculate server statistics
  const totalServers = servers.length;
  const onlineServers = servers.filter((server) => {
    const status = serverStatus.get(server.url);
    return status && status.success;
  }).length;
  const offlineServers = totalServers - onlineServers;

  // Filter servers based on active filter and search term
  const getFilteredServers = () => {
    let filtered = getSortedServers();

    // Apply status filter
    if (activeFilter === "Online") {
      filtered = filtered.filter((server) => {
        const status = serverStatus.get(server.url);
        return status && status.success;
      });
    } else if (activeFilter === "Offline") {
      filtered = filtered.filter((server) => {
        const status = serverStatus.get(server.url);
        return !status || !status.success;
      });
    }

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (server) =>
          server.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          server.url.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return filtered;
  };

  return (
    <>
      {/* Refreshing Banner */}
      {loadingStats.size > 0 && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center space-x-3 animate-in slide-in-from-top-2 duration-500">
          <Loader className="h-5 w-5 animate-spin" />
          <span className="font-medium">Refreshing server stats...</span>
        </div>
      )}

      <div className="p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mr-2 sm:mr-4">
              Servers
            </h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Registered in System
            </span>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {/* Total Servers */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 md:p-6 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Total servers
              </span>
              <Server className="h-5 w-5 text-gray-400" />
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {totalServers}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Registered in System
            </div>
          </div>

          {/* Online Servers */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 md:p-6 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Online
              </span>
              <Wifi className="h-5 w-5 text-green-500" />
            </div>
            <div className="text-2xl font-bold text-green-600">
              {onlineServers}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Currently active
            </div>
          </div>

          {/* Offline Servers */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 md:p-6 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Offline
              </span>
              <WifiOff className="h-5 w-5 text-red-500" />
            </div>
            <div className="text-2xl font-bold text-red-600">
              {offlineServers}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Need attention
            </div>
          </div>
        </div>

        {/* Search and Filter Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          {/* Search */}
          <div className="relative flex-1 max-w-full sm:max-w-xl">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search servers by name or IP..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
            />
          </div>

          {/* Filter Buttons */}
          <div className="flex flex-wrap sm:flex-nowrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <div className="flex flex-1 sm:flex-none space-x-2">
              {["All", "Online", "Offline"].map((filter) => (
                <button
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeFilter === filter
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 flex items-center justify-center"
            >
              <Plus className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Add servers</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </div>

        {/* Server Grid */}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            {getFilteredServers().map((server) => {
              const status = serverStatus.get(server.url);
              const isSelected =
                selectedServer && selectedServer.id === server.id;
              const stats = displayStats.get(server.url) || {};
              const isLoading = loadingStats.has(server.url);

              return (
                <div
                  key={server.id}
                  className={`bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 border transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600"
                  }`}
                  onClick={() => handleServerSelect(server)}
                >
                  {/* Server Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-4 gap-2">
                    <div className="flex items-center space-x-3">
                      <Server className="h-5 w-5 text-gray-400" />
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white break-words">
                          {server.name}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 break-all">
                          {server.url}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {status && status.success ? (
                        <span className="flex items-center text-xs font-medium bg-green-100 py-1 px-2 rounded-lg border border-green-300">
                          <span className="w-2 h-2 mt-1 mr-2 rounded-full bg-green-500"></span>
                          <span className="text-green-600 dark:text-green-400">
                            Online
                          </span>
                        </span>
                      ) : (
                        <span className="flex items-center text-xs font-medium">
                          <span className="w-2.5 h-2.5 mr-2 rounded-full bg-red-500"></span>
                          <span className="text-red-600 dark:text-red-400">
                            Offline
                          </span>
                        </span>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(server.url);
                        }}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button className="p-1 text-gray-400 hover:text-red-500">
                        <Settings className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Container Stats */}
                  <div className="mb-6 overflow-x-auto">
                    <div className="text-xs text-gray-500 dark:text-gray-400 mb-3 font-semibold">
                      CONTAINER
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {/* Running */}
                      <div className="w-24 bg-green-100 dark:bg-green-900/20 rounded-lg p-3 text-center">
                        <div className="text-xs font-medium text-green-800 dark:text-green-400 mb-1">
                          Running
                        </div>
                        <div className="text-xl font-bold text-green-600 dark:text-green-400">
                          {isLoading ? "-" : stats.runningContainers || 0}
                        </div>
                      </div>
                      {/* Exited */}
                      <div className="w-24 bg-red-100 dark:bg-red-900/20 rounded-lg p-3 text-center">
                        <div className="text-xs font-medium text-red-800 dark:text-red-400 mb-1">
                          Exited
                        </div>
                        <div className="text-xl font-bold text-red-600 dark:text-red-400">
                          {isLoading ? "-" : stats.exitedContainers || 0}
                        </div>
                      </div>
                      {/* System Stats */}
                      {status && status.success && (
                        <>
                          {/* CPU */}
                          <div className="flex-1 min-w-[120px] bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2">
                            <div className="flex items-center space-x-1 mb-2">
                              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                                CPU
                              </span>
                            </div>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-xs text-gray-500 dark:text-gray-400">
                                4 core{" "}
                              </span>
                              <span className="text-xs font-bold text-gray-700 dark:text-gray-200">
                                {isLoading
                                  ? "-"
                                  : `${Math.round(stats.cpuUsage || 0)}%`}
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-1">
                              <div
                                className="bg-blue-500 h-1 rounded-full transition-all duration-500"
                                style={{ width: `${stats.cpuUsage || 0}%` }}
                              ></div>
                            </div>
                          </div>
                          {/* RAM */}
                          <div className="flex-1 min-w-[120px] bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2">
                            <div className="flex items-center space-x-1 mb-2">
                              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                                RAM
                              </span>
                            </div>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-xs text-gray-500 dark:text-gray-400">
                                2.69/7.71GB{" "}
                              </span>
                              <span className="text-xs font-bold text-gray-700 dark:text-gray-200">
                                {isLoading
                                  ? "-"
                                  : `${Math.round(
                                      stats.memoryPercentage || 0
                                    )}%`}
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-1">
                              <div
                                className="bg-blue-500 h-1 rounded-full transition-all duration-500"
                                style={{
                                  width: `${stats.memoryPercentage || 0}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                          {/* Storage */}
                          <div className="flex-1 min-w-[120px] bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2">
                            <div className="flex items-center space-x-1 mb-2">
                              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                                Storage
                              </span>
                            </div>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-xs text-gray-500 dark:text-gray-400">
                                125.3/512GB
                              </span>
                              <span className="text-xs font-bold text-gray-700 dark:text-gray-200">
                                {isLoading
                                  ? "-"
                                  : `${Math.round(
                                      stats.storagePercentage || 0
                                    )}%`}
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-1">
                              <div
                                className="bg-blue-500 h-1 rounded-full transition-all duration-500"
                                style={{
                                  width: `${stats.storagePercentage || 0}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// href="https://docs.google.com/spreadsheets/d/1Dn6hYVZOGGXr2pO5hBwZGoSXlCiFeGhS7ktNhTTAWm8/edit?gid=368575825#gid=368575825"

export default ServerList;

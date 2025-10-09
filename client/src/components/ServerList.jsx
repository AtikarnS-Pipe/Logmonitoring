import { useState, useEffect, useCallback } from "react";
import ServerStats from "./ServerStats.jsx";
import ServerSummaryCards from "./ServerSummaryCards.jsx";
import ServerControls from "./ServerControls.jsx";
import { Server, Trash2, Loader, PenSquare } from "lucide-react";
import multiServerAPI from "../services/api";
import { use } from "react";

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

  // Delete confirmation modal states
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [serverToDelete, setServerToDelete] = useState(null);

  const fetchServerStats = useCallback(async (serverUrl) => {
    // mark server as loading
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

      // ✅ ใช้ functional update ปลอดภัย ไม่ต้องมี dependency
      setServerStats((prev) => {
        const next = new Map(prev);
        next.set(serverUrl, combinedStats);
        return next;
      });
    } catch (error) {
      console.error(`Error fetching stats for ${serverUrl}:`, error);

      // ✅ กัน UI วูบวาบ: เก็บค่าก่อนหน้าไว้ แต่ใส่ flag _stale
      setServerStats((prev) => {
        const next = new Map(prev);
        const old = next.get(serverUrl);
        if (old) {
          next.set(serverUrl, { ...old, _stale: true });
        }
        return next;
      });
    } finally {
      // remove server from loading set
      setLoadingStats((prev) => {
        const next = new Set(prev);
        next.delete(serverUrl);
        return next;
      });
    }
  }, []);

  useEffect(() => {
    loadServers();
  }, []);

  // Update display stats when serverStats changes - preserve old data during loading
  useEffect(() => {
    serverStats.forEach((stats, serverUrl) => {
      if (stats && stats !== null) {
        const newDisplayData = {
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
        };

        // Only update if we have new valid data - preserve old data during loading
        setDisplayStats((prev) => {
          const updated = new Map(prev);
          updated.set(serverUrl, newDisplayData);
          return updated;
        });
      }
    });
  }, [serverStats]);

  // Auto-refresh server stats every 5 seconds
  useEffect(() => {
    const refreshStats = () => {
      servers.forEach((server) => {
        testServerConnection(server.url, false);
        const status = serverStatus.get(server.url);
        // Only refresh stats for servers that are online
        if (status && status.success) {
          fetchServerStats(server.url);
        }
        console.log(`Server: ${server.name}, Status:`, status);
      });
    };

    // Set up interval to refresh stats every 5 seconds
    const interval = setInterval(refreshStats, 5000);

    // Cleanup interval on component unmount
    return () => clearInterval(interval);
  }, [servers, serverStatus, fetchServerStats]);

  // Auto-test server connections every 5 seconds
  // useEffect(() => {

  //   // Set up interval to test connections every 5 seconds
  //   const testInterval = setInterval(() => {
  //     console.log("🔄 Auto-testing server connections every 5 seconds...");
  //     servers.forEach((server) => {
  // testServerConnection(server.url, true);
  //     });
  //   }, 5000); // 5 seconds

  //   // Cleanup interval on component unmount
  //   return () => clearInterval(testInterval);
  // }, [servers]);

  // ทดสอบการเชื่อมต่อทุกครั้งเมื่อ component mount
  // ทดสอบทุกเซิร์ฟเวอร์ทันทีที่ servers มีค่า (และมีอย่างน้อย 1 ตัว)
  useEffect(() => {
    if (!servers || servers.length === 0) return;

    (async () => {
      // รันพร้อมกันทุกตัว จะเห็นผลครบ
      await Promise.all(servers.map((s) => testServerConnection(s.url, true)));
    })();
  }, [servers]); // 🔥 สำคัญ: ผูกกับ servers

  // Load servers from backend API instead of localStorage
  const loadServers = async () => {
    try {
      // Fetch servers from backend API
      const response = await fetch("/backapi/servers/");
      const result = await response.json();

      if (result.success && result.data) {
        const serversFromAPI = result.data.map((server) => ({
          id: server._id || server.id,
          name: server.server_name,
          url: server.monitor_url,
          addedAt: server.addedAt || new Date().toISOString(),
        }));

        console.log("Loaded servers from API:", serversFromAPI);
        setServers(serversFromAPI);

        // Add servers to API service
        serversFromAPI.forEach((server) => {
          multiServerAPI.addServer(server.url, server.name);
        });

        // Test all servers and fetch stats
        serversFromAPI.forEach((server) => {
          testServerConnection(server.url, false);
          fetchServerStats(server.url);
        });
      } else {
        console.warn("No servers found or API error:", result);
        setServers([]);
      }
    } catch (error) {
      console.error("Error loading servers from API:", error);

      // Fallback to localStorage if API fails
      console.log("Falling back to localStorage...");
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
    }
  };

  // Save servers to backend API instead of localStorage

  const testServerConnection = async (serverUrl, showLoading = true) => {
    if (showLoading) {
      setTestingServers((prev) => {
        const copy = new Set(prev);
        copy.add(serverUrl);
        return copy;
      });
    }

    try {
      const result = await multiServerAPI.testServer(serverUrl);

      setServerStatus((prev) => {
        const newStatus = new Map(prev);
        newStatus.set(serverUrl, result);
        return newStatus;
      });

      if (result.success) {
        fetchServerStats(serverUrl);
      }
    } catch (error) {
      setServerStatus((prev) => {
        const newStatus = new Map(prev);
        newStatus.set(serverUrl, { success: false, error: error.message });
        return newStatus;
      });
    }

    if (showLoading) {
      setTestingServers((prev) => {
        const copy = new Set(prev);
        copy.delete(serverUrl);
        return copy;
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

    try {
      // Save to backend API
      const response = await fetch("/backapi/servers/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          server_name: newServerName.trim(),
          monitor_url: newServerUrl.trim(),
        }),
      });

      const result = await response.json();

      if (result.success) {
        console.log("Server saved to backend:", result);

        // Reload servers from backend
        await loadServers();

        // Reset form
        setNewServerName("");
        setNewServerUrl("");
        setShowAddForm(false);
      } else {
        alert(`Error saving server: ${result.message}`);
      }
    } catch (error) {
      console.error("Error saving server to backend:", error);
      alert("Error saving server. Please try again.");
    }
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

    try {
      // Update server in backend API
      const response = await fetch("/backapi/servers/", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          update_data: {
            id: editingServer.id,
            server_name: editServerName.trim(),
            monitor_url: editServerUrl.trim(),
          },
        }),
      });

      const result = await response.json();

      if (result.success) {
        console.log("Server updated in backend:", result);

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

        // Reload servers from backend
        await loadServers();

        // Reset edit form
        setEditServerName("");
        setEditServerUrl("");
        setEditingServer(null);
        setShowEditForm(false);
      } else {
        alert(`Error updating server: ${result.message}`);
      }
    } catch (error) {
      console.error("Error updating server in backend:", error);
      alert("Error updating server. Please try again.");
    }
  };

  const handleEditServer = (server) => {
    setEditingServer(server);
    setEditServerName(server.name);
    setEditServerUrl(server.url);
    setShowEditForm(true);
  };

  const removeServer = async (serverId) => {
    const serverToRemove = servers.find((s) => s.id === serverId);
    if (serverToRemove) {
      try {
        // Delete from backend API
        const response = await fetch(`/backapi/servers/${serverId}`, {
          method: "DELETE",
        });

        const result = await response.json();

        if (result.success) {
          console.log("Server deleted from backend:", result);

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

          // Reload servers from backend
          await loadServers();
        } else {
          alert(`Error deleting server: ${result.message}`);
        }
      } catch (error) {
        console.error("Error deleting server from backend:", error);
        alert("Error deleting server. Please try again.");
      }
    }
  };

  const handleDeleteClick = (server) => {
    setServerToDelete(server);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (serverToDelete) {
      removeServer(serverToDelete.id);
      setShowDeleteConfirm(false);
      setServerToDelete(null);
    }
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setServerToDelete(null);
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
      <div className="w-full max-w-full overflow-hidden">
        <div className="space-y-4 sm:space-y-6">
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
            <div className="text-center py-8 sm:py-12">
              <Server className="h-8 w-8 sm:h-12 sm:w-12 text-gray-400 dark:text-gray-500 mx-auto mb-2 sm:mb-4" />
              <h3 className="text-base sm:text-lg font-medium text-gray-900 dark:text-white mb-1 sm:mb-2">
                No Servers
              </h3>
              <p className="text-gray-600 dark:text-gray-300 text-xs sm:text-sm px-4">
                Add your first server to start monitoring container logs
              </p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {/* Server Cards Grid - Enhanced Responsive */}
              <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 sm:gap-4">
                {sortedServers.map((server) => {
                  const status = serverStatus.get(server.url);
                  const isSelected =
                    selectedServer && selectedServer.id === server.id;

                  return (
                    <div
                      key={server.id}
                      className={`bg-white dark:bg-gray-800 rounded-lg p-3 sm:p-4 border ${
                        isSelected
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                          : "border-gray-200 dark:border-gray-700"
                      } hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-300 ease-in-out cursor-pointer`}
                      onClick={() => handleServerSelect(server)}
                    >
                      {/* Header with server info and actions */}
                      <div className="flex items-start justify-between mb-3 sm:mb-4">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                          <div className="p-1.5 sm:p-2 rounded-md bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
                            <Server className="w-4 h-4 sm:w-6 sm:h-6 text-gray-600 dark:text-gray-300" />
                          </div>
                          <div className="flex flex-col min-w-0 flex-1">
                            <h4 className="font-semibold text-sm sm:text-base text-gray-900 dark:text-white transition-colors duration-200 truncate">
                              {server.name}
                            </h4>
                            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 transition-colors duration-200 truncate">
                              {server.url}
                            </p>
                          </div>
                        </div>

                        {/* Status and Actions */}
                        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                          <span
                            className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium flex items-center gap-1 border ${
                              status && status.success
                                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-300 dark:border-green-500"
                                : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-300 dark:border-red-500"
                            }`}
                          >
                            <span
                              className={`inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${
                                status && status.success
                                  ? "bg-green-500"
                                  : "bg-red-500"
                              }`}
                            ></span>
                            <span className="hidden sm:inline">
                              {status && status.success ? "Online" : "Offline"}
                            </span>
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditServer(server);
                            }}
                            className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300 p-1 rounded hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                          >
                            <PenSquare className="h-3 w-3 sm:h-4 sm:w-4" />
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClick(server);
                            }}
                            className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                          >
                            <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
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
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 w-full max-w-md mx-auto shadow-xl">
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white mb-1 sm:mb-2">
                Add New Server
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-4 sm:mb-5">
                Register a new server to monitor its status and performance.
              </p>

              <div className="space-y-3 sm:space-y-4">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    value={newServerName}
                    onChange={(e) => setNewServerName(e.target.value)}
                    placeholder="Web server 01"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-2">
                    URL
                  </label>
                  <input
                    type="url"
                    value={newServerUrl}
                    onChange={(e) => setNewServerUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 mt-4 sm:mt-6">
                <button
                  onClick={() => setShowAddForm(false)}
                  className="w-full sm:w-auto px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={addServer}
                  disabled={testingServers.has(newServerUrl)}
                  className="w-full sm:w-auto px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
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
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 w-full max-w-md mx-auto shadow-xl">
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white mb-1 sm:mb-2">
                Edit Server
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-4 sm:mb-5">
                Update the server details to monitor its status and performance.
              </p>

              <div className="space-y-3 sm:space-y-4">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    value={editServerName}
                    onChange={(e) => setEditServerName(e.target.value)}
                    placeholder="Web server 01"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-2">
                    URL
                  </label>
                  <input
                    type="url"
                    value={editServerUrl}
                    onChange={(e) => setEditServerUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white bg-gray-50 dark:bg-gray-700"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 mt-4 sm:mt-6">
                <button
                  onClick={() => {
                    setShowEditForm(false);
                    setEditingServer(null);
                    setEditServerName("");
                    setEditServerUrl("");
                  }}
                  className="w-full sm:w-auto px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={editServer}
                  disabled={testingServers.has(editServerUrl)}
                  className="w-full sm:w-auto px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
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

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && serverToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 w-full max-w-sm mx-auto shadow-xl">
              <div className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-3 sm:mb-4 bg-red-100 dark:bg-red-900/30 rounded-full">
                <Trash2 className="w-5 h-5 sm:w-6 sm:h-6 text-red-600 dark:text-red-400" />
              </div>

              <h3 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white mb-1 sm:mb-2 text-center">
                Delete Server?
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-4 sm:mb-6 text-center px-2">
                {`Are you sure you want to delete `}
                <strong>{serverToDelete.name}</strong>
                {` this server from the system?`}
              </p>

              <div className="flex flex-col sm:flex-row justify-center space-y-2 sm:space-y-0 sm:space-x-3">
                <button
                  onClick={cancelDelete}
                  className="w-full sm:w-auto px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 rounded-lg bg-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  Keep Server
                </button>
                <button
                  onClick={confirmDelete}
                  className="w-full sm:w-auto px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// href="https://docs.google.com/spreadsheets/d/1Dn6hYVZOGGXr2pO5hBwZGoSXlCiFeGhS7ktNhTTAWm8/edit?gid=368575825#gid=368575825"

export default ServerList;

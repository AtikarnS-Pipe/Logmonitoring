import { useState, useEffect, useCallback } from "react";
import {
  Container,
  Play,
  Square,
  RefreshCw,
  Search,
  AlertCircle,
  Pause,
  RotateCcw,
  FileX,
  Clock,
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  Loader,
  Star,
} from "lucide-react";
import ServerStats from "./ServerStats.jsx";
import multiServerAPI from "../services/api";

const ContainerList = ({
  onContainerSelect,
  server,
  onBack,
  favoriteIds = new Set(),
  onToggleFavorite,
}) => {
  const [containers, setContainers] = useState([]);
  const [loading, setLoading] = useState(true); // Initial loading
  const [refreshingContainers, setRefreshingContainers] = useState(false); // Refresh loading
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("all"); // all, running, stopped
  const [sortBy, setSortBy] = useState("name"); // 'name' or 'state'
  const [sortDirection, setSortDirection] = useState("asc"); // 'asc' or 'desc'
  const [serverStats, setServerStats] = useState(null);
  const [displayStats, setDisplayStats] = useState(null); // For smooth transitions
  const [loadingStats, setLoadingStats] = useState(false);

  const toggleFavorite = (e, container) => {
    e.stopPropagation(); // Prevent row click navigation
    if (onToggleFavorite) {
      onToggleFavorite(container);
    }
  };

  useEffect(() => {
    if (server) {
      fetchContainers();
      fetchServerStats();
    }
  }, [server]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchServerStats = useCallback(async () => {
    if (!server) return;

    setLoadingStats(true);

    try {
      const dockerAPI = multiServerAPI.createDockerAPI(server.url);

      // Fetch Docker stats
      const dockerResponse = await dockerAPI.getSystemStats();

      // Try to get system stats from the new endpoint
      let systemStats = null;
      try {
        const systemAPI = multiServerAPI.getServerAPI(server.url);
        const systemStatsResponse = await systemAPI.get("/api/system/stats");
        systemStats = systemStatsResponse.data.data;
      } catch (error) {
        console.warn(`System stats not available for ${server.url}:`, error);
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

      setServerStats(combinedStats);

      // Add delay to show loading indicator longer
      setTimeout(() => {
        setLoadingStats(false);
      }, 1500); // Show for 1.5 seconds minimum
    } catch (error) {
      console.error(`Error fetching server stats:`, error);
      setServerStats(null);

      // Add delay even for errors
      setTimeout(() => {
        setLoadingStats(false);
      }, 1000); // Show for 1 second on error
    }
  }, [server]);

  // Update display stats when serverStats changes
  useEffect(() => {
    if (serverStats) {
      setDisplayStats({
        runningContainers: serverStats.containers?.running || 0,
        exitedContainers:
          (serverStats.containers?.total || 0) -
          (serverStats.containers?.running || 0),
        cpuUsage: serverStats.system?.cpu?.usage || 0,
        cpuCores: serverStats.system?.cpu?.cores || 0,
        memoryUsed: serverStats.system?.memory?.used || 0,
        memoryTotal: serverStats.system?.memory?.total || 0,
        memoryPercentage: serverStats.system?.memory?.percentage || 0,
        storageUsed: serverStats.system?.storage?.used || 0,
        storageTotal: serverStats.system?.storage?.total || 0,
        storagePercentage: serverStats.system?.storage?.percentage || 0,
      });
    }
  }, [serverStats]);

  // Auto-refresh server stats every 5 seconds
  useEffect(() => {
    if (!server) return;

    const interval = setInterval(() => {
      fetchServerStats();
    }, 5000);

    return () => clearInterval(interval);
  }, [server, fetchServerStats]);

  const fetchContainers = async (isRefresh = false) => {
    if (!server) {
      setError("No server selected");
      setLoading(false);
      return;
    }

    try {
      if (isRefresh) {
        setRefreshingContainers(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const dockerAPI = multiServerAPI.createDockerAPI(server.url);
      const response = await dockerAPI.getContainers();
      setContainers(response.data.data || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to fetch containers");
      console.error("Error fetching containers:", err);
    } finally {
      if (isRefresh) {
        setRefreshingContainers(false);
      } else {
        setLoading(false);
      }
    }
  };

  const handleStateSort = () => {
    if (sortBy === "state") {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortBy("state");
      setSortDirection("asc"); // Start with running first
    }
  };

  const getSortedContainers = (containers) => {
    return [...containers].sort((a, b) => {
      if (sortBy === "name") {
        const nameA = a.name.toLowerCase();
        const nameB = b.name.toLowerCase();
        if (sortDirection === "asc") {
          return nameA.localeCompare(nameB);
        } else {
          return nameB.localeCompare(nameA);
        }
      } else if (sortBy === "state") {
        const stateA = a.state.toLowerCase();
        const stateB = b.state.toLowerCase();
        const runningA = stateA === "running" ? 1 : 0;
        const runningB = stateB === "running" ? 1 : 0;

        if (sortDirection === "asc") {
          // Running first
          if (runningA !== runningB) {
            return runningB - runningA;
          }
          // If both are running or both are not running, sort by state name
          return stateA.localeCompare(stateB);
        } else {
          // Exited/stopped first
          if (runningA !== runningB) {
            return runningA - runningB;
          }
          // If both are running or both are not running, sort by state name
          return stateB.localeCompare(stateA);
        }
      }
      return 0;
    });
  };

  const filteredContainers = containers.filter((container) => {
    const matchesSearch =
      container.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      container.image.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFilter =
      filter === "all" ||
      (filter === "running" && container.state === "running") ||
      (filter === "stopped" && container.state !== "running");

    return matchesSearch && matchesFilter;
  });

  const sortedAndFilteredContainers = getSortedContainers(filteredContainers);

  const getStateColor = (state) => {
    switch (state.toLowerCase()) {
      case "running":
        return "text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30";
      case "exited":
        return "text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30";
      case "paused":
        return "text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30";
      case "restarting":
        return "text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30";
      case "created":
        return "text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-900/30";
      default:
        return "text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-700";
    }
  };

  const getStateIcon = (state) => {
    switch (state.toLowerCase()) {
      case "running":
        return <Play className="h-4 w-4" />;
      case "exited":
        return <Square className="h-4 w-4" />;
      case "paused":
        return <Pause className="h-4 w-4" />;
      case "restarting":
        return <RotateCcw className="h-4 w-4" />;
      case "created":
        return <Clock className="h-4 w-4" />;
      default:
        return <FileX className="h-4 w-4" />;
    }
  };

  const canBeMonitored = (state) => {
    return state.toLowerCase() === "running";
  };

  const formatPorts = (ports) => {
    if (!ports || ports.length === 0) return "None";

    const portStrings = ports.slice(0, 2).map((port) => {
      return port.publicPort
        ? `${port.publicPort}:${port.privatePort}`
        : port.privatePort;
    });

    if (ports.length > 2) {
      portStrings.push(`+${ports.length - 2} more`);
    }

    return portStrings.join(", ");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-lg text-gray-600">
          Loading containers...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-900 border border-red-200 dark:border-red-700 rounded-lg p-6">
        <div className="flex items-center">
          <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400 mr-2" />
          <h3 className="text-lg font-medium text-red-800 dark:text-red-200">
            Error Loading Containers
          </h3>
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
    <>
      {/* Subtle Loading Indicator */}
      {loadingStats && (
        <div
          className="fixed top-2
         left-1/2 transform -translate-x-1/2 z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4 flex items-center space-x-3 animate-in slide-in-from-top-2 duration-300"
        >
          <div className="relative">
            <div className="w-6 h-6 border-2 border-blue-200 dark:border-blue-800 rounded-full"></div>
            <div className="absolute top-0 left-0 w-6 h-6 border-2 border-transparent border-t-blue-600 dark:border-t-blue-400 rounded-full animate-spin"></div>
          </div>
          <div>
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              Updating stats...
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              Auto-refresh every 5s
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-full overflow-hidden">
        <div className="space-y-4 sm:space-y-6">
          <div className="flex flex-col h-full">
            {/* Fixed Header Section */}
            <div className="flex-shrink-0 space-y-4 pb-4">
              <div className="flex justify-between items-center gap-4 lg:gap-10">
                <div className="flex items-center min-w-0">
                  {onBack && (
                    <button
                      onClick={onBack}
                      className="flex gap-2 mr-4 py-2 px-3 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors duration-200 border border-gray-200 dark:border-gray-600"
                    >
                      <ArrowLeft className="h-5 w-5" />
                      <span className="text-sm">Back</span>
                    </button>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                      {server
                        ? `Server Name: ${server.name}`
                        : "Select a server to view containers"}
                    </h2>
                    <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 mt-1">
                      {server ? `(${server.url})` : ""}
                    </p>
                  </div>
                </div>

                {/* Server Stats */}
                {server && (
                  <div className="flex-1 hidden lg:block">
                    <ServerStats
                      loading={loadingStats}
                      statusSuccess={true}
                      hasStats={!!serverStats}
                      displayData={displayStats || {}}
                      forceHorizontal={true}
                    />
                  </div>
                )}

                <button
                  onClick={() => {
                    fetchContainers(true); // Pass true for refresh mode
                  }}
                  disabled={!server || refreshingContainers}
                  className="group flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-md hover:shadow-lg transform hover:scale-105 active:scale-95 relative overflow-hidden"
                  title="Manual refresh containers list only"
                >
                  {/* Shimmer effect when loading */}
                  {refreshingContainers && (
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-shimmer"></div>
                  )}

                  {/* Content */}
                  <div className="relative flex items-center">
                    <RefreshCw
                      className={`h-4 w-4 mr-2 transition-all duration-300 ${
                        refreshingContainers
                          ? "animate-spin text-blue-200"
                          : "group-hover:rotate-180 group-hover:scale-110"
                      }`}
                    />
                    <span className="hidden sm:inline font-medium transition-all duration-200">
                      {refreshingContainers ? "Loading..." : "Refresh"}
                    </span>
                    <span className="sm:hidden font-medium transition-all duration-200">
                      {refreshingContainers ? "Wait..." : "Refresh"}
                    </span>
                  </div>

                  {/* Pulse effect when loading */}
                  {refreshingContainers && (
                    <div className="absolute inset-0 bg-blue-400/30 animate-pulse"></div>
                  )}
                </button>
              </div>

              {/* Mobile Stats - Show below header on mobile */}
              {server && (
                <div className="lg:hidden">
                  <ServerStats
                    loading={loadingStats}
                    statusSuccess={true}
                    hasStats={!!serverStats}
                    displayData={displayStats || {}}
                    forceHorizontal={false}
                  />
                </div>
              )}

              {/* Search and Filter Controls */}
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Search Input */}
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

                {/* Filter Controls Row */}
                <div className="flex flex-wrap gap-2 sm:gap-3">
                  {/* Status Filter */}
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent flex-shrink-0"
                  >
                    <option value="all">All Containers</option>
                    <option value="running">Running Only</option>
                    <option value="stopped">Stopped Only</option>
                  </select>

                  {/* Clear Filters Button */}
                  <button
                    onClick={() => {
                      if (searchTerm || filter !== "all") {
                        setSearchTerm("");
                        setFilter("all");
                      }
                    }}
                    disabled={!searchTerm && filter === "all"}
                    className={`px-3 py-2 rounded-lg transition-colors duration-200 flex items-center whitespace-nowrap flex-shrink-0 ${
                      searchTerm || filter !== "all"
                        ? "bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/30"
                        : "bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed"
                    }`}
                    title={
                      searchTerm || filter !== "all"
                        ? "Clear all filters"
                        : "No filters to clear"
                    }
                  >
                    <svg
                      className="h-4 w-4 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                    <span className="hidden sm:inline">Clear Filters</span>
                    <span className="sm:hidden">Clear</span>
                  </button>

                  {/* Container Count */}
                  <div className="px-3 py-2 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-lg flex items-center whitespace-nowrap border border-blue-200 dark:border-blue-700 flex-shrink-0">
                    <span className="hidden sm:inline">Total: </span>
                    <span className="font-medium">
                      {sortedAndFilteredContainers.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable Container Content */}
            <div className="flex-1 min-h-0">
              {sortedAndFilteredContainers.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <Container className="h-12 w-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                      No Containers Found
                    </h3>
                    <p className="text-gray-600 dark:text-gray-300">
                      {searchTerm || filter !== "all"
                        ? "Try adjusting your search or filter criteria."
                        : "No Docker containers are available."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-full relative">
                  {/* Loading overlay */}
                  {refreshingContainers && (
                    <div className="absolute inset-0 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm z-20 flex items-center justify-center">
                      <div className="flex flex-col items-center space-y-4">
                        <div className="relative">
                          <div className="w-8 h-8 border-3 border-blue-200 dark:border-blue-800 rounded-full"></div>
                          <div className="absolute top-0 left-0 w-8 h-8 border-3 border-transparent border-t-blue-600 dark:border-t-blue-400 rounded-full animate-spin"></div>
                        </div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          Refreshing containers...
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Desktop Table View (lg and up) */}
                  <div className="hidden lg:block bg-white dark:bg-gray-800 rounded-lg shadow-md h-full flex-col overflow-hidden">
                    <div className="flex-1 overflow-hidden">
                      <div className="h-full overflow-y-auto">
                        <table className="w-full table-fixed divide-y divide-gray-200 dark:divide-gray-700">
                          <thead className="bg-gray-50 dark:bg-gray-900 sticky top-0 z-10">
                            <tr>
                              <th className="w-[30%] px-3 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                <button
                                  onClick={() => {
                                    if (sortBy === "name") {
                                      setSortDirection(
                                        sortDirection === "asc" ? "desc" : "asc"
                                      );
                                    } else {
                                      setSortBy("name");
                                      setSortDirection("asc");
                                    }
                                  }}
                                  className="flex items-center space-x-1 hover:text-gray-700 dark:hover:text-gray-100 transition-colors"
                                >
                                  <span>Container</span>
                                  {sortBy === "name" &&
                                    (sortDirection === "asc" ? (
                                      <ChevronUp className="h-4 w-4" />
                                    ) : (
                                      <ChevronDown className="h-4 w-4" />
                                    ))}
                                </button>
                              </th>
                              <th className="w-[25%] px-3 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                Status
                              </th>
                              <th className="w-[15%] px-3 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                Ports
                              </th>
                              <th className="w-[20%] px-3 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                Image
                              </th>
                              <th className="w-[10%] px-3 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                <button
                                  onClick={handleStateSort}
                                  className="flex items-center space-x-1 hover:text-gray-700 dark:hover:text-gray-100 transition-colors"
                                >
                                  <span>State</span>
                                  {sortBy === "state" &&
                                    (sortDirection === "asc" ? (
                                      <ChevronUp className="h-4 w-4" />
                                    ) : (
                                      <ChevronDown className="h-4 w-4" />
                                    ))}
                                </button>
                                {sortBy === "state" && (
                                  <div className="text-xs text-gray-400 mt-1 normal-case">
                                    {sortDirection === "asc"
                                      ? "Running first"
                                      : "Exited first"}
                                  </div>
                                )}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {sortedAndFilteredContainers.map((container) => {
                              const isMonitorable = canBeMonitored(
                                container.state
                              );
                              const isLogsApi =
                                container.name === "log-monitor-api";
                              return (
                                <tr
                                  key={container.id}
                                  onClick={
                                    isLogsApi
                                      ? undefined
                                      : () => onContainerSelect(container)
                                  }
                                  className={`transition-colors duration-150
                            ${!isMonitorable ? "opacity-60" : ""}
                            ${
                              isLogsApi
                                ? "cursor-not-allowed"
                                : "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700"
                            }`}
                                >
                                  {/* Container Name */}
                                  <td className="px-3 py-3">
                                    <div className="flex items-center">
                                      <Container className="h-4 w-4 text-blue-600 dark:text-blue-400 mr-2 flex-shrink-0" />
                                      <div className="min-w-0 flex-1">
                                        <div
                                          className="text-sm font-medium text-gray-900 dark:text-white truncate"
                                          title={container.name}
                                        >
                                          {container.name}
                                        </div>
                                        <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                          {container.id.substring(0, 12)}
                                        </div>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Status */}
                                  <td className="px-3 py-3">
                                    <div
                                      className="text-sm text-gray-900 dark:text-white truncate"
                                      title={container.status}
                                    >
                                      {container.status.length > 40
                                        ? `${container.status.substring(
                                            0,
                                            40
                                          )}...`
                                        : container.status}
                                    </div>
                                  </td>

                                  {/* Ports */}
                                  <td className="px-3 py-3">
                                    <div
                                      className="text-sm text-gray-900 dark:text-white truncate"
                                      title={formatPorts(container.ports)}
                                    >
                                      {formatPorts(container.ports)}
                                    </div>
                                  </td>

                                  {/* Image */}
                                  <td className="px-3 py-3">
                                    <div
                                      className="text-sm text-gray-900 dark:text-white truncate"
                                      title={container.image}
                                    >
                                      {container.image.includes(":")
                                        ? container.image
                                            .split(":")[0]
                                            .split("/")
                                            .pop() +
                                          ":" +
                                          container.image.split(":")[1]
                                        : container.image.split("/").pop()}
                                    </div>
                                  </td>

                                  {/* State */}
                                  <td className="px-3 py-3">
                                    <div
                                      className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStateColor(
                                        container.state
                                      )}`}
                                    >
                                      {getStateIcon(container.state)}
                                      <span className="ml-1 capitalize hidden lg:inline">
                                        {container.state}
                                      </span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Mobile/Tablet Card View (below lg) */}
                  <div className="lg:hidden h-full overflow-y-auto space-y-3 p-1">
                    {sortedAndFilteredContainers.map((container) => {
                      const isMonitorable = canBeMonitored(container.state);
                      const isLogsApi = container.name === "log-monitor-api";
                      return (
                        <div
                          key={container.id}
                          onClick={
                            isLogsApi
                              ? undefined
                              : () => onContainerSelect(container)
                          }
                          className={`bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-3 transition-all duration-150
                      ${!isMonitorable ? "opacity-60" : ""}
                      ${
                        isLogsApi
                          ? "cursor-not-allowed"
                          : "cursor-pointer hover:shadow-lg hover:border-blue-300 dark:hover:border-blue-600 transform hover:scale-[1.01]"
                      }`}
                        >
                          {/* Header - Container Name and State */}
                          <div className="flex flex-col space-y-2 mb-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center flex-1 min-w-0">
                                <Container className="h-4 w-4 text-blue-600 dark:text-blue-400 mr-2 flex-shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white break-words">
                                    {container.name}
                                  </h3>
                                  <p className="text-xs text-gray-500 dark:text-gray-400 break-all">
                                    ID: {container.id.substring(0, 12)}
                                  </p>
                                </div>
                              </div>
                              <div className="ml-2 flex-shrink-0">
                                <div
                                  className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStateColor(
                                    container.state
                                  )}`}
                                >
                                  {getStateIcon(container.state)}
                                  <span className="ml-1 capitalize">
                                    {container.state}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Details Grid */}
                          <div className="space-y-2">
                            {/* Image */}
                            <div>
                              <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                                Image
                              </div>
                              <div className="text-sm text-gray-900 dark:text-white break-all text-wrap">
                                {container.image}
                              </div>
                            </div>

                            {/* Status */}
                            <div>
                              <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                                Status
                              </div>
                              <div className="text-sm text-gray-900 dark:text-white break-words text-wrap">
                                {container.status}
                              </div>
                            </div>

                            {/* Ports */}
                            <div>
                              <div className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                                Ports
                              </div>
                              <div className="text-sm text-gray-900 dark:text-white break-words text-wrap">
                                {formatPorts(container.ports)}
                              </div>
                            </div>

                            {/* Action Hint */}
                            {!isLogsApi && isMonitorable && (
                              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                                <div className="text-xs text-blue-600 dark:text-blue-400 flex items-center">
                                  <span>Tap to view logs and monitoring</span>
                                  <svg
                                    className="w-3 h-3 ml-1"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M9 5l7 7-7 7"
                                    />
                                  </svg>
                                </div>
                              </div>
                            )}
                            {isLogsApi && (
                              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  System container - monitoring not available
                                </div>
                              </div>
                            )}
                            {!isMonitorable && !isLogsApi && (
                              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                                <div className="text-xs text-yellow-600 dark:text-yellow-400">
                                  Container must be running to monitor
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ContainerList;

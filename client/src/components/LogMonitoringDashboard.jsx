import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  Terminal,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import multiServerAPI from "../services/api";
import socketService from "../services/socketService";

// Global tracking to prevent multiple instances
let globalActiveContainer = null;

const LogMonitoringDashboard = ({
  container,
  server,
  onBack,
  onAddToFavorites,
  onRemoveFromFavorites,
  isFavorite,
}) => {
  const [logHistory, setLogHistory] = useState([]);
  const [healthStats, setHealthStats] = useState(null);
  const [error, setError] = useState(null);
  const logContainerRef = useRef(null);
  const [filter, setFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const logsPerPage = 10;

  useEffect(() => {
    const currentContainerId = container.id;
    console.log(
      `🔄 COMPONENT MOUNT: Setting up monitoring for container: ${currentContainerId}`
    );
    console.log(
      `📊 Global active container before setup: ${globalActiveContainer}`
    );
    console.log(`🌐 Connecting to server: ${server.url}`);

    // Connect to the specific server for WebSocket
    socketService.connect(server.url);
    socketService.switchToServer(server.url);

    // If another container is being monitored globally, stop it first
    if (globalActiveContainer && globalActiveContainer !== currentContainerId) {
      console.log(
        `🛑 STOPPING GLOBAL MONITORING for: ${globalActiveContainer}`
      );
      try {
        const dockerAPI = multiServerAPI.createDockerAPI(server.url);
        dockerAPI.stopLogMonitoring(globalActiveContainer).catch(console.error);
      } catch (err) {
        console.error("Error stopping previous monitoring:", err);
      }
    }

    // Set this as the global active container
    globalActiveContainer = currentContainerId;
    console.log(`✅ SET GLOBAL ACTIVE CONTAINER: ${globalActiveContainer}`);

    // Reset state for new container
    setLogHistory([]);
    setHealthStats(null);
    setError(null);

    // Nuclear cleanup of all socket listeners
    console.log(`🧹 NUCLEAR SOCKET CLEANUP`);
    socketService.off("log-update");

    // Set up single listener
    const handleUpdate = (data) => {
      console.log(
        `📥 SOCKET RECEIVED: container=${data.containerId}, current=${currentContainerId}, global=${globalActiveContainer}`
      );
      console.log(
        `🌐 Socket connection status for ${
          server.url
        }: ${socketService.isConnected(server.url)}`
      );

      // Only process if this is for our container AND we're the global active container
      if (
        data.containerId === currentContainerId &&
        globalActiveContainer === currentContainerId
      ) {
        console.log(`✅ PROCESSING UPDATE for ${currentContainerId}`);
        console.log("📝 Log entry details:", {
          timestamp: data.analysis?.timestamp,
          dockerTimestamp: data.analysis?.dockerTimestamp,
          healthStatus: data.analysis?.healthStatus,
          logLine: data.analysis?.logLine,
          apiInfo: data.analysis?.apiInfo,
        });

        setLogHistory((prev) => {
          const newHistory = [...prev.slice(-99), data.analysis];
          console.log(`📝 Log history updated: ${newHistory.length} entries`);

          // Auto-navigate to last page when new log arrives
          setTimeout(() => {
            const filteredLogs = filter
              ? newHistory.filter((log) => log.healthStatus === filter)
              : newHistory;
            const newTotalPages = Math.ceil(filteredLogs.length / logsPerPage);
            if (newTotalPages > 0) {
              setCurrentPage(newTotalPages);
            }
          }, 100);

          return newHistory;
        });
        setHealthStats(data.stats);
      } else {
        console.log(`❌ IGNORING UPDATE: not for active container`);
      }
    };

    socketService.on("log-update", handleUpdate);

    // Auto-start monitoring for this container (with small delay to prevent race conditions)
    const startMonitoringForContainer = async () => {
      try {
        // Small delay to ensure cleanup is complete
        await new Promise((resolve) => setTimeout(resolve, 500));

        console.log(
          `🚀 STARTING API CALL for container: ${currentContainerId}`
        );
        const dockerAPI = multiServerAPI.createDockerAPI(server.url);
        await dockerAPI.startLogMonitoring(currentContainerId);
        console.log(`✅ API CALL SUCCESS for container: ${currentContainerId}`);
      } catch (err) {
        console.error("❌ API CALL FAILED:", err);
        setError(err.response?.data?.error || "Failed to start log monitoring");
      }
    };

    startMonitoringForContainer();

    return () => {
      console.log(`🧽 COMPONENT CLEANUP for container: ${currentContainerId}`);
      console.log(
        `📊 Global active container during cleanup: ${globalActiveContainer}`
      );

      // Only cleanup if we're still the active container
      if (globalActiveContainer === currentContainerId) {
        console.log(
          `🛑 CLEANING UP GLOBAL ACTIVE CONTAINER: ${currentContainerId}`
        );
        globalActiveContainer = null;
        socketService.off("log-update");
        try {
          const dockerAPI = multiServerAPI.createDockerAPI(server.url);
          dockerAPI.stopLogMonitoring(currentContainerId).catch(console.error);
        } catch (err) {
          console.error("Error stopping monitoring during cleanup:", err);
        }
      } else {
        console.log(`⏭️  SKIPPING CLEANUP: not global active container`);
      }
    };
  }, [container.id]);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    // Small delay to ensure DOM has updated
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 100);

    return () => clearTimeout(timer);
  }, [logHistory]);

  const scrollToBottom = () => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTo({
        top: logContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  // Filter functionality
  const handleFilterClick = (filterType) => {
    if (filter === filterType) {
      // If same filter is clicked, clear the filter
      setFilter("");
    } else {
      // Set new filter
      setFilter(filterType);
    }
  };

  // Get filtered logs based on current filter
  const getFilteredLogs = () => {
    if (!filter) {
      return logHistory;
    }
    return logHistory.filter((log) => log.healthStatus === filter);
  };

  // Get paginated logs
  const getPaginatedLogs = () => {
    const filteredLogs = getFilteredLogs();
    const startIndex = (currentPage - 1) * logsPerPage;
    const endIndex = startIndex + logsPerPage;
    return filteredLogs.slice(startIndex, endIndex);
  };

  // Calculate total pages
  const totalPages = Math.ceil(getFilteredLogs().length / logsPerPage);

  // Handle page change
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  

  return (
    <div className="w-full h-full">
      <div className="mb-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-4 space-y-3 lg:space-y-0">
          <div className="flex items-center">
            <button
              onClick={onBack}
              className="flex gap-2 mr-3 py-2 px-3 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors duration-200 border border-gray-200 dark:border-gray-600 flex-shrink-0"
            >
              <ArrowLeft className="h-4 w-4 lg:h-5 lg:w-5" />
              <span className="text-sm">Back</span>
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg lg:text-2xl font-bold text-gray-900 dark:text-white break-words">
                Log Monitoring Dashboard
              </h2>
              <p className="text-sm lg:text-base text-gray-600 dark:text-gray-300 break-words">
                <span className="block sm:inline">{server.name}</span>
                <span className="hidden sm:inline"> ({server.url}) - </span>
                <span className="block sm:inline">{container.name}</span>
              </p>
            </div>
          </div>
        </div>

        {/* <div className="mb-2">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-sm text-gray-600 dark:text-gray-300">
              Live monitoring active - Analyzing container logs for API health
            </span>
          </div>
        </div> */}

        {/* {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 mr-2" />
              <p className="text-red-800 dark:text-red-200">{error}</p>
            </div>
          </div>
        )} */}

        {healthStats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
            <div
              onClick={() => handleFilterClick("healthy")}
              className={`p-3 lg:p-4 rounded-xl shadow-lg border cursor-pointer transition-all duration-200 hover:shadow-xl transform hover:scale-105 ${
                filter === "healthy"
                  ? "bg-green-50 dark:bg-green-900/30 border-green-300 dark:border-green-600 ring-2 ring-green-500 dark:ring-green-400"
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-green-300 dark:hover:border-green-600"
              }`}
              title="Click to filter healthy logs only"
            >
              <div className="flex flex-col sm:flex-row sm:items-center">
                <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900 mb-2 sm:mb-0 sm:mr-3 flex-shrink-0 self-start sm:self-auto">
                  <CheckCircle className="h-4 w-4 lg:h-6 lg:w-6 text-green-600 dark:text-green-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs lg:text-sm font-medium text-gray-600 dark:text-gray-300">
                    Healthy
                  </p>
                  <p className="text-lg lg:text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.healthy || 0}
                  </p>
                </div>
              </div>
            </div>

            <div
              onClick={() => handleFilterClick("info")}
              className={`p-3 lg:p-4 rounded-xl shadow-lg border cursor-pointer transition-all duration-200 hover:shadow-xl transform hover:scale-105 ${
                filter === "info"
                  ? "bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-600 ring-2 ring-blue-500 dark:ring-blue-400"
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600"
              }`}
              title="Click to filter info logs only"
            >
              <div className="flex flex-col sm:flex-row sm:items-center">
                <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900 mb-2 sm:mb-0 sm:mr-3 flex-shrink-0 self-start sm:self-auto">
                  <Terminal className="h-4 w-4 lg:h-6 lg:w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs lg:text-sm font-medium text-gray-600 dark:text-gray-300">
                    Info
                  </p>
                  <p className="text-lg lg:text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.info || 0}
                  </p>
                </div>
              </div>
            </div>

            <div
              onClick={() => handleFilterClick("warning")}
              className={`p-3 lg:p-4 rounded-xl shadow-lg border cursor-pointer transition-all duration-200 hover:shadow-xl transform hover:scale-105 ${
                filter === "warning"
                  ? "bg-yellow-50 dark:bg-yellow-900/30 border-yellow-300 dark:border-yellow-600 ring-2 ring-yellow-500 dark:ring-yellow-400"
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-yellow-300 dark:hover:border-yellow-600"
              }`}
              title="Click to filter warning logs only"
            >
              <div className="flex flex-col sm:flex-row sm:items-center">
                <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900 mb-2 sm:mb-0 sm:mr-3 flex-shrink-0 self-start sm:self-auto">
                  <Clock className="h-4 w-4 lg:h-6 lg:w-6 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs lg:text-sm font-medium text-gray-600 dark:text-gray-300">
                    Warnings
                  </p>
                  <p className="text-lg lg:text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.warning || 0}
                  </p>
                </div>
              </div>
            </div>

            <div
              onClick={() => handleFilterClick("error")}
              className={`p-3 lg:p-4 rounded-xl shadow-lg border cursor-pointer transition-all duration-200 hover:shadow-xl transform hover:scale-105 ${
                filter === "error"
                  ? "bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-600 ring-2 ring-red-500 dark:ring-red-400"
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-red-300 dark:hover:border-red-600"
              }`}
              title="Click to filter error logs only"
            >
              <div className="flex flex-col sm:flex-row sm:items-center">
                <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900 mb-2 sm:mb-0 sm:mr-3 flex-shrink-0 self-start sm:self-auto">
                  <AlertTriangle className="h-4 w-4 lg:h-6 lg:w-6 text-red-600 dark:text-red-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs lg:text-sm font-medium text-gray-600 dark:text-gray-300">
                    Errors
                  </p>
                  <p className="text-lg lg:text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.error || 0}
                  </p>
                </div>
              </div>
            </div>

            <div
              onClick={() => handleFilterClick("")}
              className={`p-3 lg:p-4 rounded-xl shadow-lg border cursor-pointer transition-all duration-200 hover:shadow-xl transform hover:scale-105 col-span-2 sm:col-span-1 ${
                filter === ""
                  ? "bg-gray-50 dark:bg-gray-900/30 border-gray-300 dark:border-gray-600 ring-2 ring-gray-500 dark:ring-gray-400"
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
              }`}
              title="Click to show all logs (clear filter)"
            >
              <div className="flex flex-col sm:flex-row sm:items-center">
                <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900 mb-2 sm:mb-0 sm:mr-3 flex-shrink-0 self-start sm:self-auto">
                  <Activity className="h-4 w-4 lg:h-6 lg:w-6 text-gray-600 dark:text-gray-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs lg:text-sm font-medium text-gray-600 dark:text-gray-300">
                    All Logs
                  </p>
                  <p className="text-lg lg:text-2xl font-bold text-gray-900 dark:text-white">
                    {healthStats.total || 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 lg:p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
            <div className="flex items-center">
              <Terminal className="h-4 w-4 lg:h-5 lg:w-5 text-blue-600 dark:text-blue-400 mr-2" />
              <h3 className="text-base lg:text-lg font-semibold text-gray-900 dark:text-white">
                Live Log Stream
              </h3>
              {filter && (
                <span
                  className={`ml-2 lg:ml-3 px-2 lg:px-3 py-1 rounded-full text-xs font-medium ${
                    filter === "healthy"
                      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                      : filter === "info"
                      ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                      : filter === "warning"
                      ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                      : filter === "error"
                      ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                      : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
                  }`}
                >
                  <span className="hidden sm:inline">Filtered: </span>
                  {filter} ({getFilteredLogs().length})
                </span>
              )}
            </div>
            {filter && (
              <button
                onClick={() => setFilter("")}
                className="text-xs lg:text-sm bg-red-500 p-2 rounded-lg text-gray-100 hover:text-gray-700 dark:text-white dark:hover:text-gray-200 transition-colors flex-shrink-0"
                title="Clear filter"
              >
                <span className="hidden sm:inline">Clear Filter</span>
                <span className="sm:hidden">Clear</span>
                <span className="ml-1">×</span>
              </button>
            )}
          </div>
          <p className="text-xs lg:text-sm text-gray-600 dark:text-gray-300 mt-2 break-words">
            Real-time analysis of container logs for API health indicators
            {filter && (
              <span className="block sm:inline sm:ml-2 text-xs">
                • Showing {filter} logs only
              </span>
            )}
          </p>
        </div>
        <div className="p-3 lg:p-6">
          <div
            ref={logContainerRef}
            className="rounded-lg p-3 lg:p-4 h-64 sm:h-80 lg:h-96 overflow-y-auto font-mono text-xs lg:text-sm"
          >
            {getFilteredLogs().length === 0 ? (
              <div className="text-gray-400 dark:text-gray-500 text-center py-8">
                <Terminal className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>
                  {filter ? `No ${filter} logs found` : "No logs available"}
                </p>
                <p className="text-xs mt-1">
                  {filter
                    ? `Try a different filter or wait for more data...`
                    : "Waiting for log data..."}
                </p>
              </div>
            ) : (
              getPaginatedLogs().map((log, index) => (
                <div
                  key={`${log.timestamp}-${index}`}
                  className="mb-2 p-2 lg:p-3 border-2 border-solid rounded-lg shadow-lg bg-neutral-100 dark:bg-gray-700 dark:border-gray-600"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1 lg:gap-2 text-xs mb-1">
                        <span
                          className={`font-mono text-xs lg:text-sm ${
                            log.dockerTimestamp
                              ? "text-blue-400 dark:text-blue-300"
                              : "text-gray-400 dark:text-gray-500"
                          }`}
                          title={`${
                            log.dockerTimestamp
                              ? "Docker timestamp: " + log.dockerTimestamp
                              : "Fallback timestamp: " + log.timestamp
                          }`}
                        >
                          {log.dockerTimestamp
                            ? new Date(
                                log.dockerTimestamp
                              ).toLocaleTimeString() +
                              "." +
                              new Date(log.dockerTimestamp)
                                .getMilliseconds()
                                .toString()
                                .padStart(3, "0")
                            : new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                        <span
                          className={`px-1.5 lg:px-2 py-0.5 lg:py-1 rounded-lg text-xs font-medium ${
                            log.healthStatus === "healthy"
                              ? "bg-green-600 text-white dark:bg-green-700 dark:text-green-100"
                              : log.healthStatus === "info"
                              ? "bg-blue-600 text-white dark:bg-blue-700 dark:text-blue-100"
                              : log.healthStatus === "warning"
                              ? "bg-yellow-600 text-white dark:bg-yellow-700 dark:text-yellow-100"
                              : log.healthStatus === "error"
                              ? "bg-red-600 text-white dark:bg-red-700 dark:text-red-100"
                              : "bg-gray-600 text-white dark:bg-gray-500 dark:text-gray-100"
                          }`}
                        >
                          {log.healthStatus}
                        </span>
                        {log.apiInfo?.method && (
                          <span className="text-blue-400 dark:text-blue-300 font-medium text-xs">
                            {log.apiInfo.method}
                          </span>
                        )}
                        {log.apiInfo?.statusCode && (
                          <span
                            className={`px-1.5 lg:px-2 py-0.5 lg:py-1 rounded text-xs font-medium ${
                              log.apiInfo.statusCode >= 200 &&
                              log.apiInfo.statusCode < 300
                                ? "bg-green-600 text-white dark:bg-green-700 dark:text-green-100"
                                : log.apiInfo.statusCode >= 400 &&
                                  log.apiInfo.statusCode < 500
                                ? "bg-yellow-600 text-white dark:bg-yellow-700 dark:text-yellow-100"
                                : log.apiInfo.statusCode >= 500
                                ? "bg-red-600 text-white dark:bg-red-700 dark:text-red-100"
                                : "bg-gray-600 text-white dark:bg-gray-500 dark:text-gray-100"
                            }`}
                          >
                            {log.apiInfo.statusCode}
                          </span>
                        )}
                        {log.apiInfo?.path && (
                          <span className="text-green-400 dark:text-green-300 text-xs break-all">
                            {log.apiInfo.path}
                          </span>
                        )}
                      </div>
                      <div className="text-gray-800 dark:text-gray-200 text-xs lg:text-sm font-mono break-all">
                        {log.logLine}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pagination Controls */}
          {getFilteredLogs().length > logsPerPage && (
            <div className="flex flex-col sm:flex-row items-center justify-between px-3 lg:px-6 py-3 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 rounded-b-lg space-y-3 sm:space-y-0">
              <div className="flex items-center text-xs lg:text-sm text-gray-700 dark:text-gray-300">
                <span>
                  Showing {(currentPage - 1) * logsPerPage + 1} to{" "}
                  {Math.min(
                    currentPage * logsPerPage,
                    getFilteredLogs().length
                  )}{" "}
                  of {getFilteredLogs().length} logs
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center space-y-2 sm:space-y-0 sm:space-x-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="flex items-center px-2 lg:px-3 py-1 text-xs lg:text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
                >
                  <ChevronLeft className="h-3 w-3 lg:h-4 lg:w-4 mr-1" />
                  <span className="hidden sm:inline">Previous</span>
                  <span className="sm:hidden">Prev</span>
                </button>

                <div className="flex items-center space-x-1 overflow-x-auto max-w-xs sm:max-w-none">
                  {(() => {
                    const pages = [];
                    const maxVisiblePages = 3; // Reduced for mobile

                    if (totalPages <= maxVisiblePages) {
                      // Show all pages if total is small
                      for (let i = 1; i <= totalPages; i++) {
                        pages.push(i);
                      }
                    } else {
                      // Show smart pagination
                      if (currentPage <= 2) {
                        pages.push(1, 2, 3, "...", totalPages);
                      } else if (currentPage >= totalPages - 1) {
                        pages.push(
                          1,
                          "...",
                          totalPages - 2,
                          totalPages - 1,
                          totalPages
                        );
                      } else {
                        pages.push(
                          1,
                          "...",
                          currentPage - 1,
                          currentPage,
                          currentPage + 1,
                          "...",
                          totalPages
                        );
                      }
                    }

                    return pages.map((page, index) =>
                      page === "..." ? (
                        <span
                          key={`ellipsis-${index}`}
                          className="px-2 lg:px-3 py-1 text-xs lg:text-sm text-gray-500 dark:text-gray-400"
                        >
                          ...
                        </span>
                      ) : (
                        <button
                          key={page}
                          onClick={() => handlePageChange(page)}
                          className={`px-2 lg:px-3 py-1 text-xs lg:text-sm font-medium rounded-lg ${
                            currentPage === page
                              ? "bg-blue-600 text-white dark:bg-blue-500"
                              : "text-gray-500 bg-white border border-gray-300 hover:bg-gray-100 hover:text-gray-700 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
                          }`}
                        >
                          {page}
                        </button>
                      )
                    );
                  })()}
                </div>

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="flex items-center px-2 lg:px-3 py-1 text-xs lg:text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
                >
                  <span className="hidden sm:inline">Next</span>
                  <span className="sm:hidden">Next</span>
                  <ChevronRight className="h-3 w-3 lg:h-4 lg:w-4 ml-1" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LogMonitoringDashboard;

import { Play, Square, Cpu, MemoryStick, HardDrive } from "lucide-react";

/**
 * Reusable component to render Docker server statistics.
 *
 * Props
 *  - loading: boolean                 -> whether stats are currently refreshing
 *  - statusSuccess: boolean            -> whether the server is online
 *  - hasStats: boolean                 -> whether we previously fetched stats successfully
 *  - displayData: {
 *       runningContainers,
 *       exitedContainers,
 *       cpuUsage,
 *       cpuCores,
 *       memoryUsed,
 *       memoryTotal,
 *       memoryPercentage,
 *       storageUsed,
 *       storageTotal,
 *       storagePercentage
 *    }
 */
function ServerStats({
  loading = false,
  statusSuccess = true,
  hasStats = true,
  displayData = {},
}) {
  // Early states (offline / failed)
  if (!statusSuccess) {
    return (
      <div className="text-xs text-gray-500 dark:text-gray-400 transition-opacity duration-300 ease-in-out">
        Server offline
      </div>
    );
  }

  if (!hasStats && !loading) {
    return (
      <div className="text-xs text-red-500 dark:text-red-400 transition-opacity duration-300 ease-in-out">
        Failed to load stats
      </div>
    );
  }

  // Fallback to 0 if any field missing
  const {
    runningContainers = 0,
    exitedContainers = 0,
    cpuUsage = 0,
    cpuCores = 0,
    memoryUsed = 0,
    memoryTotal = 0,
    memoryPercentage = 0,
    storageUsed = 0,
    storageTotal = 0,
    storagePercentage = 0,
  } = displayData;

  // Check if we have system stats available
  const hasSystemStats = cpuUsage > 0 || memoryTotal > 0 || storageTotal > 0;

  return (
    <div className="flex gap-4 pl-4">
      {/* Container Stats */}
      <div className="space-y-2 flex flex-col justify-center">
        <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
          Containers
        </h4>

        <div className="flex gap-2">
          {/* Running Containers */}
          <div className="flex flex-col py-1 px-2 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700">
            <div className="flex items-center space-x-2 mb-1">
              <div className="p-1 bg-green-100 dark:bg-green-800 rounded-full">
                <Play className="h-3 w-3 text-green-600 dark:text-green-400" />
              </div>
              <span className="text-xs font-medium text-green-700 dark:text-green-300">Running</span>
            </div>
            <div className="text-left">
              <div className="text-lg font-bold text-green-700 dark:text-green-300">
                {runningContainers}
              </div>
            </div>
          </div>

          {/* Exited Containers */}
          <div className="flex flex-col py-1 px-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700">
            <div className="flex items-center space-x-2 mb-1">
              <div className="p-1 bg-red-100 dark:bg-red-800 rounded-full">
                <Square className="h-3 w-3 text-red-600 dark:text-red-400" />
              </div>
              <span className="text-xs font-medium text-red-700 dark:text-red-300">Exited</span>
            </div>
            <div className="text-left">
              <div className="text-lg font-bold text-red-700 dark:text-red-300">
                {exitedContainers}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* System Resources - only show if we have system stats */}
      {hasSystemStats && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
            System
          </h4>

          <div className="flex gap-2">
            {/* CPU Usage */}
            <div className="flex flex-col py-1 px-2 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700">
              <div className="flex items-center space-x-2 mb-1">
                <div className="p-1 bg-blue-100 dark:bg-blue-800 rounded-full">
                  <Cpu className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                </div>
                <span className="text-xs font-medium text-blue-700 dark:text-blue-300">CPU</span>
              </div>
              <div className="text-right flex items-center gap-3">
                <div className="text-xs text-blue-600 dark:text-blue-400">
                  {cpuCores} cores
                </div>
                <div className="text-lg font-bold text-blue-700 dark:text-blue-300">
                  {cpuUsage}%
                </div>
              </div>
            </div>

            {/* RAM Usage */}
            <div className="flex flex-col py-1 px-2 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700">
              <div className="flex items-center space-x-2 mb-1">
                <div className="p-1 bg-yellow-100 dark:bg-yellow-800 rounded-full">
                  <MemoryStick className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />
                </div>
                <span className="text-xs font-medium text-yellow-700 dark:text-yellow-300">RAM</span>
              </div>
              <div className="flex items-center gap-3 justify-end">
                <div className="text-xs text-yellow-600 dark:text-yellow-400">
                  {memoryUsed}/{memoryTotal} GB
                </div>
                <div className="text-lg font-bold text-yellow-700 dark:text-yellow-300">
                  {memoryPercentage}%
                </div>
              </div>
            </div>

            {/* Storage Usage */}
            <div className="flex flex-col py-1 px-2 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700">
              <div className="flex items-center space-x-2 mb-1">
                <div className="p-1 bg-purple-100 dark:bg-purple-800 rounded-full">
                  <HardDrive className="h-3 w-3 text-purple-600 dark:text-purple-400" />
                </div>
                <span className="text-xs font-medium text-purple-700 dark:text-purple-300">Storage</span>
              </div>
              <div className="text-right flex items-center gap-3">
                <div className="text-xs text-purple-600 dark:text-purple-400">
                  {storageUsed}/{storageTotal} GB
                </div>
                <div className="text-lg font-bold text-purple-700 dark:text-purple-300">
                  {storagePercentage}%
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Show message if system stats are not available */}
      {!hasSystemStats && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
            System
          </h4>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            System stats not available
          </div>
        </div>
      )}
    </div>
  );
}

export default ServerStats; 
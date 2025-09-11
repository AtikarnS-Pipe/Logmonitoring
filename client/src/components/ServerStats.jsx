import { Play, Square, Cpu, MemoryStick, HardDrive } from "lucide-react";

function ServerStats({
  loading = false,
  statusSuccess = true,
  hasStats = true,
  displayData = {},
}) {
  // props มาจาก ServerList.jsx

  // Early states (offline / failed)
  if (!statusSuccess) {
    return (
      <div className="text-xs text-red-500 dark:text-gray-400 transition-opacity duration-300 ease-in-out">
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

  // ค่่าเริ่มต้นของข้อมูล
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

  const Progress = ({ value }) => (
    <div className="w-full h-1.5 rounded-full bg-gray-300 overflow-hidden">
      <div
        className="h-full rounded-full bg-blue-500 transition-[width] duration-300"
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  );

  return (
    <div className="flex gap-6 items-start w-full">
      {/* Containers Section */}
      <div className="flex-shrink-0">
        {/* <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
          Container
        </h4>
        <div className="grid grid-cols-2 gap-3 w-full">
          {/* Running Containers */}
          <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1 bg-green-100 dark:bg-green-800 rounded-full">
                <Play className="h-3 w-3 text-green-600 dark:text-green-400" />
              </div>
              <span className="text-xs font-medium text-green-700 dark:text-green-300">
                Running
              </span>
            </div>
            <div className="text-2xl font-bold text-green-700 dark:text-green-300">
              {runningContainers}
            </div>
          </div>

          {/* Exited Containers */}
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1 bg-red-100 dark:bg-red-800 rounded-full">
                <Square className="h-3 w-3 text-red-600 dark:text-red-400" />
              </div>
              <span className="text-xs font-medium text-red-700 dark:text-red-300">
                Exited
              </span>
            </div>
            <div className="text-2xl font-bold text-red-700 dark:text-red-300">
              {exitedContainers}
            </div>
          </div>
        </div>
      </div>

      {/* System Resources - Inline with Container */}
      
      {hasSystemStats && (
        <div className="flex-1">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
            System
          </h4>
          <div className="bg-gray-50 dark:bg-gray-700/30 border border-gray-200 dark:border-gray-600 rounded-lg p-4 mb-0 w-full">
            <div className="grid grid-cols-3 gap-4 w-full">
              {/* CPU */}
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Cpu className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                    CPU
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">
                    {cpuCores} {cpuCores === 1 ? "core" : "cores"}
                  </div>
                  <div className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {cpuUsage}%
                  </div>
                </div>
                <Progress value={cpuUsage} />
              </div>

              {/* RAM */}
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <MemoryStick className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                    RAM
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">
                    {memoryUsed}/{memoryTotal}GB
                  </div>
                  <div className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {memoryPercentage}%
                  </div>
                </div>
                <Progress value={memoryPercentage} />
              </div>

              {/* Storage */}
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <HardDrive className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                    Storage
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">
                    {storageUsed}/{storageTotal}GB
                  </div>
                  <div className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {storagePercentage}%
                  </div>
                </div>
                <Progress value={storagePercentage} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Show message if system stats are not available */}
      {!hasSystemStats && (
        <div className="text-center py-2">
          <div className="text-sm text-gray-500 dark:text-gray-400">
            System stats not available
          </div>
        </div>
      )}
    </div>
  );
}

export default ServerStats;

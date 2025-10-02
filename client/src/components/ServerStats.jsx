import { Play, Square, Cpu, MemoryStick, HardDrive } from "lucide-react";

function ServerStats({
  loading = false,
  statusSuccess = true,
  hasStats = true,
  displayData = {},
  forceHorizontal = false,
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

  // Show loading state while fetching data (only if no existing data)
  if (loading && !hasStats) {
    return (
      <div
        className={`${
          forceHorizontal ? "flex flex-col md:flex-row" : "flex flex-col"
        } gap-3 items-start w-full opacity-50`}
      >
        {/* Container Section Skeleton */}
        <div
          className={`flex-shrink-0 ${
            forceHorizontal ? "w-full md:w-auto" : "w-full"
          }`}
        >
          <h4 className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
            Container
          </h4>
          <div className="grid grid-cols-2 gap-3 w-full">
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-3 animate-pulse">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-4 w-4 bg-green-100 dark:bg-green-800 rounded-full"></div>
                <div className="h-3 w-12 bg-green-200 dark:bg-green-700 rounded"></div>
              </div>
              <div className="h-8 w-6 bg-green-200 dark:bg-green-700 rounded"></div>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg p-3 animate-pulse">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-4 w-4 bg-red-100 dark:bg-red-800 rounded-full"></div>
                <div className="h-3 w-10 bg-red-200 dark:bg-red-700 rounded"></div>
              </div>
              <div className="h-8 w-6 bg-red-200 dark:bg-red-700 rounded"></div>
            </div>
          </div>
        </div>

        {/* System Section Skeleton */}
        <div
          className={`flex-1 w-full ${
            forceHorizontal ? "mt-0" : "mt-3 sm:mt-0 2xl:mt-0"
          }`}
        >
          <h4 className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
            System
          </h4>
          <div className="bg-gray-50 dark:bg-gray-700/30 border border-gray-200 dark:border-gray-600 rounded-lg p-3 sm:p-4 mb-0 w-full animate-pulse">
            <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
              {/* CPU Skeleton */}
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <div className="h-3 w-3 bg-gray-300 dark:bg-gray-600 rounded"></div>
                  <div className="h-3 w-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                  <div className="h-3 w-10 bg-gray-300 dark:bg-gray-600 rounded order-2 sm:order-1"></div>
                  <div className="h-4 w-8 bg-gray-300 dark:bg-gray-600 rounded order-1 sm:order-2"></div>
                </div>
                <div className="w-full h-1.5 bg-gray-300 dark:bg-gray-600 rounded-full mt-1"></div>
              </div>

              {/* RAM Skeleton */}
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <div className="h-3 w-3 bg-gray-300 dark:bg-gray-600 rounded"></div>
                  <div className="h-3 w-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                  <div className="h-3 w-12 bg-gray-300 dark:bg-gray-600 rounded order-2 sm:order-1"></div>
                  <div className="h-4 w-8 bg-gray-300 dark:bg-gray-600 rounded order-1 sm:order-2"></div>
                </div>
                <div className="w-full h-1.5 bg-gray-300 dark:bg-gray-600 rounded-full mt-1"></div>
              </div>

              {/* Storage Skeleton */}
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <div className="h-3 w-3 bg-gray-300 dark:bg-gray-600 rounded"></div>
                  <div className="h-3 w-10 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                  <div className="h-3 w-12 bg-gray-300 dark:bg-gray-600 rounded order-2 sm:order-1"></div>
                  <div className="h-4 w-8 bg-gray-300 dark:bg-gray-600 rounded order-1 sm:order-2"></div>
                </div>
                <div className="w-full h-1.5 bg-gray-300 dark:bg-gray-600 rounded-full mt-1"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show error state only if we've tried loading and failed (and not currently loading)
  // if (!hasStats && !loading && statusSuccess) {
  //   return (
  //     <div className="text-xs text-amber-600 dark:text-amber-400 transition-opacity duration-300 ease-in-out">
  //       Loading server stats...
  //     </div>
  //   );
  // }

  // ค่่าเริ่มต้นของข้อมูล - รักษาข้อมูลเก่าไว้เมื่อ loading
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

  const Progress = ({ value }) => (
    <div className="w-full h-1.5 rounded-full bg-gray-300 overflow-hidden">
      <div
        className="h-full rounded-full bg-blue-500 transition-[width] duration-300"
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  );

  return (
    <div
      className={`${
        forceHorizontal ? "flex flex-col md:flex-row" : "flex flex-col"
      } gap-3 items-start w-full`}
    >
      {/* <div className={`flex gap-3 items-start w-full transition-opacity duration-1000 ${loading ? 'opacity-50' : 'opacity-100'}`}></div> Fade ตอนโหลดข้อมูล */}
      {/* Containers Section */}
      <div
        className={`flex-shrink-0 ${
          forceHorizontal ? "w-full md:w-auto" : "w-full"
        }`}
      >
        <h4 className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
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

      {/* System Resources - Always show */}
      <div
        className={`flex-1 w-full ${
          forceHorizontal ? "mt-0" : "mt-3 sm:mt-0 2xl:mt-0"
        }`}
      >
        <h4 className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
          System
        </h4>
        <div className="bg-gray-50 dark:bg-gray-700/30 border border-gray-200 dark:border-gray-600 rounded-lg p-3 sm:p-4 mb-0 w-full">
          <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
            {/* CPU */}
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Cpu className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                  CPU
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                <div className="text-[10px] text-gray-500 dark:text-gray-400 order-2 sm:order-1">
                  {cpuCores} {cpuCores === 1 ? "core" : "cores"}
                </div>
                <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 order-1 sm:order-2">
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
              <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                <div className="text-[10px] text-gray-500 dark:text-gray-400 order-2 sm:order-1">
                  {memoryUsed}/{memoryTotal}GB
                </div>
                <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 order-1 sm:order-2">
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
              <div className="flex flex-col sm:flex-row items-center justify-center gap-1">
                <div className="text-[10px] text-gray-500 dark:text-gray-400 order-2 sm:order-1">
                  {storageUsed}/{storageTotal}GB
                </div>
                <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 order-1 sm:order-2">
                  {storagePercentage}%
                </div>
              </div>
              <Progress value={storagePercentage} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ServerStats;

import { Server, Wifi, WifiOff } from "lucide-react";

function ServerSummaryCards({ totalServers, onlineServers, offlineServers }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
      {/* Total Servers Card */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">
              Total servers
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mt-1 sm:mt-2">
              {totalServers}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Registered in system
            </p>
          </div>
          <div className="p-2 sm:p-3 bg-gray-100 dark:bg-gray-700 rounded-lg">
            <Server className="h-5 w-5 sm:h-6 sm:w-6 text-gray-600 dark:text-gray-400" />
          </div>
        </div>
      </div>

      {/* Online Servers Card */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">
              Online
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-green-600 dark:text-green-400 mt-1 sm:mt-2">
              {onlineServers}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Currently active
            </p>
          </div>
          <div className="p-2 sm:p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
            <Wifi className="h-5 w-5 sm:h-6 sm:w-6 text-green-600 dark:text-green-400" />
          </div>
        </div>
      </div>

      {/* Offline Servers Card */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-200 dark:border-gray-700 sm:col-span-2 lg:col-span-1">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">
              Offline
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-red-600 dark:text-red-400 mt-1 sm:mt-2">
              {offlineServers}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Need attention
            </p>
          </div>
          <div className="p-2 sm:p-3 bg-red-100 dark:bg-red-900/30 rounded-lg">
            <WifiOff className="h-5 w-5 sm:h-6 sm:w-6 text-red-600 dark:text-red-400" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ServerSummaryCards;

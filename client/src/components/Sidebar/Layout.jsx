import Sidebar from "./Sidebar";

export default function Layout({ children, currentView, setCurrentView, darkMode, toggleDarkMode, breadcrumbs }) {
  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <Sidebar currentView={currentView} setCurrentView={setCurrentView} />

      {/* Main */}
      <div className="flex flex-col flex-1">
        {/* Header */}
        <header className="bg-white dark:bg-gray-800 shadow-lg border-b border-gray-200 dark:border-gray-700 transition-colors duration-300">
          <div className="mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div className="flex items-center cursor-pointer" onClick={() => setCurrentView('servers')}>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Logs Monitor</h1>
                <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-300 ml-4 mt-1">
                  {breadcrumbs.map((breadcrumb, index) => (
                    <span
                      key={index}
                      className={breadcrumb.active ? 'text-blue-600 dark:text-blue-400 font-medium' : ''}
                    >
                      {index > 0 && '→ '}
                      {breadcrumb.name}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={toggleDarkMode}
                className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
              >
                {darkMode ? '🌞' : '🌙'}
              </button>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 pb-4 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

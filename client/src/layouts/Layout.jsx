import React, { useState, useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Monitor,
  Container,
  Activity,
  Moon,
  Sun,
  Server,
  User,
  LogIn,
  PanelRight,
  LogOut,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

function Layout() {
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileDropdownOpen, setMobileDropdownOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const mobileDropdownRef = useRef(null);

  useEffect(() => {
    // Load dark mode preference
    const savedDarkMode = localStorage.getItem("darkMode") === "true";
    setDarkMode(savedDarkMode);
    if (savedDarkMode) {
      document.documentElement.classList.add("dark");
    }

    // Load sidebar collapse preference
    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setSidebarCollapsed(savedCollapsed);

    // Update time every second
    const timeInterval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    // Close dropdown when clicking outside
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (
        mobileDropdownRef.current &&
        !mobileDropdownRef.current.contains(event.target)
      ) {
        setMobileDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      clearInterval(timeInterval);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    localStorage.setItem("darkMode", newDarkMode.toString());

    if (newDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const toggleSidebar = () => {
    const newCollapsed = !sidebarCollapsed;
    setSidebarCollapsed(newCollapsed);
    localStorage.setItem("sidebarCollapsed", newCollapsed.toString());
  };

  const handleLogout = () => {
    // Clear all stored data
    localStorage.removeItem("token");
    localStorage.removeItem("selectedServer");
    localStorage.removeItem("selectedContainer");
    localStorage.removeItem("darkMode");
    // Reset dark mode
    document.documentElement.classList.remove("dark");

    // Navigate to login page
    navigate("/");
  };

  const getBreadcrumbs = () => {
    const selectedServer = JSON.parse(
      localStorage.getItem("selectedServer") || "null"
    );
    const selectedContainer = JSON.parse(
      localStorage.getItem("selectedContainer") || "null"
    );

    let breadcrumbs = [];

    // Login Status breadcrumbs - เริ่มต้นที่ Login Status
    if (location.pathname.startsWith("/dashboard/loginstatus")) {
      breadcrumbs = [
        {
          name: "Login Status",
          active: location.pathname === "/dashboard/loginstatus",
        },
      ];

      // If on login log page
      if (location.pathname.includes("/loginlog")) {
        breadcrumbs.push({
          name: "Login Logs",
          active: location.pathname.includes("/loginlog"),
        });
      }
    }
    // Server management breadcrumbs
    else if (location.pathname === "/" || location.pathname === "/dashboard") {
      breadcrumbs = [{ name: "Servers", active: true }];
    }
    // Containers and Monitoring breadcrumbs - เริ่มต้นที่ Servers
    else if (
      location.pathname.includes("/containers") ||
      location.pathname.includes("/monitoring")
    ) {
      breadcrumbs = [
        {
          name: "Servers",
          active: false,
          path: "/dashboard",
        },
      ];
    }
    // Default dashboard breadcrumbs
    else {
      breadcrumbs = [
        { name: "Dashboard", active: location.pathname === "/dashboard" },
      ];
    }

    // เพิ่ม Server breadcrumb เมื่ออยู่ในหน้า containers หรือ monitoring
    if (
      selectedServer &&
      (location.pathname.includes("/containers") ||
        location.pathname.includes("/monitoring"))
    ) {
      breadcrumbs.push({
        name: selectedServer.name,
        active:
          location.pathname === `/dashboard/containers/${selectedServer.id}`,
        path: `/dashboard/containers/${selectedServer.id}`,
      });
    }

    // เพิ่ม Container breadcrumb เมื่ออยู่ในหน้า monitoring
    if (selectedContainer && location.pathname.includes("/monitoring")) {
      breadcrumbs.push({
        name: selectedContainer.name,
        active:
          location.pathname === `/dashboard/monitoring/${selectedContainer.id}`,
        path: `/dashboard/monitoring/${selectedContainer.id}`,
      });
    }

    return breadcrumbs;
  };

  const isActive = (path) => {
    if (path === "/" || path === "/dashboard") {
      return (
        location.pathname === "/" ||
        location.pathname === "/dashboard" ||
        location.pathname.startsWith("/dashboard/containers") ||
        location.pathname.startsWith("/dashboard/monitoring")
      );
    }
    return location.pathname.startsWith(path);
  };

  const selectedServer = JSON.parse(
    localStorage.getItem("selectedServer") || "null"
  );
  const selectedContainer = JSON.parse(
    localStorage.getItem("selectedContainer") || "null"
  );

  return (
    <div className="min-h-screen h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300 flex">
      {/* Sidebar - Hidden on mobile */}
      <div
        className={`${
          sidebarCollapsed ? "w-16" : "w-64"
        } bg-white dark:bg-gray-800 shadow-lg border-r border-gray-200 dark:border-gray-700 flex-col transition-all duration-300 hidden md:flex`}
      >
        {/* Sidebar Header */}
        <div
          className={`${
            sidebarCollapsed ? "p-4" : "p-6"
          } border-b border-gray-200 dark:border-gray-700`}
        >
          <div
            className={`flex items-center cursor-pointer ${
              sidebarCollapsed ? "justify-center" : ""
            }`}
            onClick={() => navigate("/dashboard")}
          >
            <Activity className="h-8 w-8 text-white dark:text-white bg-blue-600 rounded-md p-1" />
            {!sidebarCollapsed && (
              <div className="ml-3">
                <h1 className="text-lg font-bold text-gray-900 dark:text-white">
                  LogMonitoring
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Pro dashboard
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav
          className={`flex-1 ${sidebarCollapsed ? "p-3.5" : "p-3"} space-y-2`}
        >
          <button
            onClick={() => navigate("/dashboard")}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center px-1.5 py-2" : "px-3 py-2"
            } rounded-md text-sm font-medium transition-all duration-200 ${
              isActive("/dashboard")
                ? "bg-blue-600 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-700"
            }`}
            title={sidebarCollapsed ? "Servers" : ""}
          >
            <Server className="h-4 w-4" />
            {!sidebarCollapsed && <span className="ml-2">Servers</span>}
          </button>

          <button
            onClick={() => navigate("/dashboard/loginstatus")}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center px-1.5 py-2" : "px-3 py-2"
            } rounded-md text-sm font-medium transition-all duration-200 ${
              isActive("/dashboard/loginstatus")
                ? "bg-blue-600 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-700"
            }`}
            title={sidebarCollapsed ? "Login status" : ""}
          >
            <LogIn className="h-4 w-4" />
            {!sidebarCollapsed && <span className="ml-2">Login status</span>}
          </button>
        </nav>

        {/* Sidebar Footer */}
        <div
          className={`${
            sidebarCollapsed ? "p-2" : "p-4"
          } border-t border-gray-200 dark:border-gray-700`}
        >
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className={`w-full flex items-center ${
                sidebarCollapsed ? "justify-center" : "space-x-3"
              } p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200 ${
                dropdownOpen ? "bg-gray-100 dark:bg-gray-700" : ""
              }`}
            >
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                <User className="h-4 w-4 text-white" />
              </div>
              {!sidebarCollapsed && (
                <>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      Account
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Admin User
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 text-gray-500 dark:text-gray-400 transition-transform duration-200 ${
                      dropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </>
              )}
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div
                className={`absolute bottom-full mb-2 ${
                  sidebarCollapsed ? "left-0 w-auto" : "left-0 right-0"
                } bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 z-50`}
              >
                <button
                  onClick={handleLogout}
                  className={`w-full flex items-center ${
                    sidebarCollapsed 
                      ? "justify-center px-4 py-2" 
                      : "space-x-3 px-4 py-2"
                  } text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-200`}
                  title={sidebarCollapsed ? "Logout" : ""}
                >
                  <LogOut className="h-4 w-4" />
                  {!sidebarCollapsed && <span>Logout</span>}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Top Header */}
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 transition-colors duration-300">
          <div className="px-4 sm:px-6 py-4">
            <div className="flex justify-between items-center">
              {/* Left side - Collapse button and Breadcrumbs */}
              <div className="flex items-center space-x-2 sm:space-x-4 min-w-0 flex-1">
                {/* Collapse Toggle Button - Only on desktop */}
                <button
                  onClick={toggleSidebar}
                  className="hidden md:block p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
                  title={
                    sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
                  }
                >
                  {sidebarCollapsed ? (
                    <PanelRight className="h-4 w-4" />
                  ) : (
                    <PanelRight className="h-4 w-4" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <h2 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">
                    Log monitoring
                  </h2>
                  <div className="flex items-center space-x-1 sm:space-x-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-1">
                    {getBreadcrumbs().map((breadcrumb, index) => (
                      <React.Fragment key={index}>
                        {index > 0 && <span className="text-gray-400">→</span>}
                        {breadcrumb.active ? (
                          <span className="text-blue-600 dark:text-blue-400 font-medium">
                            {breadcrumb.name}
                          </span>
                        ) : (
                          <button
                            onClick={() => navigate(breadcrumb.path)}
                            className="text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors duration-200 cursor-pointer"
                          >
                            {breadcrumb.name}
                          </button>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dark Mode Toggle and Date */}
              <div className="flex items-center space-x-2 sm:space-x-4 flex-shrink-0">
                <button
                  onClick={toggleDarkMode}
                  className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
                  title={
                    darkMode ? "Switch to light mode" : "Switch to dark mode"
                  }
                >
                  {darkMode ? (
                    <Sun className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <Moon className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                </button>
                <div className="hidden sm:block w-[1px] h-[40px] bg-gray-300 dark:bg-gray-600"></div>
                <div className="hidden sm:block text-xs sm:text-sm text-gray-500 dark:text-gray-400 text-right">
                  <div>
                    {currentTime.toLocaleTimeString("en-GB", {
                      hour12: false,
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </div>
                  <div>
                    {currentTime.toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto bg-gray-50 dark:bg-gray-900 pb-16 md:pb-0">
          <div className="p-3 sm:p-6 max-w-full">
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        <div
          className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 md:hidden z-50 safe-area-inset-bottom shadow-lg"
          ref={mobileDropdownRef}
        >
          {/* Mobile Account Dropdown */}
          {mobileDropdownOpen && (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-3 px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-200 rounded-lg"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          )}

          <div className="grid grid-cols-3 h-16" ref={mobileDropdownRef}>
            <button
              onClick={() => navigate("/dashboard")}
              className={`flex flex-col items-center justify-center space-y-1 transition-all duration-200 relative ${
                isActive("/dashboard")
                  ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20"
                  : "text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 active:bg-gray-50 dark:active:bg-gray-700"
              }`}
            >
              <div className="relative">
                <Server className="h-5 w-5" />
                {/* Active indicator */}
                {isActive("/dashboard") && (
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full"></div>
                )}
              </div>
              <span className="text-xs font-medium">Servers</span>
            </button>

            <button
              onClick={() => navigate("/dashboard/loginstatus")}
              className={`flex flex-col items-center justify-center space-y-1 transition-all duration-200 relative ${
                location.pathname.startsWith("/dashboard/loginstatus")
                  ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20"
                  : "text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 active:bg-gray-50 dark:active:bg-gray-700"
              }`}
            >
              <div className="relative">
                <LogIn className="h-5 w-5" />
                {/* Active indicator */}
                {location.pathname.startsWith("/dashboard/loginstatus") && (
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full"></div>
                )}
              </div>
              <span className="text-xs font-medium">Login Status</span>
            </button>

            <button
              onClick={() => setMobileDropdownOpen(!mobileDropdownOpen)}
              className={`flex flex-col items-center justify-center space-y-1 transition-all duration-200 relative ${
                mobileDropdownOpen
                  ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20"
                  : "text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 active:bg-gray-50 dark:active:bg-gray-700"
              }`}
            >
              <div className="relative flex items-center">
                <User className="h-5 w-5" />
                {mobileDropdownOpen ? (
                  <ChevronUp className="h-3 w-3 ml-1" />
                ) : (
                  <ChevronDown className="h-3 w-3 ml-1" />
                )}
                {/* Active indicator */}
                {mobileDropdownOpen && (
                  <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full"></div>
                )}
              </div>
              <span className="text-xs font-medium">Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Layout;

import React, { useState, useEffect } from "react";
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
} from "lucide-react";

function Layout() {
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const location = useLocation();
  const navigate = useNavigate();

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

    return () => clearInterval(timeInterval);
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
          location.pathname === `/containers/${selectedServer.id}` ||
          location.pathname === `/dashboard/containers/${selectedServer.id}`,
        path: `/dashboard/containers/${selectedServer.id}`,
      });
    }

    // เพิ่ม Container breadcrumb เมื่ออยู่ในหน้า monitoring
    if (selectedContainer && location.pathname.includes("/monitoring")) {
      breadcrumbs.push({
        name: selectedContainer.name,
        active:
          location.pathname === `/monitoring/${selectedContainer.id}` ||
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
        location.pathname.startsWith("/containers") ||
        location.pathname.startsWith("/monitoring")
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
      {/* Sidebar */}
      <div
        className={`${
          sidebarCollapsed ? "w-16" : "w-64"
        } bg-white dark:bg-gray-800 shadow-lg border-r border-gray-200 dark:border-gray-700 flex flex-col transition-all duration-300`}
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
          <div
            className={`flex items-center ${
              sidebarCollapsed ? "justify-center" : "space-x-3"
            }`}
          >
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
              <User className="h-4 w-4 text-white" />
            </div>
            {!sidebarCollapsed && (
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  Account
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Admin User
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Top Header */}
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 transition-colors duration-300">
          <div className="px-6 py-4">
            <div className="flex justify-between items-center">
              {/* Left side - Collapse button and Breadcrumbs */}
              <div className="flex items-center space-x-4">
                {/* Collapse Toggle Button */}
                <button
                  onClick={toggleSidebar}
                  className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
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

                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Log monitoring
                  </h2>
                  <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-300 mt-1">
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
              <div className="flex items-center space-x-4">
                <button
                  onClick={toggleDarkMode}
                  className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
                  title={
                    darkMode ? "Switch to light mode" : "Switch to dark mode"
                  }
                >
                  {darkMode ? (
                    <Sun className="h-5 w-5" />
                  ) : (
                    <Moon className="h-5 w-5" />
                  )}
                </button>
                <div className="w-[1px] h-[40px] bg-gray-300 dark:bg-gray-600"></div>
                <div className="text-sm text-gray-500 dark:text-gray-400 text-right">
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
        <main className="flex-1 overflow-auto bg-gray-50 dark:bg-gray-900">
          <div className="p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default Layout;

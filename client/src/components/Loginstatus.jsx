import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import ServerSummaryCards from "./ServerSummaryCards.jsx";
import {
  Search,
  Plus,
  ExternalLink,
  Copy,
  CheckCircle,
  XCircle,
  Clock,
  SquarePen,      // Call delete API - ใช้ endpoint สำหรับ login servers  
  Trash2,
} from "lucide-react";

const Loginstatus = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const eventSourceRef = useRef(null);
  const isMountedRef = useRef(true);
  const [servers, setServers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [statusPopup, setStatusPopup] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [message, setMessage] = useState("");
  const [serverToDelete, setServerToDelete] = useState(null);
  const [eventSource, setEventSource] = useState(null);
  const [showAddProjectModal, setShowAddProjectModal] = useState(false);
  const [showEditProject, setShowEditProject] = useState(false);
  const [projectForm, setProjectForm] = useState({
    projectName: "",
    url: "",
    tagEmail: "",
    tagPassword: 'input[name="password"]',
    tagSubmit: "",
    username: "",
    password: "",
    expectedSuccessMessage: "",
  });
  const [emailDropdownOpen, setEmailDropdownOpen] = useState(false);
  const [emailInputType, setEmailInputType] = useState(""); // 'email' หรือ 'username'

  const [stats, setStats] = useState({
    total: 0,
    normal: 0,
    failed: 0,
  });

  // Helper function to format timestamp
  const formatLastCheck = (timestamp, serverStatus) => {
    try {
      // Check if timestamp is valid
      if (!timestamp || timestamp === null || timestamp === undefined) {
        console.log(
          "Invalid timestamp, returning appropriate message based on status"
        );
        // Return different messages based on server status
        if (serverStatus === "failed" || serverStatus === "error") {
          return "Never checked";
        }
        return "Not available";
      }

      const now = new Date();
      const lastCheck = new Date(timestamp);

      console.log("Parsed date:", lastCheck);
      console.log("Is valid date?", !isNaN(lastCheck.getTime()));

      // Check if date is valid
      if (isNaN(lastCheck.getTime())) {
        console.log(
          "Invalid date, returning appropriate message based on status"
        );
        if (serverStatus === "failed" || serverStatus === "error") {
          return "Never checked";
        }
        return "Not available";
      }

      const diffMs = now - lastCheck;
      const diffMinutes = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      console.log("Time difference (minutes):", diffMinutes);

      if (diffMinutes < 1) return "Just now";
      if (diffMinutes < 60)
        return `${diffMinutes} minute${diffMinutes > 1 ? "s" : ""} ago`;
      if (diffHours < 24)
        return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
      if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;

      return lastCheck.toLocaleDateString();
    } catch (error) {
      console.error("Error in formatLastCheck:", error);
      return "Not available";
    }
  };

  // Helper function to handle SSE data
  const handleSSEData = (rawData) => {
    console.log("=== handleSSEData Function ===");
    console.log("Raw data received:", rawData);
    console.log("Raw data type:", typeof rawData);
    console.log("Raw data length:", rawData?.length);
    
    try {
      const data = JSON.parse(rawData);
      console.log("Parsed JSON data:", data);
      console.log("Data structure:", {
        hasData: !!data.data,
        dataType: typeof data.data,
        isArray: Array.isArray(data.data),
        dataLength: data.data?.length,
        dataKeys: data.data ? Object.keys(data.data) : null
      });

      // Transform backend data to component format
      if (data.data && Array.isArray(data.data)) {
        console.log("Processing server data array:", data.data);
        
        const transformedServers = data.data.map((server, index) => {
          console.log(`Processing server ${index}:`, server);
          
          const serverStatus =
            server.lastStatus === "success" ? "online" : "error";

          const transformedServer = {
            id: server.id,
            name: server.name,
            url: server.login_test_url,
            status: serverStatus,
            authenticated: server.lastStatus === "success",
            lastCheck: formatLastCheck(server.lastUpdatedAt, serverStatus),
            message:
              server.lastStatus === "success"
                ? "Authentication successful. Click to view logs."
                : "Authentication failed. Click to view error logs.",
          };
          
          console.log(`Transformed server ${index}:`, transformedServer);
          return transformedServer;
        });

        console.log("All transformed servers:", transformedServers);
        setServers(transformedServers);

        // Calculate stats from transformed data
        const total = transformedServers.length;
        const normal = transformedServers.filter(
          (s) => s.authenticated
        ).length;
        const failed = total - normal;

        const statsData = {
          total,
          normal,
          failed,
        };
        
        console.log("Calculated stats:", statsData);
        setStats(statsData);
      } else {
        console.log("Data format not recognized - no data.data array found");
        console.log("Data structure received:", Object.keys(data));
      }
    } catch (error) {
      console.error("Error parsing SSE data:", error);
      console.error("Raw data that failed to parse:", rawData);
    }
  };

  // SSE connection to backend
  const connectSSE = () => {
    try {
      // Check if component is still mounted
      if (!isMountedRef.current) {
        console.log("Component unmounted, skipping SSE connection");
        return;
      }

      // ปิด connection เก่าก่อน (ถ้ามี) - ใช้ disconnectSSE function
      const currentEventSource = eventSourceRef.current || eventSource;
      if (currentEventSource) {
        console.log("Closing existing SSE connection before creating new one");
        disconnectSSE();
        // Wait a bit to ensure cleanup is complete
        setTimeout(() => {
          if (isMountedRef.current) {
            createNewConnection();
          }
        }, 100);
        return;
      }

      createNewConnection();
    } catch (error) {
      console.error("Failed to create SSE connection:", error);
      setIsConnected(false);
    }
  };

  // Separate function to create new connection
  const createNewConnection = () => {
    try {
      // Check if component is still mounted
      if (!isMountedRef.current) {
        console.log("Component unmounted, skipping SSE connection creation");
        return;
      }

      console.log("Creating new SSE connection...");
      const source = new EventSource("/backapi/login/sse");

      source.onopen = () => {
        if (!isMountedRef.current) {
          console.log("Component unmounted during connection, closing...");
          source.close();
          return;
        }
        console.log("=== SSE Connection Opened ===");
        console.log("SSE connection opened successfully");
        console.log("Connection timestamp:", new Date().toISOString());
        setIsConnected(true);
      };

      source.onmessage = (event) => {
        if (!isMountedRef.current) {
          console.log("Component unmounted, ignoring SSE message");
          return;
        }
        console.log("=== SSE Default Message Event ===");
        console.log("Default message event received:", event.data);
        handleSSEData(event.data);
      };

      source.onerror = (error) => {
        console.error("=== SSE Connection Error ===");
        console.error("SSE connection error:", error);
        console.error("Error timestamp:", new Date().toISOString());
        console.log("SSE readyState:", source.readyState);
        setIsConnected(false);

        // Only reconnect if component is still mounted
        if (isMountedRef.current && eventSourceRef.current) {
          setTimeout(() => {
            if (isMountedRef.current) {
              console.log("=== SSE Reconnection Attempt ===");
              console.log("Attempting to reconnect SSE after 5 seconds...");
              connectSSE();
            }
          }, 5000);
        }
      };

      // Listen for LoginList event (the actual event from backend)
      const loginListHandler = (event) => {
        if (!isMountedRef.current) {
          console.log("Component unmounted, ignoring LoginList event");
          return;
        }
        console.log("=== SSE 'LoginList' Event ===");
        console.log("LoginList event received:", event.data);
        handleSSEData(event.data);
      };

      source.addEventListener("LoginList", loginListHandler);

      // Store in both ref and state
      eventSourceRef.current = source;
      setEventSource(source);
      console.log("SSE Connection setup completed at:", new Date().toISOString());
    } catch (error) {
      console.error("Failed to create new SSE connection:", error);
      setIsConnected(false);
    }
  };

  // Cleanup SSE connection
  const disconnectSSE = () => {
    console.log("disconnectSSE called at:", new Date().toISOString());
    
    // Check both state and ref
    const currentEventSource = eventSourceRef.current || eventSource;
    
    if (currentEventSource) {
      console.log("Closing existing SSE connection...");
      console.log("EventSource readyState before close:", currentEventSource.readyState);
      
      try {
        // Remove all event listeners before closing
        currentEventSource.onopen = null;
        currentEventSource.onmessage = null;
        currentEventSource.onerror = null;
        
        // Remove custom event listeners
        currentEventSource.removeEventListener("LoginList", handleSSEData);
        
        // Close the connection
        currentEventSource.close();
        console.log("EventSource readyState after close:", currentEventSource.readyState);
        
        // Force cleanup by setting to null immediately
        eventSourceRef.current = null;
        setEventSource(null);
        setIsConnected(false);
        
        console.log("SSE connection closed successfully");
      } catch (error) {
        console.error("Error while closing SSE connection:", error);
        // Force cleanup even if error occurs
        eventSourceRef.current = null;
        setEventSource(null);
        setIsConnected(false);
      }
    } else {
      console.log("No SSE connection to close");
    }
  };

  // Initialize SSE connection and setup cleanup
  useEffect(() => {
    console.log("Component mounted, connecting SSE...");
    isMountedRef.current = true;
    connectSSE();

    // Cleanup function - ทำงานเมื่อ component unmount
    return () => {
      console.log("Component unmounting, cleaning up SSE...");
      isMountedRef.current = false;
      disconnectSSE();
    };
  }, []); // Empty dependency array - run only on mount/unmount

  // Monitor location changes and cleanup SSE when leaving this route
  useEffect(() => {
    console.log("Location changed to:", location.pathname);
    
    // If we're not on the loginstatus page anymore, cleanup SSE
    if (location.pathname !== '/dashboard/loginstatus' && !location.pathname.startsWith('/dashboard/loginstatus/')) {
      console.log("Left loginstatus page, cleaning up SSE connection...");
      isMountedRef.current = false; // Mark as unmounted when leaving page
      disconnectSSE();
    } else if ((location.pathname === '/dashboard/loginstatus' || location.pathname.startsWith('/dashboard/loginstatus/')) && !eventSourceRef.current && !eventSource) {
      // If we're back on loginstatus page and no connection exists, reconnect
      console.log("Back on loginstatus page, reconnecting SSE...");
      isMountedRef.current = true; // Mark as mounted when back on page
      connectSSE();
    }
  }, [location.pathname]); // Run when pathname changes

  // Additional cleanup mechanisms
  useEffect(() => {
    // Cleanup on page unload
    const handleBeforeUnload = () => {
      console.log("Page unloading, cleaning up SSE...");
      isMountedRef.current = false;
      disconnectSSE();
    };

    // Cleanup on page visibility change (when user switches tabs)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        console.log("Page hidden, cleaning up SSE...");
        isMountedRef.current = false;
        disconnectSSE();
      } else if (!document.hidden && (location.pathname === '/dashboard/loginstatus' || location.pathname.startsWith('/dashboard/loginstatus/'))) {
        console.log("Page visible again on loginstatus, reconnecting SSE...");
        isMountedRef.current = true;
        setTimeout(() => {
          if (isMountedRef.current) {
            connectSSE();
          }
        }, 1000); // Small delay to ensure proper cleanup
      }
    };

    // Force cleanup on navigation (for cases where React Router doesn't unmount properly)
    const handlePopState = () => {
      console.log("Navigation detected, checking if should cleanup SSE...");
      if (location.pathname !== '/dashboard/loginstatus' && !location.pathname.startsWith('/dashboard/loginstatus/')) {
        console.log("Navigated away from loginstatus, force cleanup SSE...");
        isMountedRef.current = false;
        disconnectSSE();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [location.pathname]);

  const handleServerClick = (server) => {
    // Clean up SSE connection before navigation
    console.log("Navigating to loginlog, cleaning up SSE connection...");
    disconnectSSE();
    
    // Allow navigation for both authenticated and failed servers to view logs
    navigate("/dashboard/loginstatus/loginlog", {
      state: {
        projectId: server.id,
        serverName: server.name,
        serverUrl: server.url, // เพิ่ม URL ไปด้วย
        serverStatus: server.authenticated ? "success" : "failed",
      },
    });
  };

  const handleDeleteDecision = (server, e) => {
    e.stopPropagation(); // ป้องกันไม่ให้กดไปที่ card
    setServerToDelete(server);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    if (!serverToDelete) return;

    try {
      // Get access token
      let accessToken = localStorage.getItem("accessToken") || localStorage.getItem("token");
      
      if (!accessToken) {
        console.warn("No access token found");
        accessToken = "dummy-token-for-testing";
      }


      // Call delete API - ใช้ endpoint สำหรับ login servers
      const response = await axios.delete(`/backapi/login/${serverToDelete.id}`, {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,
        },
      });

      console.log("Delete response:", response.data);

      if (response.data.success) {
        console.log("Server deleted successfully");
        setMessage("Server Deleted Successfully");
        setStatusPopup("success");
        setServers(prevServers => prevServers.filter(s => s.id !== serverToDelete.id));
      } else {
        console.error("Failed to delete server:", response.data.message);
        setMessage("Failed to Delete Server");
        setStatusPopup("error");
      }
    } catch (error) {
      console.error("Error deleting server:", error);
      console.error("Error response:", error.response?.data);
      console.error("Error status:", error.response?.status);
      setMessage("Error Deleting Server");
      setStatusPopup("error");
    } finally {
      setShowDeleteConfirm(false);
      setServerToDelete(null);
      setTimeout(() => {
        setStatusPopup(null);
        setMessage("");
      }, 3000);
    }
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
    setServerToDelete(null);
  };

  const handleAddProject = () => {
    setShowAddProjectModal(true);
  };

  const handleEditProject = (server) => {
    // Set the form data with the server's current data
    setProjectForm({
      projectName: server.name || "",
      url: server.url || "",
      tagEmail: "", // These would need to come from server data if stored
      tagPassword: 'input[name="password"]', // Set default password tag
      tagSubmit: "",
      username: "",
      password: "",
      expectedSuccessMessage: "",
    });
    setServerToDelete(server); // Reuse this to store the server being edited
    setShowEditProject(true);
  };

  const handleCloseEditModal = () => {
    setShowEditProject(false);
    setServerToDelete(null);
    setProjectForm({
      projectName: "",
      url: "",
      tagEmail: "",
      tagPassword: 'input[name="password"]',
      tagSubmit: "",
      username: "",
      password: "",
      expectedSuccessMessage: "",
    });
    setEmailDropdownOpen(false);
    setEmailInputType("");
  };

  const handleCloseModal = () => {
    setShowAddProjectModal(false);
    setProjectForm({
      projectName: "",
      url: "",
      tagEmail: "",
      tagPassword: 'input[name="password"]',
      tagSubmit: "",
      username: "",
      password: "",
      expectedSuccessMessage: "",
    });
    setEmailDropdownOpen(false);
    setEmailInputType("");
  };

  const handleFormChange = (field, value) => {
    setProjectForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleEmailChange = (value) => {
    setProjectForm((prev) => ({
      ...prev,
      tagEmail: value,
    }));

    // Auto-detect input type based on value
    if (value.includes("@")) {
      setEmailInputType("email");
      setEmailDropdownOpen(false);
    } else if (value.length > 0) {
      setEmailDropdownOpen(true);
    } else {
      setEmailDropdownOpen(false);
      setEmailInputType("");
    }
  };

  const selectEmailType = (type) => {
    setEmailInputType(type);
    setEmailDropdownOpen(false);

    // Update the field name based on selection
    if (type === "email") {
      setProjectForm((prev) => ({
        ...prev,
        tagEmail: 'input[name="email"]',
      }));
    } else if (type === "username") {
      setProjectForm((prev) => ({
        ...prev,
        tagEmail: 'input[name="username"]',
      }));
    }
  };

  const handleConfirmProject = async () => {
    try {
      console.log("Form data before sending:", projectForm); // Debug log
      
      // Map frontend form data to backend expected format
      const projectData = {
        server_login_name: projectForm.projectName,
        login_test_url: projectForm.url,
        local_login: {
          tag_user: projectForm.tagEmail,
          username: projectForm.username,
          tag_pass: projectForm.tagPassword,
          password: projectForm.password,
          submit: projectForm.tagSubmit ? `button:has-text('${projectForm.tagSubmit}') || input[type="submit"]` : '',
        },
        assertAfterLogin: projectForm.expectedSuccessMessage,
      };

      console.log("Project data to send:", projectData); // Debug log

      // Get access token from localStorage
      let accessToken =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      console.log("Access token from localStorage:", accessToken);

      // Temporary: Create a dummy token for testing if none exists
      if (!accessToken) {
        console.warn("No access token found, creating dummy token for testing");
        accessToken = "dummy-token-for-testing";
        // Optionally redirect to login or show error in production
        // return;
      }

      // Send data to backend using axios
      const response = await axios.post("/backapi/login/", projectData, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (response.data.success) {
        console.log("Project created successfully:", response.data.data);
        setMessage("Project Created Successfully");
        setStatusPopup("success");
        handleCloseModal();
        setTimeout(() => {
          setStatusPopup(null);
          setMessage("");
        }, 3000);
      } else {
        console.error("Failed to create project:", response.data.message);
        setMessage("Failed to Create Project");
        setStatusPopup("error");
        setTimeout(() => {
          setStatusPopup(null);
          setMessage("");
        }, 3000);
      }
    } catch (error) {
      console.error(
        "Error creating project:",
        error.response?.data || error.message
      );

      if (error.response?.status === 401) {
        console.error(
          "Authentication failed - token may be invalid or expired"
        );
        setMessage("Authentication Failed");
        localStorage.removeItem("accessToken");
      } else if (error.response?.status === 403) {
        console.error("Access forbidden - insufficient permissions");
        setMessage("Access Forbidden");
      } else {
        setMessage("Error Creating Project");
      }

      setStatusPopup("error");
      setTimeout(() => {
        setStatusPopup(null);
        setMessage("");
      }, 3000);
    }
  };

  const handleConfirmEditProject = async () => {
    if (!serverToDelete) return; // serverToDelete is reused as the server being edited

    try {
      console.log("Edit form data:", projectForm); // Debug log
      
      // Map frontend form data to backend expected format
      const projectData = {
        update_data: {
          id: serverToDelete.id, // Change serverId to id (backend expects 'id')
          server_login_name: projectForm.projectName,
          login_test_url: projectForm.url,
          local_login: {
            tag_user: projectForm.tagEmail,
            username: projectForm.username,
            tag_pass: projectForm.tagPassword,
            password: projectForm.password,
            submit: projectForm.tagSubmit ? `button:has-text('${projectForm.tagSubmit}') || input[type="submit"]` : '',
          },
          assertAfterLogin: projectForm.expectedSuccessMessage,
        }
      };

      console.log("Sending edit data to backend:", projectData); // Debug log

      // Get access token from localStorage
      let accessToken =
        localStorage.getItem("accessToken") || localStorage.getItem("token");

      if (!accessToken) {
        console.warn("No access token found");
        accessToken = "dummy-token-for-testing";
      }

      // Send PUT request to update the project - use root endpoint since ID is in body
      const response = await axios.put(`/backapi/login/`, projectData, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (response.data.success) {
        console.log("Project updated successfully:", response.data.data);
        setMessage("Project Updated Successfully");
        setStatusPopup("success");
        handleCloseEditModal();
        setTimeout(() => {
          setStatusPopup(null);
          setMessage("");
        }, 3000);
      } else {
        console.error("Failed to update project:", response.data.message);
        setMessage("Failed to Update Project");
        setStatusPopup("error");
        setTimeout(() => {
          setStatusPopup(null);
          setMessage("");
        }, 3000);
      }
    } catch (error) {
      console.error(
        "Error updating project:",
        error.response?.data || error.message
      );

      if (error.response?.status === 401) {
        console.error(
          "Authentication failed - token may be invalid or expired"
        );
        setMessage("Authentication Failed");
        localStorage.removeItem("accessToken");
      } else if (error.response?.status === 403) {
        console.error("Access forbidden - insufficient permissions");
        setMessage("Access Forbidden");
      } else {
        setMessage("Error Updating Project");
      }

      setStatusPopup("error");
      setTimeout(() => {
        setStatusPopup(null);
        setMessage("");
      }, 3000);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        emailDropdownOpen &&
        !event.target.closest(".email-field-container")
      ) {
        setEmailDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [emailDropdownOpen]);

  const filteredServers = servers.filter((server) => {
    const matchesSearch =
      server.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      server.url.toLowerCase().includes(searchTerm.toLowerCase());

    if (activeFilter === "online")
      return matchesSearch && server.status === "online";
    if (activeFilter === "offline")
      return matchesSearch && server.status !== "online";
    return matchesSearch;
  });

  // Calculate server counts
  const totalServers = filteredServers.length;
  const onlineServers = filteredServers.filter(
    (server) => server.status === "online" && server.authenticated
  ).length;
  const offlineServers = totalServers - onlineServers;

  const getStatusIcon = (status, authenticated) => {
    if (status === "online" && authenticated) {
      return <CheckCircle className="w-6 h-6 text-green-500" />;
    }
    return <XCircle className="w-6 h-6 text-red-500" />;
  };

  const getStatusColor = (status, authenticated) => {
    if (status === "online" && authenticated) {
      return "border-green-200 bg-green-50";
    }
    return "border-red-200 bg-red-50";
  };

  const getMessageColor = (status, authenticated) => {
    if (status === "online" && authenticated) {
      return "text-green-700 bg-green-100";
    }
    return "text-red-700 bg-red-100";
  };

  return (
    <div>
      {/* Add Project Modal */}
      {showAddProjectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="p-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Add New Project
              </h2>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Track user login activities and authentication status.
              </p>

              <div className="space-y-4">
                {/* Project Name */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Project Name
                  </label>
                  <input
                    type="text"
                    value={projectForm.projectName}
                    onChange={(e) =>
                      handleFormChange("projectName", e.target.value)
                    }
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="VDI"
                  />
                </div>

                {/* URL */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    URL
                  </label>
                  <input
                    type="url"
                    value={projectForm.url}
                    onChange={(e) => handleFormChange("url", e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="https://example.com"
                  />
                </div>

                {/* Tag Email */}
                <div className="flex items-center relative email-field-container">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Tag Email
                  </label>
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={projectForm.tagEmail}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      onFocus={() => {
                        if (
                          projectForm.tagEmail.length > 0 &&
                          !projectForm.tagEmail.includes("@") &&
                          !emailInputType
                        ) {
                          setEmailDropdownOpen(true);
                        }
                      }}
                      className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                      placeholder={
                        emailInputType === "email"
                          ? 'input[name="email"]'
                          : emailInputType === "username"
                          ? 'input[name="username"]'
                          : "Start typing..."
                      }
                    />

                    {/* Dropdown */}
                    {emailDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-md shadow-lg z-10">
                        <button
                          type="button"
                          onClick={() => selectEmailType("email")}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-white flex items-center justify-between"
                        >
                          <span>Email Input</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            input[name="email"]
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectEmailType("username")}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-white flex items-center justify-between border-t border-gray-200 dark:border-gray-600"
                        >
                          <span>Username Input</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            input[name="username"]
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {/* Username */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Username
                  </label>
                  <input
                    type="text"
                    value={projectForm.username}
                    onChange={(e) =>
                      handleFormChange("username", e.target.value)
                    }
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="admin"
                  />
                </div>

                {/* Tag Password */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Tag Password
                  </label>

                  {/* แสดงเป็นข้อความ */}
                  <span className="flex-1 px-3 py-2 bg-gray-200 dark:bg-gray-700 rounded-md text-gray-900 dark:text-white">
                    input[name="password"]
                  </span>

                  {/* input hidden เอาไว้ส่งค่า */}
                  <input
                    type="hidden"
                    value={projectForm.tagPassword}
                    onChange={(e) =>
                      handleFormChange("tagPassword", e.target.value)
                    }
                  />
                </div>
                {/* Password */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Password
                  </label>
                  <input
                    type="password"
                    value={projectForm.password}
                    onChange={(e) =>
                      handleFormChange("password", e.target.value)
                    }
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="admin123"
                  />
                </div>

                {/* Tag Submit */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Submit
                  </label>
                  <input
                    type="text"
                    value={projectForm.tagSubmit}
                    onChange={(e) =>
                      handleFormChange("tagSubmit", e.target.value)
                    }
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. Login , Sign In"
                  />
                </div>

                {/* Expected Success Message */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Expected Success Message
                  </label>
                  <input
                    type="text"
                    value={projectForm.expectedSuccessMessage}
                    onChange={(e) =>
                      handleFormChange("expectedSuccessMessage", e.target.value)
                    }
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="Dashboard"
                  />
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmProject}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

        {showDeleteConfirm && serverToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-sm shadow-xl">
            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-100 dark:bg-red-900/30 rounded-full">
              <Trash2 className="w-6 h-6 text-red-600 dark:text-red-400" />
            </div>

            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2 text-center">
              Delete Server?
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 text-center">
              {`Are you sure you want to delete `}
              <strong>{serverToDelete.name}</strong>
              {` this server from the system?`}
            </p>

            <div className="flex justify-center space-x-3">
              <button
                onClick={handleCancelDelete}
                className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-gray-100 rounded-lg bg-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                Keep Server
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Project Modal */}
      {showEditProject && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Edit Project
              </h2>
              <button
                onClick={handleCloseEditModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Project Name */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Project Name
                </label>
                <input
                  type="text"
                  value={projectForm.projectName}
                  onChange={(e) =>
                    handleFormChange("projectName", e.target.value)
                  }
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  placeholder="My Project"
                />
              </div>

              {/* URL */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  URL
                </label>
                <input
                  type="url"
                  value={projectForm.url}
                  onChange={(e) => handleFormChange("url", e.target.value)}
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  placeholder="https://example.com/login"
                />
              </div>

              {/* Tag Email/Username */}
              <div className="flex items-center relative">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Tag Email/Username
                </label>
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={projectForm.tagEmail}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder='input[name="email"] or input[name="username"]'
                  />
                  {emailDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg z-10 mt-1">
                      <button
                        type="button"
                        onClick={() => selectEmailType("email")}
                        className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-900 dark:text-white"
                      >
                        input[name="email"]
                      </button>
                      <button
                        type="button"
                        onClick={() => selectEmailType("username")}
                        className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-900 dark:text-white"
                      >
                        input[name="username"]
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Username */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Username
                </label>
                <input
                  type="text"
                  value={projectForm.username}
                  onChange={(e) => handleFormChange("username", e.target.value)}
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  placeholder="admin"
                />
              </div>

              {/* Tag Password (Read-only display) */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Tag Password
                </label>
                <span className="flex-1 px-3 py-2 bg-gray-200 dark:bg-gray-700 rounded-md text-gray-900 dark:text-white">
                  input[name="password"]
                </span>
                <input
                  type="hidden"
                  value={projectForm.tagPassword}
                  onChange={(e) =>
                    handleFormChange("tagPassword", e.target.value)
                  }
                />
              </div>

              {/* Password */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Password
                </label>
                <input
                  type="password"
                  value={projectForm.password}
                  onChange={(e) =>
                    handleFormChange("password", e.target.value)
                  }
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  placeholder="admin123"
                />
              </div>

              {/* Tag Submit */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Submit
                </label>
                <input
                  type="text"
                  value={projectForm.tagSubmit}
                  onChange={(e) =>
                    handleFormChange("tagSubmit", e.target.value)
                  }
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Login , Sign In"
                />
              </div>

              {/* Expected Success Message */}
              <div className="flex items-center">
                <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Expected Success Message
                </label>
                <input
                  type="text"
                  value={projectForm.expectedSuccessMessage}
                  onChange={(e) =>
                    handleFormChange("expectedSuccessMessage", e.target.value)
                  }
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  placeholder="Dashboard"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={handleCloseEditModal}
                className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmEditProject}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                Update
              </button>
            </div>
          </div>
        </div>
      )}

      {statusPopup === "success" && (
        <div className="fixed top-6 right-6 z-[9999]">
          <div className="bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center space-x-2 animate-slide-in">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium">
              {message}
            </span>
          </div>
        </div>
      )}

      {statusPopup === "error" && (
        <div className="fixed top-6 right-6 z-[9999]">
          <div className="bg-red-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center space-x-2 animate-slide-in">
            <XCircle className="w-5 h-5" />
            <span className="font-medium">
              {message}
            </span>
          </div>
        </div>
      )}

      {/* Stats */}
      <ServerSummaryCards
        totalServers={totalServers}
        onlineServers={onlineServers}
        offlineServers={offlineServers}
      />

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search servers by name or IP..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setActiveFilter("all")}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeFilter === "all"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-600 border border-gray-300 hover:bg-gray-50"
            }`}
          >
            All
          </button>
          <button
            onClick={() => setActiveFilter("online")}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeFilter === "online"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-600 border border-gray-300 hover:bg-gray-50"
            }`}
          >
            Online
          </button>
          <button
            onClick={() => setActiveFilter("offline")}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeFilter === "offline"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-600 border border-gray-300 hover:bg-gray-50"
            }`}
          >
            Offline
          </button>
          <button
            onClick={handleAddProject}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        </div>
      </div>

      {/* Server Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredServers.map((server, index) => (
          <div
            key={`${server.id}-${index}`}
            onClick={() => handleServerClick(server)}
            className={`bg-white rounded-xl shadow-lg p-6 transition-all duration-200 cursor-pointer hover:shadow-lg hover:scale-[1.02] ${getStatusColor(
              server.status,
              server.authenticated
            )}`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                {getStatusIcon(server.status, server.authenticated)}
                <div>
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    {server.name}
                  </h3>
                  <p className="text-sm text-gray-600">{server.url}</p>
                </div>
              </div>

              <div className="flex">
                <button
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(server.url, "_blank");
                  }}
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
                <button
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEditProject(server);
                  }}
                  title="Edit project"
                >
                  <SquarePen className="w-4 h-4" />
                </button>
                <button
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                  onClick={(e) => handleDeleteDecision(server, e)}
                  title="Delete project"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-gray-500">
                <Clock className="w-4 h-4" />
                Last check: {server.lastCheck}
              </span>
            </div>

            <div
              className={`mt-3 px-3 py-2 rounded-lg text-sm font-medium ${getMessageColor(
                server.status,
                server.authenticated
              )}`}
            >
              {server.message}
            </div>
          </div>
        ))}
      </div>

      {filteredServers.length === 0 && (
        <div className="text-center py-12">
          <div className="text-gray-400 mb-4">
            <Search className="w-12 h-12 mx-auto" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No servers found
          </h3>
          <p className="text-gray-600">
            Try adjusting your search or filter criteria.
          </p>
        </div>
      )}
    </div>
  );
};

export default Loginstatus;

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
    tagPassword: "",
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

  // SSE connection to backend
  const connectSSE = () => {
    try {
      const source = new EventSource("/backapi/login/sse");

      source.onopen = () => {
        console.log("SSE connection opened");
        console.log("Waiting for messages...");
        console.log("EventSource readyState:", source.readyState);
        console.log("EventSource URL:", source.url);
        setIsConnected(true);
      };

      source.onmessage = (event) => {
        console.log("Raw SSE event received:", event);
        console.log("Event data:", event.data);
        console.log("Event type:", event.type);

        handleSSEData(event.data);
      };

      source.onerror = (error) => {
        console.error("SSE connection error:", error);
        console.log("SSE readyState:", source.readyState);
        setIsConnected(false);

        // Reconnect after 5 seconds
        setTimeout(() => {
          console.log("Attempting to reconnect SSE...");
          connectSSE();
        }, 5000);
      };

      // Listen for any other custom events
      source.addEventListener("data", (event) => {
        handleSSEData(event.data);
      });

      source.addEventListener("message", (event) => {
        handleSSEData(event.data);
      });

      source.addEventListener("login-status", (event) => {
        handleSSEData(event.data);
      });

      source.addEventListener("update", (event) => {
        handleSSEData(event.data);
      });

      // Listen for ALL events
      source.onopen = ((originalOnOpen) =>
        function (event) {
          originalOnOpen.call(this, event);
          // Add universal event listener
          const originalAddEventListener = source.addEventListener;
          source.addEventListener = function (type, listener, options) {
            console.log("EventSource: Adding listener for event type:", type);
            return originalAddEventListener.call(this, type, listener, options);
          };
        })(source.onopen);

      // Listen for LoginList event (the actual event from backend)
      source.addEventListener("LoginList", (event) => {
        handleSSEData(event.data);
      });

      // Debug: Log all events
      const eventTypes = [
        "message",
        "data",
        "login-status",
        "update",
        "ping",
        "heartbeat",
        "LoginList",
      ];
      eventTypes.forEach((eventType) => {
        source.addEventListener(eventType, (event) => {
          if (eventType !== "ping" && eventType !== "heartbeat") {
            handleSSEData(event.data);
          }
        });
      });

      // Helper function to handle SSE data
      const handleSSEData = (rawData) => {
        try {
          const data = JSON.parse(rawData);

          // Transform backend data to component format
          if (data.data && Array.isArray(data.data)) {
            const transformedServers = data.data.map((server) => {
              const serverStatus =
                server.lastStatus === "success" ? "online" : "error";

              return {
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
            });

            setServers(transformedServers);

            // Calculate stats from transformed data
            const total = transformedServers.length;
            const normal = transformedServers.filter(
              (s) => s.authenticated
            ).length;
            const failed = total - normal;

            setStats({
              total,
              normal,
              failed,
            });
          }
        } catch (error) {
          console.error("Error parsing SSE data:", error);
        }
      };

      setEventSource(source);
    } catch (error) {
      console.error("Failed to create SSE connection:", error);
      setIsConnected(false);
    }
  };

  // Cleanup SSE connection
  const disconnectSSE = () => {
    if (eventSource) {
      eventSource.close();
      setEventSource(null);
      setIsConnected(false);
    }
  };

  // Initialize SSE connection and setup cleanup
  useEffect(() => {
    // Try to connect to SSE first
    connectSSE();

    // Cleanup function
    return () => {
      disconnectSSE();
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectSSE();
    };
  }, [eventSource]);

  const handleServerClick = (server) => {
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
                    value='input[name="password"]'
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
                  value='input[name="password"]'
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

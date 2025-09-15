import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ServerSummaryCards from "./ServerSummaryCards.jsx";
import {
  Search,
  Plus,
  ExternalLink,
  Copy,
  CheckCircle,
  XCircle,
  Clock,
  SquarePen,
  Trash2
} from "lucide-react";


const Loginstatus = () => {
  const navigate = useNavigate();
  const [servers, setServers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [isConnected, setIsConnected] = useState(false);
  const [eventSource, setEventSource] = useState(null);
  const [showAddProjectModal, setShowAddProjectModal] = useState(false);
  const [projectForm, setProjectForm] = useState({
    projectName: '',
    url: '',
    tagEmail: '',
    tagPassword: '',
    tagSubmit: '',
    username: '',
    password: '',
    expectedSuccessMessage: ''
  });
  const [emailDropdownOpen, setEmailDropdownOpen] = useState(false);
  const [emailInputType, setEmailInputType] = useState(''); // 'email' หรือ 'username'

  const [stats, setStats] = useState({
    total: 0,
    normal: 0,
    failed: 0,
  });

  // Helper function to format timestamp
  const formatLastCheck = (timestamp, serverStatus) => {
    try {
      console.log('formatLastCheck received timestamp:', timestamp, 'status:', serverStatus);
      
      // Check if timestamp is valid
      if (!timestamp || timestamp === null || timestamp === undefined) {
        console.log('Invalid timestamp, returning appropriate message based on status');
        // Return different messages based on server status
        if (serverStatus === 'failed' || serverStatus === 'error') {
          return 'Never checked';
        }
        return 'Not available';
      }

      const now = new Date();
      const lastCheck = new Date(timestamp);
      
      console.log('Parsed date:', lastCheck);
      console.log('Is valid date?', !isNaN(lastCheck.getTime()));
      
      // Check if date is valid
      if (isNaN(lastCheck.getTime())) {
        console.log('Invalid date, returning appropriate message based on status');
        if (serverStatus === 'failed' || serverStatus === 'error') {
          return 'Never checked';
        }
        return 'Not available';
      }

      const diffMs = now - lastCheck;
      const diffMinutes = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      console.log('Time difference (minutes):', diffMinutes);

      if (diffMinutes < 1) return 'Just now';
      if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
      if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
      if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
      
      return lastCheck.toLocaleDateString();
    } catch (error) {
      console.error('Error in formatLastCheck:', error);
      return 'Not available';
    }
  };

  // SSE connection to backend
  const connectSSE = () => {
    try {
      const source = new EventSource('/backapi/login/sse');
      
      source.onopen = () => {
        console.log('SSE connection opened');
        console.log('Waiting for messages...');
        console.log('EventSource readyState:', source.readyState);
        console.log('EventSource URL:', source.url);
        setIsConnected(true);
      };

      source.onmessage = (event) => {
        console.log('Raw SSE event received:', event);
        console.log('Event data:', event.data);
        console.log('Event type:', event.type);
        
        handleSSEData(event.data);
      };

      source.onerror = (error) => {
        console.error('SSE connection error:', error);
        console.log('SSE readyState:', source.readyState);
        setIsConnected(false);
        
        // Reconnect after 5 seconds
        setTimeout(() => {
          console.log('Attempting to reconnect SSE...');
          connectSSE();
        }, 5000);
      };

      // Listen for any other custom events
      source.addEventListener('data', (event) => {
        console.log('Received custom "data" event:', event.data);
        handleSSEData(event.data);
      });

      source.addEventListener('message', (event) => {
        console.log('Received custom "message" event:', event.data);
        handleSSEData(event.data);
      });

      source.addEventListener('login-status', (event) => {
        console.log('Received custom "login-status" event:', event.data);
        handleSSEData(event.data);
      });

      source.addEventListener('update', (event) => {
        console.log('Received custom "update" event:', event.data);
        handleSSEData(event.data);
      });

      // Listen for ALL events
      source.onopen = (originalOnOpen => function(event) {
        originalOnOpen.call(this, event);
        // Add universal event listener
        const originalAddEventListener = source.addEventListener;
        source.addEventListener = function(type, listener, options) {
          console.log('EventSource: Adding listener for event type:', type);
          return originalAddEventListener.call(this, type, listener, options);
        };
      })(source.onopen);

      // Listen for LoginList event (the actual event from backend)
      source.addEventListener('LoginList', (event) => {
        console.log('Received "LoginList" event:', event.data);
        handleSSEData(event.data);
      });

      // Debug: Log all events
      const eventTypes = ['message', 'data', 'login-status', 'update', 'ping', 'heartbeat', 'LoginList'];
      eventTypes.forEach(eventType => {
        source.addEventListener(eventType, (event) => {
          console.log(`Received "${eventType}" event:`, event.data);
          if (eventType !== 'ping' && eventType !== 'heartbeat') {
            handleSSEData(event.data);
          }
        });
      });

      // Helper function to handle SSE data
      const handleSSEData = (rawData) => {
        try {
          console.log('Processing SSE data:', rawData);
          const data = JSON.parse(rawData);
          console.log('Parsed SSE data:', data);
          
          // Transform backend data to component format
          if (data.data && Array.isArray(data.data)) {
            const transformedServers = data.data.map(server => {
              console.log('Processing server:', server);
              console.log('Server lastUpdatedAt:', server.lastUpdatedAt);
              console.log('Server lastStatus:', server.lastStatus);
              
              const serverStatus = server.lastStatus === 'success' ? 'online' : 'error';
              
              return {
                id: server.id,
                name: server.name,
                url: server.login_test_url,
                status: serverStatus,
                authenticated: server.lastStatus === 'success',
                lastCheck: formatLastCheck(server.lastUpdatedAt, serverStatus),
                message: server.lastStatus === 'success' 
                  ? 'Authentication successful. Click to view logs.' 
                  : 'Authentication failed. Click to view error logs.'
              };
            });
            
            setServers(transformedServers);
            
            // Calculate stats from transformed data
            const total = transformedServers.length;
            const normal = transformedServers.filter(s => s.authenticated).length;
            const failed = total - normal;
            
            setStats({
              total,
              normal,
              failed
            });
          }
        } catch (error) {
          console.error('Error parsing SSE data:', error);
        }
      };

      setEventSource(source);
    } catch (error) {
      console.error('Failed to create SSE connection:', error);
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
    navigate('/dashboard/loginstatus/loginlog', { 
      state: { 
        projectId: server.id,
        serverName: server.name,
        serverStatus: server.authenticated ? 'success' : 'failed'
      } 
    });
  };

  const handleAddProject = () => {
    setShowAddProjectModal(true);
  };

  const handleCloseModal = () => {
    setShowAddProjectModal(false);
    setProjectForm({
      projectName: '',
      url: '',
      tagEmail: '',
      tagPassword: '',
      tagSubmit: '',
      username: '',
      password: '',
      expectedSuccessMessage: ''
    });
    setEmailDropdownOpen(false);
    setEmailInputType('');
  };

  const handleFormChange = (field, value) => {
    setProjectForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleEmailChange = (value) => {
    setProjectForm(prev => ({
      ...prev,
      tagEmail: value
    }));

    // Auto-detect input type based on value
    if (value.includes('@')) {
      setEmailInputType('email');
      setEmailDropdownOpen(false);
    } else if (value.length > 0) {
      setEmailDropdownOpen(true);
    } else {
      setEmailDropdownOpen(false);
      setEmailInputType('');
    }
  };

  const selectEmailType = (type) => {
    setEmailInputType(type);
    setEmailDropdownOpen(false);
    
    // Update the field name based on selection
    if (type === 'email') {
      setProjectForm(prev => ({
        ...prev,
        tagEmail: 'input[type="email"]'
      }));
    } else if (type === 'username') {
      setProjectForm(prev => ({
        ...prev,
        tagEmail: 'input[name="username"]'
      }));
    }
  };

  const handleConfirmProject = () => {
    // Include input type in the data sent to backend
    const projectData = {
      ...projectForm,
      emailInputType: emailInputType || (projectForm.tagEmail.includes('@') ? 'email' : 'username')
    };
    
    console.log('Adding new project:', projectData);
    // TODO: ส่งข้อมูลไป backend
    handleCloseModal();
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emailDropdownOpen && !event.target.closest('.email-field-container')) {
        setEmailDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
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
    <div className="p-6 max-w-7xl mx-auto">
      {/* Add Project Modal */}
      {showAddProjectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="p-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Edit Project
              </h2>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Update your project details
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
                    onChange={(e) => handleFormChange('projectName', e.target.value)}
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
                    onChange={(e) => handleFormChange('url', e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="https://example.com"
                  />
                </div>

                {/* Tag Email */}
                <div className="flex items-center relative email-field-container">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Email
                  </label>
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      value={projectForm.tagEmail}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      onFocus={() => {
                        if (projectForm.tagEmail.length > 0 && !projectForm.tagEmail.includes('@') && !emailInputType) {
                          setEmailDropdownOpen(true);
                        }
                      }}
                      className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                      placeholder={emailInputType === 'email' ? 'input[type="email"]' : emailInputType === 'username' ? 'input[name="username"]' : 'Start typing...'}
                    />
                    

                    {/* Dropdown */}
                    {emailDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-md shadow-lg z-10">
                        <button
                          type="button"
                          onClick={() => selectEmailType('email')}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-white flex items-center justify-between"
                        >
                          <span>Email Input</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">input[type="email"]</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectEmailType('username')}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-white flex items-center justify-between border-t border-gray-200 dark:border-gray-600"
                        >
                          <span>Username Input</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">input[name="username"]</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tag Password */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Password
                  </label>
                  <input
                    type="text"
                    value={projectForm.tagPassword}
                    onChange={(e) => handleFormChange('tagPassword', e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder='input[name="password"]'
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
                    onChange={(e) => handleFormChange('tagSubmit', e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder='type="submit"'
                  />
                </div>

                {/* Username */}
                <div className="flex items-center">
                  <label className="w-32 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Username
                  </label>
                  <input
                    type="text"
                    value={projectForm.username}
                    onChange={(e) => handleFormChange('username', e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="admin"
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
                    onChange={(e) => handleFormChange('password', e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 border-0 rounded-md text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    placeholder="admin123"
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
                    onChange={(e) => handleFormChange('expectedSuccessMessage', e.target.value)}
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
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(server.url);
                  }}
                >
                  <SquarePen className="w-4 h-4" />
                </button>
                <button
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(server.url);
                  }}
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

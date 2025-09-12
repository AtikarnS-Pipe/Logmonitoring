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
} from "lucide-react";


const Loginstatus = () => {
  const navigate = useNavigate();
  const [servers, setServers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [isConnected, setIsConnected] = useState(false);
  const [eventSource, setEventSource] = useState(null);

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
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center gap-2">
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
            className={`bg-white rounded-xl border-2 p-6 transition-all duration-200 cursor-pointer hover:shadow-lg hover:scale-[1.02] ${getStatusColor(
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

              <div className="flex gap-2">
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
                  <Copy className="w-4 h-4" />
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

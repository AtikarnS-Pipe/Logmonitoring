import { io } from 'socket.io-client';

/**
 * Socket.IO service for multi-server WebSocket connections
 * 
 * Environment variables used:
 * - VITE_API_URL: Override API server URL
 * - VITE_SERVER_PORT: Backend server port (default: 5555)
 * - VITE_SOCKET_URL: Override socket server URL (optional)
 */
class SocketService {
  constructor() {
    this.sockets = new Map(); // serverUrl -> socket instance
    this.listeners = new Map(); // event -> callback
    this.currentServerUrl = null;
  }

  // Convert HTTP/HTTPS URLs to appropriate WebSocket URLs for Cloudflare compatibility
  convertToWebSocketUrl(url) {
    try {
      const parsedUrl = new URL(url);
      
      // For Cloudflare HTTPS domains, ensure we use the correct protocol
      if (parsedUrl.protocol === 'https:') {
        console.log(`Converting HTTPS to WebSocket compatible URL for Cloudflare: ${url}`);
        return url.replace('https://', 'wss://'); // Socket.IO will automatically use WSS for HTTPS origins
      } else if (parsedUrl.protocol === 'http:') {
        console.log(`Converting HTTP to WebSocket compatible URL for Cloudflare: ${url}`);
        return url.replace('http://', 'ws://'); // Socket.IO will use WS for HTTP origins
      }
      
      return url;
    } catch (error) {
      console.error('Invalid URL provided to socket service:', url);
      return url; // Return original if parsing fails
    }
  }

  // Get the current active socket
  get socket() {
    return this.currentServerUrl ? this.sockets.get(this.currentServerUrl) : null;
  }

  connect(serverUrl = null) {
    // Get server URL - prioritize parameter, then socket-specific env, then API env, then defaults
    let url = serverUrl || import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL;
    
    if (!url) {
      url = import.meta.env.DEV 
        ? `http://localhost:${import.meta.env.VITE_SERVER_PORT || 5555}` 
        : window.location.origin;
    }

    // If already connected to this server, return
    const existingSocket = this.sockets.get(url);
    if (existingSocket?.connected) {
      this.currentServerUrl = url;
      console.log(`Already connected to ${url}`);
      return;
    }

    // For production WSS, let Socket.IO handle protocol detection automatically
    console.log(`SocketService: Connecting to ${url}`);
    
    const socket = io(url, {
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
      maxReconnectionAttempts: 5,
      // For WSS/HTTPS compatibility
      transports: ['websocket', 'polling'], // Prefer WebSocket, fallback to polling
      forceNew: true,
      timeout: 10000,
      // WSS-specific optimizations
      upgrade: true,
      rememberUpgrade: true,
      // Force secure connection for HTTPS sites
      secure: window.location.protocol === 'https:',
      // Allow self-signed certificates in development
      rejectUnauthorized: import.meta.env.PROD,
    });

    socket.on('connect', () => {
      console.log(`Connected to ${url}:`, socket.id);
    });

    socket.on('disconnect', (reason) => {
      console.log(`Disconnected from ${url}:`, reason);
    });

    socket.on('connect_error', (error) => {
      console.error(`Connection error for ${url}:`, error);
    });

    // Re-register all existing listeners on this socket
    this.listeners.forEach((callback, event) => {
      socket.on(event, callback);
    });

    // Store the socket and set as current
    this.sockets.set(url, socket);
    this.currentServerUrl = url;
  }

  disconnect(serverUrl = null) {
    if (serverUrl) {
      // Disconnect specific server
      const socket = this.sockets.get(serverUrl);
      if (socket) {
        socket.disconnect();
        this.sockets.delete(serverUrl);
        if (this.currentServerUrl === serverUrl) {
          this.currentServerUrl = null;
        }
      }
    } else {
      // Disconnect all servers
      this.sockets.forEach((socket, _url) => {
        socket.disconnect();
      });
      this.sockets.clear();
      this.currentServerUrl = null;
    }
  }

  // Switch to a different server
  switchToServer(serverUrl) {
    this.currentServerUrl = serverUrl;
    if (!this.sockets.has(serverUrl)) {
      this.connect(serverUrl);
    }
  }

  on(event, callback) {
    console.log(`SocketService: Adding listener for ${event}`);
    
    // Aggressively remove ALL existing listeners for this event
    this.off(event);
    
    this.listeners.set(event, callback);
    
    // Add listener to current active socket
    if (this.socket) {
      this.socket.on(event, callback);
      console.log(`SocketService: Listener added for ${event} on ${this.currentServerUrl}`);
    }

    // Also add to all existing sockets
    this.sockets.forEach((socket, url) => {
      if (url !== this.currentServerUrl) {
        socket.on(event, callback);
      }
    });
  }

  off(event) {
    console.log(`SocketService: Removing listener for ${event}`);
    
    this.listeners.delete(event);
    
    // Remove from all sockets
    this.sockets.forEach((socket, _url) => {
      socket.removeAllListeners(event);
    });
    console.log(`SocketService: All listeners removed for ${event}`);
  }

  emit(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn(`Socket not connected to ${this.currentServerUrl}, cannot emit event:`, event);
    }
  }

  isConnected(serverUrl = null) {
    if (serverUrl) {
      return this.sockets.get(serverUrl)?.connected || false;
    }
    return this.socket?.connected || false;
  }

  // Get connection status for all servers
  getConnectionStatus() {
    const status = {};
    this.sockets.forEach((socket, url) => {
      status[url] = socket.connected;
    });
    return status;
  }
}

const socketService = new SocketService();
export default socketService; 
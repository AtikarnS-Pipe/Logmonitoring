import { io } from 'socket.io-client';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect() {
    if (this.socket?.connected) {
      return;
    }

    // In development, use explicit localhost URL for WebSocket
    // In production, use environment variable or same origin
    const serverUrl = process.env.REACT_APP_SERVER_URL || 
      (process.env.NODE_ENV === 'development' ? 'http://localhost:5001' : window.location.origin);
    
    this.socket = io(serverUrl, {
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
      maxReconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('Connected to server:', this.socket.id);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Disconnected from server:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Connection error:', error);
    });

    // Re-register all existing listeners
    this.listeners.forEach((callback, event) => {
      this.socket.on(event, callback);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  on(event, callback) {
    console.log(`SocketService: Adding listener for ${event}`);
    
    // Aggressively remove ALL existing listeners for this event
    this.off(event);
    
    this.listeners.set(event, callback);
    
    if (this.socket) {
      this.socket.on(event, callback);
      console.log(`SocketService: Listener added for ${event}`);
    }
  }

  off(event) {
    console.log(`SocketService: Removing listener for ${event}`);
    
    this.listeners.delete(event);
    
    if (this.socket) {
      // Nuclear option: remove ALL listeners for this event
      this.socket.removeAllListeners(event);
      console.log(`SocketService: All listeners removed for ${event}`);
    }
  }

  emit(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn('Socket not connected, cannot emit event:', event);
    }
  }

  isConnected() {
    return this.socket?.connected || false;
  }
}

const socketService = new SocketService();
export default socketService; 
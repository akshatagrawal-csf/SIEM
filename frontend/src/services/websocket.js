/**
 * SIEM Telemetry WebSocket Service
 * Manages persistent real-time event streaming connection to backend (ws://localhost:8000/ws/events)
 * Supports exponential backoff auto-reconnection, listener subscriptions, and connection state notifications.
 */

const getWsUrl = () => {
  const envUrl = import.meta.env?.VITE_WS_BASE_URL;
  if (envUrl) return envUrl;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.hostname || 'localhost';
  return `${protocol}//${host}:8000/ws/events`;
};

class WebSocketService {
  constructor() {
    this.ws = null;
    this.url = getWsUrl();
    this.status = 'disconnected'; // 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
    this.eventListeners = new Set();
    this.statusListeners = new Set();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.baseDelay = 1000; // 1 second base delay
    this.maxDelay = 30000; // 30 seconds max delay
    this.reconnectTimer = null;
    this.isExplicitDisconnect = false;
  }

  /**
   * Set connection status and notify status listeners
   */
  setStatus(newStatus) {
    if (this.status !== newStatus) {
      this.status = newStatus;
      this.statusListeners.forEach((listener) => {
        try {
          listener(newStatus);
        } catch (e) {
          console.error("Error in WebSocket status listener:", e);
        }
      });
    }
  }

  /**
   * Get current connection status string
   */
  getConnectionStatus() {
    return this.status;
  }

  /**
   * Connect to WebSocket server if not already connected or connecting
   */
  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      return; // Prevent duplicate connections
    }

    this.isExplicitDisconnect = false;
    this.clearReconnectTimer();
    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log("[WebSocket] Telemetry stream connected:", this.url);
        this.reconnectAttempts = 0;
        this.setStatus('connected');
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.eventListeners.forEach((listener) => {
            try {
              listener(payload);
            } catch (e) {
              console.error("Error in WebSocket event listener:", e);
            }
          });
        } catch (err) {
          console.error("[WebSocket] Failed to parse message:", err, event.data);
        }
      };

      this.ws.onerror = (err) => {
        console.warn("[WebSocket] Telemetry stream connection error:", err?.message || err);
      };

      this.ws.onclose = () => {
        this.ws = null;
        if (!this.isExplicitDisconnect) {
          this.scheduleReconnect();
        } else {
          this.setStatus('disconnected');
        }
      };
    } catch (err) {
      console.error("[WebSocket] Connection attempt failed:", err);
      this.scheduleReconnect();
    }
  }

  /**
   * Exponential backoff reconnection scheduler
   */
  scheduleReconnect() {
    this.clearReconnectTimer();

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn("[WebSocket] Max reconnect attempts reached. Stream offline.");
      this.setStatus('disconnected');
      return;
    }

    this.reconnectAttempts += 1;
    // Calculate exponential delay with small random jitter
    const delay = Math.min(
      this.maxDelay,
      this.baseDelay * Math.pow(2, this.reconnectAttempts - 1) + Math.random() * 500
    );

    console.log(`[WebSocket] Reconnecting in ${(delay / 1000).toFixed(1)}s (Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
    this.setStatus('reconnecting');

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  /**
   * Clear active reconnection timer
   */
  clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    this.isExplicitDisconnect = true;
    this.clearReconnectTimer();
    this.reconnectAttempts = 0;

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  /**
   * Subscribe a listener function to receive incoming WebSocket events
   */
  subscribe(listener) {
    if (typeof listener === 'function') {
      this.eventListeners.add(listener);
    }
    return () => this.unsubscribe(listener);
  }

  /**
   * Unsubscribe an event listener function
   */
  unsubscribe(listener) {
    this.eventListeners.delete(listener);
  }

  /**
   * Subscribe a listener function to receive status changes ('connecting', 'connected', 'reconnecting', 'disconnected')
   */
  subscribeStatus(listener) {
    if (typeof listener === 'function') {
      this.statusListeners.add(listener);
      // Immediately notify listener of current status
      listener(this.status);
    }
    return () => this.statusListeners.delete(listener);
  }

  /**
   * Unsubscribe a status listener function
   */
  unsubscribeStatus(listener) {
    this.statusListeners.delete(listener);
  }
}

// Export singleton instance
export const wsService = new WebSocketService();
export default wsService;

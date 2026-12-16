// Real-Time Server-Sent Events (SSE) Client Service

class SSEClient {
  constructor() {
    this.eventSource = null;
    this.reconnectTimer = null;
    this.listeners = new Map();
    this.isConnected = false;
  }

  connect() {
    const token = localStorage.getItem('evernest_token');
    if (!token) return;

    if (this.eventSource) {
      if (this.eventSource.readyState === EventSource.OPEN) return;
      this.disconnect();
    }

    const streamUrl = `/api/notifications/stream?token=${encodeURIComponent(token)}`;

    try {
      this.eventSource = new EventSource(streamUrl);

      this.eventSource.addEventListener('open', () => {
        this.isConnected = true;
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
      });

      this.eventSource.addEventListener('connected', (e) => {
        this.isConnected = true;
      });

      // Handle new notifications pushed from backend
      this.eventSource.addEventListener('notification', (e) => {
        try {
          const data = JSON.parse(e.data);
          this.emit('notification', data);
          window.dispatchEvent(new CustomEvent('sse:notification', { detail: data }));
        } catch (err) {
          console.error('Failed to parse SSE notification event:', err);
        }
      });

      // Handle urgent unassigned lead alerts (>10 minutes)
      this.eventSource.addEventListener('unassigned_lead_alert', (e) => {
        try {
          const data = JSON.parse(e.data);
          this.emit('unassigned_lead_alert', data);
          window.dispatchEvent(new CustomEvent('sse:unassigned_lead_alert', { detail: data }));
        } catch (err) {
          console.error('Failed to parse SSE unassigned_lead_alert:', err);
        }
      });

      // Handle urgent unconnected lead alerts from sales rep (>10 minutes)
      this.eventSource.addEventListener('unconnected_lead_alert', (e) => {
        try {
          const data = JSON.parse(e.data);
          this.emit('unconnected_lead_alert', data);
          window.dispatchEvent(new CustomEvent('sse:unconnected_lead_alert', { detail: data }));
        } catch (err) {
          console.error('Failed to parse SSE unconnected_lead_alert:', err);
        }
      });

      // Handle real-time updated list of unassigned reminders
      this.eventSource.addEventListener('unassigned_reminders', (e) => {
        try {
          const data = JSON.parse(e.data);
          this.emit('unassigned_reminders', data);
          window.dispatchEvent(new CustomEvent('sse:unassigned_reminders', { detail: data }));
        } catch (err) {
          console.error('Failed to parse SSE unassigned_reminders:', err);
        }
      });

      // Handle real-time updated list of unconnected/uncontacted reminders
      this.eventSource.addEventListener('uncontacted_reminders', (e) => {
        try {
          const data = JSON.parse(e.data);
          this.emit('uncontacted_reminders', data);
          window.dispatchEvent(new CustomEvent('sse:uncontacted_reminders', { detail: data }));
        } catch (err) {
          console.error('Failed to parse SSE uncontacted_reminders:', err);
        }
      });

      this.eventSource.onerror = (err) => {
        this.isConnected = false;
        if (this.eventSource) {
          this.eventSource.close();
          this.eventSource = null;
        }

        // Retry connection with exponential backoff if user is still logged in
        if (localStorage.getItem('evernest_token') && !this.reconnectTimer) {
          this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, 5000);
        }
      };
    } catch (err) {
      console.warn('Failed to initialize SSE EventSource:', err);
    }
  }

  disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.isConnected = false;
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    this.listeners.get(eventName).add(callback);
    return () => this.off(eventName, callback);
  }

  off(eventName, callback) {
    if (this.listeners.has(eventName)) {
      this.listeners.get(eventName).delete(callback);
    }
  }

  emit(eventName, data) {
    if (this.listeners.has(eventName)) {
      this.listeners.get(eventName).forEach((cb) => {
        try {
          cb(data);
        } catch (err) {
          console.error(`Error in SSE listener for "${eventName}":`, err);
        }
      });
    }
  }
}

export const sseClient = new SSEClient();
export default sseClient;

import prisma from '../utils/prisma.js';

class SSEService {
  constructor() {
    this.clients = [];
    this.heartbeatInterval = null;
    this.startHeartbeat();
  }

  startHeartbeat() {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    // Send a comment keep-alive every 25 seconds to prevent browser/proxy connection drop
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client) => {
        try {
          client.res.write(': keepalive\n\n');
        } catch (err) {
          this.removeClient(client.id);
        }
      });
    }, 25000);
  }

  addClient(userId, role, res, req) {
    const clientId = `${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    // Send connection established event
    res.write(`event: connected\ndata: ${JSON.stringify({ status: 'connected', userId, role, timestamp: Date.now() })}\n\n`);

    const client = { id: clientId, userId, role, res };
    this.clients.push(client);

    req.on('close', () => {
      this.removeClient(clientId);
    });

    return clientId;
  }

  removeClient(clientId) {
    this.clients = this.clients.filter((c) => c.id !== clientId);
  }

  sendEventToUser(userId, eventName, data) {
    const targetClients = this.clients.filter((c) => c.userId === userId);
    targetClients.forEach((client) => {
      try {
        client.res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch (err) {
        this.removeClient(client.id);
      }
    });
  }

  sendEventToRole(role, eventName, data) {
    const targetClients = this.clients.filter((c) => c.role === role);
    targetClients.forEach((client) => {
      try {
        client.res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch (err) {
        this.removeClient(client.id);
      }
    });
  }

  broadcast(eventName, data) {
    this.clients.forEach((client) => {
      try {
        client.res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch (err) {
        this.removeClient(client.id);
      }
    });
  }

  // Create persistent notification and stream to user instantly
  async createAndSendNotification({ userId, type, title, message, link }) {
    try {
      const notification = await prisma.notification.create({
        data: {
          userId,
          type,
          title,
          message,
          link: link || null,
        }
      });

      const unreadCount = await prisma.notification.count({
        where: { userId, isRead: false }
      });

      this.sendEventToUser(userId, 'notification', {
        notification,
        unreadCount
      });

      return notification;
    } catch (err) {
      console.error('Error in createAndSendNotification:', err);
      return null;
    }
  }
}

export const sseService = new SSEService();
export default sseService;

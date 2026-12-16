import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';

interface SseClient {
  id: string;
  userId: string;
  role: string;
  res: Response;
}

@Injectable()
export class SseService implements OnModuleDestroy {
  private clients: SseClient[] = [];
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {
    this.startHeartbeat();
  }

  onModuleDestroy() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private startHeartbeat() {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client) => {
        try {
          client.res.write(': keepalive\n\n');
        } catch {
          this.removeClient(client.id);
        }
      });
    }, 25000);
  }

  addClient(userId: string, role: string, res: Response, req: Request) {
    const clientId = `${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    res.write(
      `event: connected\ndata: ${JSON.stringify({ status: 'connected', userId, role, timestamp: Date.now() })}\n\n`,
    );

    this.clients.push({ id: clientId, userId, role, res });

    req.on('close', () => {
      this.removeClient(clientId);
    });

    return clientId;
  }

  removeClient(clientId: string) {
    this.clients = this.clients.filter((c) => c.id !== clientId);
  }

  sendEventToUser(userId: string, eventName: string, data: any) {
    const targetClients = this.clients.filter((c) => c.userId === userId);
    targetClients.forEach((client) => {
      try {
        client.res.write(
          `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`,
        );
      } catch {
        this.removeClient(client.id);
      }
    });
  }

  sendEventToRole(role: string, eventName: string, data: any) {
    const targetClients = this.clients.filter((c) => c.role === role);
    targetClients.forEach((client) => {
      try {
        client.res.write(
          `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`,
        );
      } catch {
        this.removeClient(client.id);
      }
    });
  }

  broadcast(eventName: string, data: any) {
    this.clients.forEach((client) => {
      try {
        client.res.write(
          `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`,
        );
      } catch {
        this.removeClient(client.id);
      }
    });
  }

  async createAndSendNotification({
    userId,
    type,
    title,
    message,
    link,
  }: {
    userId: string;
    type: string;
    title: string;
    message: string;
    link?: string | null;
  }) {
    try {
      const notification = await this.prisma.notification.create({
        data: {
          userId,
          type,
          title,
          message,
          link: link || null,
        },
      });

      const unreadCount = await this.prisma.notification.count({
        where: { userId, isRead: false },
      });

      this.sendEventToUser(userId, 'notification', {
        notification,
        unreadCount,
      });

      return notification;
    } catch (err) {
      console.error('Error in createAndSendNotification:', err);
      return null;
    }
  }
}


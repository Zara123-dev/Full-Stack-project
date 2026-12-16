import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SseService } from './sse.service';

@Injectable()
export class LeadMonitorService implements OnModuleInit, OnModuleDestroy {
  private interval: NodeJS.Timeout | null = null;
  private isRunning = false;
  private notifiedUnassigned = new Map<string, number>();
  private notifiedUnconnected = new Map<string, number>();
  private readonly ALERT_COOLDOWN_MS = 15 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sseService: SseService,
  ) {}

  onModuleInit() {
    this.start(60000);
  }

  onModuleDestroy() {
    this.stop();
  }

  start(intervalMs = 60000) {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log(
      '📡 Starting Real-Time Lead Monitoring Service (SSE driven)...',
    );

    setTimeout(() => {
      this.checkLeads();
    }, 5000);

    this.interval = setInterval(() => {
      this.checkLeads();
    }, intervalMs);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.isRunning = false;
  }

  async checkLeads() {
    try {
      const now = Date.now();
      const tenMinutesAgo = new Date(now - 10 * 60 * 1000);

      for (const [id, time] of this.notifiedUnassigned.entries()) {
        if (now - time > 60 * 60 * 1000) this.notifiedUnassigned.delete(id);
      }
      for (const [id, time] of this.notifiedUnconnected.entries()) {
        if (now - time > 60 * 60 * 1000) this.notifiedUnconnected.delete(id);
      }

      const admins = await this.prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true, name: true, email: true },
      });

      if (!admins || admins.length === 0) return;

      const unassignedLeads = await this.prisma.lead.findMany({
        where: {
          isDeleted: false,
          assignedSalesRepresentativeId: null,
          createdAt: { lte: tenMinutesAgo },
          status: { notIn: ['DISQUALIFIED', 'CLOSED_WON'] },
          stage: { notIn: ['DISQUALIFIED', 'CLOSED_DEAL'] },
        },
        include: {
          assignedManager: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      const unassignedReminders = unassignedLeads.map((l) => {
        const elapsedMinutes = Math.floor(
          (now - new Date(l.createdAt).getTime()) / 60000,
        );
        return {
          id: l.id,
          name: l.name,
          phone: l.phone,
          property: l.property || 'General Inquiry',
          budget: l.budget,
          source: l.source,
          assignedManager: l.assignedManager,
          createdAt: l.createdAt,
          elapsedMinutes: Math.max(10, elapsedMinutes),
        };
      });

      this.sseService.sendEventToRole(
        'ADMIN',
        'unassigned_reminders',
        unassignedReminders,
      );

      for (const lead of unassignedLeads) {
        const lastNotified = this.notifiedUnassigned.get(lead.id);
        const shouldAlert =
          !lastNotified || now - lastNotified >= this.ALERT_COOLDOWN_MS;

        if (shouldAlert) {
          this.notifiedUnassigned.set(lead.id, now);
          const elapsedMinutes = Math.floor(
            (now - new Date(lead.createdAt).getTime()) / 60000,
          );
          const alertTitle = '⚠️ Unassigned Lead Alert (10+ min)';
          const alertMessage = `Lead "${lead.name}" (${lead.property || 'General Inquiry'}) has remained unassigned for ${elapsedMinutes} minutes. Please assign a sales rep.`;

          for (const admin of admins) {
            await this.sseService.createAndSendNotification({
              userId: admin.id,
              type: 'UNASSIGNED_LEAD_ALERT',
              title: alertTitle,
              message: alertMessage,
              link: '/admin/leads',
            });

            this.sseService.sendEventToUser(admin.id, 'unassigned_lead_alert', {
              leadId: lead.id,
              name: lead.name,
              property: lead.property,
              elapsedMinutes,
              title: alertTitle,
              message: alertMessage,
            });
          }
        }
      }

      const unconnectedLeads = await this.prisma.lead.findMany({
        where: {
          isDeleted: false,
          assignedSalesRepresentativeId: { not: null },
          callStatus: {
            in: [
              'Uncontacted',
              'Not Contacted',
              'Pending Call',
              'Not Recorded',
            ],
          },
          status: { notIn: ['DISQUALIFIED', 'CLOSED_WON'] },
          stage: { notIn: ['DISQUALIFIED', 'CLOSED_DEAL'] },
          OR: [
            { assignedAt: { lte: tenMinutesAgo } },
            {
              AND: [{ assignedAt: null }, { createdAt: { lte: tenMinutesAgo } }],
            },
          ],
        },
        include: {
          assignedSalesRepresentative: {
            select: { id: true, name: true, email: true },
          },
          assignedManager: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      const unconnectedReminders = unconnectedLeads.map((l) => {
        const assignmentTime = l.assignedAt || l.createdAt;
        const elapsedMinutes = Math.floor(
          (now - new Date(assignmentTime).getTime()) / 60000,
        );
        return {
          id: l.id,
          name: l.name,
          phone: l.phone,
          property: l.property || 'General Inquiry',
          budget: l.budget,
          source: l.source,
          assignedSalesRepresentative: l.assignedSalesRepresentative,
          assignedManager: l.assignedManager,
          assignedAt: assignmentTime,
          elapsedMinutes: Math.max(10, elapsedMinutes),
        };
      });

      this.sseService.sendEventToRole(
        'ADMIN',
        'uncontacted_reminders',
        unconnectedReminders,
      );

      const repGroups = new Map<string, any[]>();
      unconnectedReminders.forEach((item) => {
        const repId = item.assignedSalesRepresentative?.id;
        if (repId) {
          if (!repGroups.has(repId)) repGroups.set(repId, []);
          repGroups.get(repId)!.push(item);
        }
      });
      for (const [repId, items] of repGroups.entries()) {
        this.sseService.sendEventToUser(repId, 'uncontacted_reminders', items);
      }

      for (const lead of unconnectedLeads) {
        const lastNotified = this.notifiedUnconnected.get(lead.id);
        const shouldAlert =
          !lastNotified || now - lastNotified >= this.ALERT_COOLDOWN_MS;

        if (shouldAlert) {
          this.notifiedUnconnected.set(lead.id, now);
          const assignmentTime = lead.assignedAt || lead.createdAt;
          const elapsedMinutes = Math.floor(
            (now - new Date(assignmentTime).getTime()) / 60000,
          );
          const repName =
            lead.assignedSalesRepresentative?.name || 'Sales Representative';

          const alertTitle = '📞 Unconnected Lead Alert (10+ min)';
          const alertMessage = `Lead "${lead.name}" assigned to ${repName} has not been called/connected for ${elapsedMinutes} minutes.`;

          for (const admin of admins) {
            await this.sseService.createAndSendNotification({
              userId: admin.id,
              type: 'UNCONNECTED_LEAD_ALERT',
              title: alertTitle,
              message: alertMessage,
              link: '/admin/leads',
            });

            this.sseService.sendEventToUser(
              admin.id,
              'unconnected_lead_alert',
              {
                leadId: lead.id,
                name: lead.name,
                property: lead.property,
                salesRepName: repName,
                elapsedMinutes,
                title: alertTitle,
                message: alertMessage,
              },
            );
          }
        }
      }
    } catch (err) {
      console.error('Error during lead monitoring background check:', err);
    }
  }

  triggerCheck() {
    setTimeout(() => {
      this.checkLeads();
    }, 1000);
  }
}


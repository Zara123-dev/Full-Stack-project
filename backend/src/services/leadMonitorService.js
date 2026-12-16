import prisma from '../utils/prisma.js';
import sseService from './sseService.js';

class LeadMonitorService {
  constructor() {
    this.interval = null;
    this.isRunning = false;
    this.notifiedUnassigned = new Map(); // leadId -> lastAlertTimestamp
    this.notifiedUnconnected = new Map(); // leadId -> lastAlertTimestamp
    this.ALERT_COOLDOWN_MS = 15 * 60 * 1000; // Resend alert notification every 15 minutes if still unresolved
  }

  start(intervalMs = 60000) {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log('📡 Starting Real-Time Lead Monitoring Service (SSE driven)...');

    // Run first check after a brief server startup delay
    setTimeout(() => {
      this.checkLeads();
    }, 5000);

    // Schedule regular background check (default: every 60 seconds)
    this.interval = setInterval(() => {
      this.checkLeads();
    }, intervalMs);
  }

  stop() {
    if (this.interval) clearInterval(this.interval);
    this.isRunning = false;
  }

  async checkLeads() {
    try {
      const now = Date.now();
      const tenMinutesAgo = new Date(now - 10 * 60 * 1000);

      // Clean up old entries from memory maps (> 1 hour)
      for (const [id, time] of this.notifiedUnassigned.entries()) {
        if (now - time > 60 * 60 * 1000) this.notifiedUnassigned.delete(id);
      }
      for (const [id, time] of this.notifiedUnconnected.entries()) {
        if (now - time > 60 * 60 * 1000) this.notifiedUnconnected.delete(id);
      }

      // Fetch all ADMIN users
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true, name: true, email: true }
      });

      if (!admins || admins.length === 0) return;

      // =========================================================================
      // 1. MONITOR UNASSIGNED LEADS (> 10 MINUTES)
      // =========================================================================
      const unassignedLeads = await prisma.lead.findMany({
        where: {
          isDeleted: false,
          assignedSalesRepresentativeId: null,
          createdAt: { lte: tenMinutesAgo },
          status: { notIn: ['DISQUALIFIED', 'CLOSED_WON'] },
          stage: { notIn: ['DISQUALIFIED', 'CLOSED_DEAL'] }
        },
        include: {
          assignedManager: { select: { id: true, name: true } }
        },
        orderBy: { createdAt: 'desc' }
      });

      // Prepare unassigned reminders list for real-time toast sync
      const unassignedReminders = unassignedLeads.map((l) => {
        const elapsedMinutes = Math.floor((now - new Date(l.createdAt).getTime()) / 60000);
        return {
          id: l.id,
          name: l.name,
          phone: l.phone,
          property: l.property || 'General Inquiry',
          budget: l.budget,
          source: l.source,
          assignedManager: l.assignedManager,
          createdAt: l.createdAt,
          elapsedMinutes: Math.max(10, elapsedMinutes)
        };
      });

      // Stream unassigned reminders array to all connected admins
      sseService.sendEventToRole('ADMIN', 'unassigned_reminders', unassignedReminders);

      // For any lead needing a new alert notification:
      for (const lead of unassignedLeads) {
        const lastNotified = this.notifiedUnassigned.get(lead.id);
        const shouldAlert = !lastNotified || (now - lastNotified >= this.ALERT_COOLDOWN_MS);

        if (shouldAlert) {
          this.notifiedUnassigned.set(lead.id, now);
          const elapsedMinutes = Math.floor((now - new Date(lead.createdAt).getTime()) / 60000);

          const alertTitle = '⚠️ Unassigned Lead Alert (10+ min)';
          const alertMessage = `Lead "${lead.name}" (${lead.property || 'General Inquiry'}) has remained unassigned for ${elapsedMinutes} minutes. Please assign a sales rep.`;

          for (const admin of admins) {
            await sseService.createAndSendNotification({
              userId: admin.id,
              type: 'UNASSIGNED_LEAD_ALERT',
              title: alertTitle,
              message: alertMessage,
              link: '/admin/leads'
            });

            // Send instant toast alert event
            sseService.sendEventToUser(admin.id, 'unassigned_lead_alert', {
              leadId: lead.id,
              name: lead.name,
              property: lead.property,
              elapsedMinutes,
              title: alertTitle,
              message: alertMessage
            });
          }
        }
      }

      // =========================================================================
      // 2. MONITOR UNCONNECTED LEADS FROM SALES REP (> 10 MINUTES)
      // =========================================================================
      const unconnectedLeads = await prisma.lead.findMany({
        where: {
          isDeleted: false,
          assignedSalesRepresentativeId: { not: null },
          callStatus: { in: ['Uncontacted', 'Not Contacted', 'Pending Call', 'Not Recorded'] },
          status: { notIn: ['DISQUALIFIED', 'CLOSED_WON'] },
          stage: { notIn: ['DISQUALIFIED', 'CLOSED_DEAL'] },
          OR: [
            { assignedAt: { lte: tenMinutesAgo } },
            {
              AND: [
                { assignedAt: null },
                { createdAt: { lte: tenMinutesAgo } }
              ]
            }
          ]
        },
        include: {
          assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
          assignedManager: { select: { id: true, name: true } }
        },
        orderBy: { createdAt: 'desc' }
      });

      // Prepare unconnected reminders list
      const unconnectedReminders = unconnectedLeads.map((l) => {
        const assignmentTime = l.assignedAt || l.createdAt;
        const elapsedMinutes = Math.floor((now - new Date(assignmentTime).getTime()) / 60000);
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
          elapsedMinutes: Math.max(10, elapsedMinutes)
        };
      });

      // Stream to ADMINS (who monitor all unconnected leads)
      sseService.sendEventToRole('ADMIN', 'uncontacted_reminders', unconnectedReminders);

      // Also stream to individual SALES REPS for only their leads
      const repGroups = new Map();
      unconnectedReminders.forEach((item) => {
        const repId = item.assignedSalesRepresentative?.id;
        if (repId) {
          if (!repGroups.has(repId)) repGroups.set(repId, []);
          repGroups.get(repId).push(item);
        }
      });
      for (const [repId, items] of repGroups.entries()) {
        sseService.sendEventToUser(repId, 'uncontacted_reminders', items);
      }

      // For any unconnected lead needing an admin alert notification:
      for (const lead of unconnectedLeads) {
        const lastNotified = this.notifiedUnconnected.get(lead.id);
        const shouldAlert = !lastNotified || (now - lastNotified >= this.ALERT_COOLDOWN_MS);

        if (shouldAlert) {
          this.notifiedUnconnected.set(lead.id, now);
          const assignmentTime = lead.assignedAt || lead.createdAt;
          const elapsedMinutes = Math.floor((now - new Date(assignmentTime).getTime()) / 60000);
          const repName = lead.assignedSalesRepresentative?.name || 'Sales Representative';

          const alertTitle = '📞 Unconnected Lead Alert (10+ min)';
          const alertMessage = `Lead "${lead.name}" assigned to ${repName} has not been called/connected for ${elapsedMinutes} minutes.`;

          for (const admin of admins) {
            await sseService.createAndSendNotification({
              userId: admin.id,
              type: 'UNCONNECTED_LEAD_ALERT',
              title: alertTitle,
              message: alertMessage,
              link: '/admin/leads'
            });

            // Send instant toast alert event
            sseService.sendEventToUser(admin.id, 'unconnected_lead_alert', {
              leadId: lead.id,
              name: lead.name,
              property: lead.property,
              salesRepName: repName,
              elapsedMinutes,
              title: alertTitle,
              message: alertMessage
            });
          }
        }
      }
    } catch (err) {
      console.error('Error during lead monitoring background check:', err);
    }
  }

  // Manually trigger a check (e.g. after lead assignment or creation)
  triggerCheck() {
    setTimeout(() => {
      this.checkLeads();
    }, 1000);
  }
}

export const leadMonitorService = new LeadMonitorService();
export default leadMonitorService;

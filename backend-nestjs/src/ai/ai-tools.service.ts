import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { FunctionDeclaration } from '@google/genai';
import { Type } from './gemini.service';
import { PrismaService } from '../prisma/prisma.service';
import { FollowUpsService } from '../follow-ups/follow-ups.service';
import { TasksService } from '../tasks/tasks.service';
import { AiPermissionsService, AuthUser } from './ai-permissions.service';

export interface StructuredBlock {
  type: 'table' | 'cards' | 'summary';
  title: string;
  columns?: string[];
  rows?: Array<Array<string | number>>;
  cards?: Array<{ label: string; value: string | number; subtext?: string }>;
  items?: Array<{ label: string; value: string }>;
}

export interface PendingActionDraft {
  toolName: 'create_follow_up' | 'create_task' | 'update_lead';
  title: string;
  summary: string;
  details: Array<{ label: string; value: string }>;
  payload: Record<string, any>;
}

export interface ToolExecutionResult {
  toolResponse: Record<string, any>;
  structuredBlocks?: StructuredBlock[];
  pendingActionDraft?: PendingActionDraft;
}

const ALLOWED_UPDATE_FIELDS = [
  'phone',
  'email',
  'property',
  'city',
  'budget',
  'desiredPropertySize',
  'purpose',
  'holdingPeriod',
  'decisionMaker',
  'callStatus',
  'callDuration',
  'stage',
] as const;

const VALID_STAGES = [
  'NEW_LEAD',
  'SITE_VISIT',
  'ACTIVE_NEGOTIATION',
  'CLOSED_DEAL',
  'DISQUALIFIED',
];

@Injectable()
export class AiToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly followUpsService: FollowUpsService,
    private readonly tasksService: TasksService,
    private readonly permissions: AiPermissionsService,
  ) {}

  getToolDeclarations(user: AuthUser): FunctionDeclaration[] {
    const tools: FunctionDeclaration[] = [
      {
        name: 'get_pending_leads',
        description:
          'Retrieve pending/active real estate leads that have not yet been closed or disqualified.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            limit: {
              type: Type.NUMBER,
              description: 'Maximum number of leads to return (default 20, max 50).',
            },
          },
        },
      },
      {
        name: 'get_overdue_follow_ups',
        description:
          'Find scheduled follow-ups whose followUpDate is in the past on active (non-closed, non-disqualified) leads.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            limit: {
              type: Type.NUMBER,
              description: 'Maximum number of overdue follow-ups to return (default 20, max 50).',
            },
          },
        },
      },
      {
        name: 'get_upcoming_site_visits',
        description:
          'Retrieve scheduled upcoming site visits (status DUE or PENDING) within the next N days.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            days: {
              type: Type.NUMBER,
              description: 'Number of days ahead to check (default 7, max 60).',
            },
            limit: {
              type: Type.NUMBER,
              description: 'Maximum number of site visits to return (default 20, max 50).',
            },
          },
        },
      },
      {
        name: 'search_customers',
        description:
          'Search customers/leads by name, phone, email, lead status, assigned sales representative name, or maximum budget in PKR.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: 'Search text matching customer name, phone, or email.',
            },
            status: {
              type: Type.STRING,
              description:
                'Filter by lead status: NEW, CONTACTED, QUALIFIED, IN_PROGRESS, CLOSED_WON, CLOSED_LOST, or DISQUALIFIED.',
            },
            stage: {
              type: Type.STRING,
              description:
                'Filter by pipeline stage: NEW_LEAD, SITE_VISIT, ACTIVE_NEGOTIATION, CLOSED_DEAL, or DISQUALIFIED.',
            },
            assignedRepName: {
              type: Type.STRING,
              description: 'Filter by assigned sales representative name.',
            },
            maxBudgetPkr: {
              type: Type.NUMBER,
              description:
                'Maximum budget in PKR (e.g., 20000000 for Rs. 2 Crore, 15000000 for Rs. 1.5 Crore).',
            },
            limit: {
              type: Type.NUMBER,
              description: 'Maximum number of results (default 20, max 50).',
            },
          },
        },
      },
      {
        name: 'get_lead_summary',
        description:
          'Retrieve detailed information and activity summary for a specific lead/customer by name or lead ID.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            customerName: {
              type: Type.STRING,
              description: 'Customer name to look up.',
            },
            leadId: {
              type: Type.STRING,
              description: 'Exact UUID of the lead if known.',
            },
          },
        },
      },
      {
        name: 'generate_sales_performance_report',
        description:
          'Generate a sales performance report calculated from real database records for a specified time period.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            period: {
              type: Type.STRING,
              description: 'Time period: THIS_WEEK, THIS_MONTH, LAST_30_DAYS, or ALL.',
            },
          },
        },
      },
      {
        name: 'generate_weekly_crm_summary',
        description:
          'Generate a CRM activity summary for the past 7 days including new leads, follow-ups, overdue items, upcoming visits, and closed deals.',
        parameters: {
          type: Type.OBJECT,
          properties: {},
        },
      },
      {
        name: 'create_follow_up',
        description:
          'Prepare a confirmation prompt to schedule a new follow-up for a customer. Does NOT save immediately until the user confirms.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            customerName: {
              type: Type.STRING,
              description: 'Name of the customer/lead.',
            },
            leadId: {
              type: Type.STRING,
              description: 'Optional exact lead UUID if known.',
            },
            followUpDate: {
              type: Type.STRING,
              description: 'ISO date or YYYY-MM-DD (or YYYY-MM-DDTHH:mm) for the follow-up.',
            },
            notes: {
              type: Type.STRING,
              description: 'Optional follow-up notes or call objective.',
            },
          },
          required: ['customerName', 'followUpDate'],
        },
      },
      {
        name: 'update_lead',
        description:
          'Prepare a confirmation prompt showing old and new values before updating supported fields on a lead. Does NOT save immediately until the user confirms.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            customerName: {
              type: Type.STRING,
              description: 'Name of the customer/lead to update.',
            },
            leadId: {
              type: Type.STRING,
              description: 'Exact UUID of the lead if known.',
            },
            phone: { type: Type.STRING },
            email: { type: Type.STRING },
            property: { type: Type.STRING },
            city: { type: Type.STRING },
            budget: { type: Type.STRING },
            desiredPropertySize: { type: Type.STRING },
            purpose: { type: Type.STRING },
            holdingPeriod: { type: Type.STRING },
            decisionMaker: { type: Type.STRING },
            callStatus: { type: Type.STRING },
            callDuration: { type: Type.STRING },
            stage: {
              type: Type.STRING,
              description:
                'One of NEW_LEAD, SITE_VISIT, ACTIVE_NEGOTIATION, CLOSED_DEAL, DISQUALIFIED.',
            },
          },
          required: ['customerName'],
        },
      },
    ];

    if (this.permissions.canViewTeamPerformance(user)) {
      tools.push({
        name: 'create_task',
        description:
          'Prepare a confirmation prompt to create and assign a CRM task to a team member (Admin only). Does NOT save immediately until the user confirms.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'Short title for the task.',
            },
            description: {
              type: Type.STRING,
              description: 'Detailed task description.',
            },
            assignedToName: {
              type: Type.STRING,
              description: 'Name or email of the employee to assign the task to.',
            },
            dueDate: {
              type: Type.STRING,
              description: 'Optional target due date (YYYY-MM-DD).',
            },
          },
          required: ['title', 'description', 'assignedToName'],
        },
      });
    }

    return tools;
  }

  async executeTool(
    name: string,
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    switch (name) {
      case 'get_pending_leads':
        return this.getPendingLeads(args, user);
      case 'get_overdue_follow_ups':
        return this.getOverdueFollowUps(args, user);
      case 'get_upcoming_site_visits':
        return this.getUpcomingSiteVisits(args, user);
      case 'search_customers':
        return this.searchCustomers(args, user);
      case 'get_lead_summary':
        return this.getLeadSummary(args, user);
      case 'generate_sales_performance_report':
        return this.generateSalesPerformanceReport(args, user);
      case 'generate_weekly_crm_summary':
        return this.generateWeeklyCrmSummary(user);
      case 'create_follow_up':
        return this.prepareCreateFollowUp(args, user);
      case 'create_task':
        return this.prepareCreateTask(args, user);
      case 'update_lead':
        return this.prepareUpdateLead(args, user);
      default:
        return {
          toolResponse: {
            error: `Unsupported operation: ${name}`,
          },
        };
    }
  }

  async executeConfirmedAction(
    draft: PendingActionDraft,
    user: AuthUser,
  ): Promise<{ message: string; data?: any }> {
    if (draft.toolName === 'create_follow_up') {
      const lead = await this.prisma.lead.findUnique({
        where: { id: draft.payload.leadId },
      });
      if (!lead || lead.isDeleted) {
        throw new NotFoundException('Target lead no longer exists.');
      }
      this.permissions.assertCanAccessLead(user, lead);

      const res = await this.followUpsService.setFollowUpDate(
        lead.id,
        {
          followUpDate: draft.payload.followUpDate,
          followUpNotes: draft.payload.notes || undefined,
        },
        user,
      );
      return {
        message: `Follow-up created for ${lead.name} on ${this.formatDate(draft.payload.followUpDate)}.`,
        data: res.lead ? { leadId: res.lead.id, name: res.lead.name } : undefined,
      };
    }

    if (draft.toolName === 'create_task') {
      this.permissions.assertCanCreateTask(user);
      const descriptionWithDue = draft.payload.dueDate
        ? `${draft.payload.description}\n\nTarget Due Date: ${draft.payload.dueDate}`
        : draft.payload.description;

      const res = await this.tasksService.createTask(
        {
          title: draft.payload.title,
          description: descriptionWithDue,
          assignedToId: draft.payload.assignedToId,
        },
        user,
      );
      return {
        message: `Task "${draft.payload.title}" created and assigned to ${draft.payload.assignedToName}.`,
        data: { taskId: res.task?.id },
      };
    }

    if (draft.toolName === 'update_lead') {
      const lead = await this.prisma.lead.findUnique({
        where: { id: draft.payload.leadId },
      });
      if (!lead || lead.isDeleted) {
        throw new NotFoundException('Target lead no longer exists.');
      }
      this.permissions.assertCanAccessLead(user, lead);

      const updateData: Record<string, any> = {};
      const changesSummary: string[] = [];
      for (const [k, v] of Object.entries(draft.payload.changes || {})) {
        if ((ALLOWED_UPDATE_FIELDS as readonly string[]).includes(k)) {
          if (k === 'stage' && !VALID_STAGES.includes(String(v))) {
            throw new BadRequestException(`Invalid stage: ${v}`);
          }
          updateData[k] = v;
          changesSummary.push(`${k}: "${(lead as any)[k] ?? 'Empty'}" -> "${v}"`);
          if (k === 'stage' && v === 'CLOSED_DEAL') {
            updateData.status = 'CLOSED_WON';
            if (!lead.closingDate) updateData.closingDate = new Date();
          } else if (k === 'stage' && v === 'DISQUALIFIED') {
            updateData.status = 'DISQUALIFIED';
          }
        }
      }

      if (Object.keys(updateData).length === 0) {
        throw new BadRequestException('No valid fields to update.');
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.lead.update({
          where: { id: lead.id },
          data: updateData,
        });
        await tx.leadActivity.create({
          data: {
            leadId: lead.id,
            type: 'AI_UPDATE',
            title: 'Lead Updated via AI Assistant',
            notes: changesSummary.join('; '),
            createdById: user.id,
          },
        });
      });

      return {
        message: `Updated ${lead.name}: ${changesSummary.join(', ')}.`,
      };
    }

    throw new BadRequestException(`Unknown action type: ${draft.toolName}`);
  }

  private formatDate(d: Date | string | null | undefined): string {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  private parseNumericBudget(budget: string | null | undefined): number | null {
    if (!budget) return null;
    const raw = String(budget).toLowerCase().replace(/,/g, '').trim();
    if (!raw) return null;

    // Handle label patterns like "pkr_under_15_million", "pkr_15_to_25_million"
    const underMatch = raw.match(/under[_\s]*(\d+(?:\.\d+)?)[_\s]*(million|m|crore|cr|lac|lakh)/);
    if (underMatch) {
      const n = parseFloat(underMatch[1]);
      const unit = underMatch[2];
      if (unit.startsWith('crore') || unit === 'cr') return n * 10_000_000;
      if (unit.startsWith('m')) return n * 1_000_000;
      return n * 100_000;
    }

    const rangeMatch = raw.match(/(\d+(?:\.\d+)?)[_\s]*(?:to|-)[_\s]*(\d+(?:\.\d+)?)[_\s]*(million|m|crore|cr|lac|lakh)/);
    if (rangeMatch) {
      const upper = parseFloat(rangeMatch[2]);
      const unit = rangeMatch[3];
      if (unit.startsWith('crore') || unit === 'cr') return upper * 10_000_000;
      if (unit.startsWith('m')) return upper * 1_000_000;
      return upper * 100_000;
    }

    const unitMatch = raw.match(/(\d+(?:\.\d+)?)\s*(crore|cr|million|mil|m|lac|lakh)/);
    if (unitMatch) {
      const n = parseFloat(unitMatch[1]);
      const unit = unitMatch[2];
      if (unit.startsWith('crore') || unit === 'cr') return n * 10_000_000;
      if (unit.startsWith('m')) return n * 1_000_000;
      return n * 100_000;
    }

    const numeric = parseFloat(raw.replace(/[^0-9.]/g, ''));
    return isNaN(numeric) ? null : numeric;
  }

  private clampLimit(val: any, fallback = 20): number {
    const n = parseInt(val, 10);
    if (isNaN(n) || n <= 0) return fallback;
    return Math.min(n, 50);
  }

  private async resolveLead(
    user: AuthUser,
    customerName?: string,
    leadId?: string,
  ): Promise<{ lead?: any; error?: string; matches?: string[] }> {
    const scopeWhere = this.permissions.getLeadScopeWhere(user);

    if (leadId) {
      const lead = await this.prisma.lead.findFirst({
        where: { ...scopeWhere, id: leadId },
        include: {
          assignedSalesRepresentative: { select: { id: true, name: true } },
        },
      });
      if (!lead) {
        return { error: `No authorized lead found with ID "${leadId}".` };
      }
      return { lead };
    }

    if (!customerName || !customerName.trim()) {
      return { error: 'Please specify the customer name.' };
    }

    const matches = await this.prisma.lead.findMany({
      where: {
        ...scopeWhere,
        name: { contains: customerName.trim() },
      },
      include: {
        assignedSalesRepresentative: { select: { id: true, name: true } },
      },
      take: 6,
      orderBy: { updatedAt: 'desc' },
    });

    if (matches.length === 0) {
      return {
        error: `No authorized customer found matching "${customerName}".`,
      };
    }

    const exact = matches.find(
      (m) => m.name.toLowerCase().trim() === customerName.toLowerCase().trim(),
    );
    if (exact) return { lead: exact };

    if (matches.length > 1) {
      return {
        error: `Multiple customers matched "${customerName}". Please specify which one: ${matches.map((m) => `${m.name} (${m.phone || m.email || m.id.slice(0, 6)})`).join(', ')}.`,
        matches: matches.map((m) => m.name),
      };
    }

    return { lead: matches[0] };
  }

  private async getPendingLeads(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const limit = this.clampLimit(args.limit, 20);
    const where: Record<string, any> = {
      ...this.permissions.getLeadScopeWhere(user),
      status: { notIn: ['CLOSED_WON', 'CLOSED_LOST', 'DISQUALIFIED'] },
      stage: { notIn: ['CLOSED_DEAL', 'DISQUALIFIED'] },
    };

    const [total, leads] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          property: true,
          status: true,
          stage: true,
          createdAt: true,
          assignedSalesRepresentative: { select: { name: true } },
        },
      }),
    ]);

    const rows = leads.map((l) => [
      l.name,
      l.phone || l.email || '—',
      l.assignedSalesRepresentative?.name || 'Unassigned',
      `${l.status} (${l.stage})`,
      this.formatDate(l.createdAt),
    ]);

    return {
      toolResponse: {
        totalPending: total,
        returned: leads.length,
        leads: leads.map((l) => ({
          id: l.id,
          name: l.name,
          phone: l.phone,
          email: l.email,
          property: l.property,
          assignedTo: l.assignedSalesRepresentative?.name || 'Unassigned',
          status: l.status,
          stage: l.stage,
          createdAt: this.formatDate(l.createdAt),
        })),
      },
      structuredBlocks:
        rows.length > 0
          ? [
              {
                type: 'table',
                title: `Pending Leads (showing ${leads.length} of ${total})`,
                columns: [
                  'Customer',
                  'Contact',
                  'Assigned To',
                  'Status / Stage',
                  'Created',
                ],
                rows,
              },
            ]
          : [],
    };
  }

  private async getOverdueFollowUps(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const limit = this.clampLimit(args.limit, 20);
    const now = new Date();
    const leadScope = this.permissions.getLeadScopeWhere(user);

    const followUps = await this.prisma.followUp.findMany({
      where: {
        followUpDate: { lt: now },
        lead: {
          ...leadScope,
          status: { notIn: ['CLOSED_WON', 'CLOSED_LOST', 'DISQUALIFIED'] },
          stage: { notIn: ['CLOSED_DEAL', 'DISQUALIFIED'] },
        },
      },
      take: limit,
      orderBy: { followUpDate: 'asc' },
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            phone: true,
            callStatus: true,
            assignedSalesRepresentative: { select: { name: true } },
          },
        },
      },
    });

    const rows = followUps.map((f) => [
      f.lead.name,
      f.lead.assignedSalesRepresentative?.name || 'Unassigned',
      this.formatDate(f.followUpDate),
      f.callStatus || f.lead.callStatus || 'Overdue',
    ]);

    return {
      toolResponse: {
        count: followUps.length,
        followUps: followUps.map((f) => ({
          customer: f.lead.name,
          assignedTo: f.lead.assignedSalesRepresentative?.name || 'Unassigned',
          followUpDate: this.formatDate(f.followUpDate),
          status: f.callStatus || f.lead.callStatus || 'Overdue',
          notes: f.notes || '',
        })),
      },
      structuredBlocks:
        rows.length > 0
          ? [
              {
                type: 'table',
                title: `Overdue Follow-ups (${followUps.length})`,
                columns: [
                  'Customer',
                  'Assigned To',
                  'Follow-up Date',
                  'Status',
                ],
                rows,
              },
            ]
          : [],
    };
  }

  private async getUpcomingSiteVisits(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const days = Math.min(Math.max(parseInt(args.days, 10) || 7, 1), 60);
    const limit = this.clampLimit(args.limit, 20);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endDate = new Date(startOfToday);
    endDate.setDate(endDate.getDate() + days);
    endDate.setHours(23, 59, 59, 999);

    const leadScope = this.permissions.getLeadScopeWhere(user);

    const visits = await this.prisma.siteVisit.findMany({
      where: {
        scheduledDate: { gte: startOfToday, lte: endDate },
        status: { in: ['DUE', 'PENDING'] },
        lead: leadScope,
      },
      take: limit,
      orderBy: { scheduledDate: 'asc' },
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            property: true,
            assignedSalesRepresentative: { select: { name: true } },
          },
        },
      },
    });

    const rows = visits.map((v) => [
      v.lead.name,
      v.property || v.lead.property || '—',
      this.formatDate(v.scheduledDate),
      v.scheduledTime || '—',
      v.status,
      v.lead.assignedSalesRepresentative?.name || 'Unassigned',
    ]);

    return {
      toolResponse: {
        days,
        count: visits.length,
        visits: visits.map((v) => ({
          customer: v.lead.name,
          property: v.property || v.lead.property || 'Unspecified',
          visitDate: this.formatDate(v.scheduledDate),
          visitTime: v.scheduledTime || 'Not set',
          status: v.status,
          assignedTo: v.lead.assignedSalesRepresentative?.name || 'Unassigned',
        })),
      },
      structuredBlocks:
        rows.length > 0
          ? [
              {
                type: 'table',
                title: `Upcoming Site Visits (Next ${days} Days)`,
                columns: [
                  'Customer',
                  'Property',
                  'Date',
                  'Time',
                  'Status',
                  'Assigned To',
                ],
                rows,
              },
            ]
          : [],
    };
  }

  private async searchCustomers(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const limit = this.clampLimit(args.limit, 20);
    const scopeWhere = this.permissions.getLeadScopeWhere(user);
    const conditions: any[] = [];

    if (args.query && String(args.query).trim()) {
      const q = String(args.query).trim();
      conditions.push({
        OR: [
          { name: { contains: q } },
          { phone: { contains: q } },
          { email: { contains: q } },
          { property: { contains: q } },
        ],
      });
    }

    if (args.status) {
      conditions.push({ status: String(args.status).toUpperCase() });
    }
    if (args.stage) {
      conditions.push({ stage: String(args.stage).toUpperCase() });
    }
    if (args.assignedRepName && !this.permissions.isSalesRep(user)) {
      conditions.push({
        assignedSalesRepresentative: {
          is: { name: { contains: String(args.assignedRepName).trim() } },
        },
      });
    }

    const where =
      conditions.length > 0
        ? { AND: [scopeWhere, ...conditions] }
        : scopeWhere;

    // Fetch a bit more when filtering by maxBudgetPkr in JS because budget is String?
    const fetchLimit = args.maxBudgetPkr ? 200 : limit;
    let leads = await this.prisma.lead.findMany({
      where,
      take: fetchLimit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        property: true,
        budget: true,
        status: true,
        stage: true,
        assignedSalesRepresentative: { select: { name: true } },
      },
    });

    if (args.maxBudgetPkr) {
      const maxBudget = Number(args.maxBudgetPkr);
      if (!isNaN(maxBudget) && maxBudget > 0) {
        leads = leads
          .filter((l) => {
            const parsed = this.parseNumericBudget(l.budget);
            return parsed !== null && parsed <= maxBudget;
          })
          .slice(0, limit);
      }
    }

    const rows = leads.map((l) => [
      l.name,
      l.phone || l.email || '—',
      l.property || '—',
      l.budget || '—',
      l.status,
      l.assignedSalesRepresentative?.name || 'Unassigned',
    ]);

    return {
      toolResponse: {
        count: leads.length,
        customers: leads.map((l) => ({
          id: l.id,
          name: l.name,
          phone: l.phone,
          email: l.email,
          property: l.property,
          budget: l.budget,
          status: l.status,
          stage: l.stage,
          assignedTo: l.assignedSalesRepresentative?.name || 'Unassigned',
        })),
      },
      structuredBlocks:
        rows.length > 0
          ? [
              {
                type: 'table',
                title: `Matching Customers (${leads.length})`,
                columns: [
                  'Customer',
                  'Contact',
                  'Project',
                  'Budget',
                  'Status',
                  'Assigned To',
                ],
                rows,
              },
            ]
          : [],
    };
  }

  private async getLeadSummary(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const resolved = await this.resolveLead(
      user,
      args.customerName,
      args.leadId,
    );
    if (resolved.error || !resolved.lead) {
      return { toolResponse: { error: resolved.error || 'Lead not found.' } };
    }

    const lead = await this.prisma.lead.findUnique({
      where: { id: resolved.lead.id },
      include: {
        assignedSalesRepresentative: { select: { name: true, email: true } },
        assignedManager: { select: { name: true } },
        followUps: { orderBy: { followUpDate: 'desc' }, take: 5 },
        siteVisits: { orderBy: { scheduledDate: 'desc' }, take: 5 },
        activities: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    if (!lead) {
      return { toolResponse: { error: 'Lead not found.' } };
    }

    this.permissions.assertCanAccessLead(user, lead);

    const summaryItems = [
      { label: 'Name', value: lead.name },
      { label: 'Contact', value: [lead.phone, lead.email].filter(Boolean).join(' • ') || '—' },
      { label: 'Project / City', value: [lead.property, lead.city].filter(Boolean).join(' — ') || '—' },
      { label: 'Budget', value: lead.budget || '—' },
      { label: 'Status / Stage', value: `${lead.status} / ${lead.stage}` },
      { label: 'Call Status', value: lead.callStatus || 'Not Recorded' },
      { label: 'Assigned To', value: lead.assignedSalesRepresentative?.name || 'Unassigned' },
      { label: 'Follow-ups', value: `${lead.followUps.length} recorded` },
      { label: 'Site Visits', value: `${lead.siteVisits.length} recorded` },
    ];

    return {
      toolResponse: {
        lead: {
          id: lead.id,
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          property: lead.property,
          city: lead.city,
          budget: lead.budget,
          purpose: lead.purpose,
          status: lead.status,
          stage: lead.stage,
          callStatus: lead.callStatus,
          assignedTo: lead.assignedSalesRepresentative?.name || 'Unassigned',
          recentFollowUps: lead.followUps.map((f) => ({
            date: this.formatDate(f.followUpDate),
            status: f.callStatus,
            notes: f.notes,
          })),
          recentSiteVisits: lead.siteVisits.map((v) => ({
            date: this.formatDate(v.scheduledDate),
            time: v.scheduledTime,
            status: v.status,
          })),
          recentActivities: lead.activities.map((a) => ({
            type: a.type,
            title: a.title,
            date: this.formatDate(a.createdAt),
            notes: a.notes,
          })),
        },
      },
      structuredBlocks: [
        {
          type: 'summary',
          title: `Lead Summary — ${lead.name}`,
          items: summaryItems,
        },
      ],
    };
  }

  private async generateSalesPerformanceReport(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const period = String(args.period || 'THIS_MONTH').toUpperCase();
    const now = new Date();
    let startDate: Date | null = null;

    if (period === 'THIS_WEEK') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
    } else if (period === 'THIS_MONTH') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'LAST_30_DAYS') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 30);
    }

    const baseWhere: Record<string, any> = {
      ...this.permissions.getLeadScopeWhere(user),
    };
    if (startDate) {
      baseWhere.createdAt = { gte: startDate };
    }

    const [
      totalLeads,
      convertedLeads,
      pendingLeads,
      disqualifiedLeads,
      followUpsCount,
      siteVisitsCount,
    ] = await Promise.all([
      this.prisma.lead.count({ where: baseWhere }),
      this.prisma.lead.count({
        where: {
          ...baseWhere,
          OR: [{ stage: 'CLOSED_DEAL' }, { status: 'CLOSED_WON' }],
        },
      }),
      this.prisma.lead.count({
        where: {
          ...baseWhere,
          status: { notIn: ['CLOSED_WON', 'CLOSED_LOST', 'DISQUALIFIED'] },
          stage: { notIn: ['CLOSED_DEAL', 'DISQUALIFIED'] },
        },
      }),
      this.prisma.lead.count({
        where: {
          ...baseWhere,
          OR: [{ stage: 'DISQUALIFIED' }, { status: 'DISQUALIFIED' }],
        },
      }),
      this.prisma.followUp.count({
        where: {
          ...(startDate ? { createdAt: { gte: startDate } } : {}),
          lead: this.permissions.getLeadScopeWhere(user),
        },
      }),
      this.prisma.siteVisit.count({
        where: {
          ...(startDate ? { createdAt: { gte: startDate } } : {}),
          lead: this.permissions.getLeadScopeWhere(user),
        },
      }),
    ]);

    const blocks: StructuredBlock[] = [
      {
        type: 'cards',
        title: `Sales Performance Report (${period.replace(/_/g, ' ')})`,
        cards: [
          { label: 'Total Leads', value: totalLeads },
          { label: 'Converted / Closed', value: convertedLeads },
          { label: 'Pending Leads', value: pendingLeads },
          { label: 'Follow-ups', value: followUpsCount },
          { label: 'Site Visits', value: siteVisitsCount },
          { label: 'Lost / Disqualified', value: disqualifiedLeads },
        ],
      },
    ];

    let repBreakdown: Array<Record<string, any>> = [];
    if (this.permissions.canViewTeamPerformance(user)) {
      const reps = await this.prisma.user.findMany({
        where: { role: 'SALES_REPRESENTATIVE' },
        select: {
          id: true,
          name: true,
          assignedLeads: {
            where: baseWhere,
            select: { status: true, stage: true },
          },
        },
      });

      repBreakdown = reps.map((r) => {
        const assigned = r.assignedLeads.length;
        const closed = r.assignedLeads.filter(
          (l) => l.stage === 'CLOSED_DEAL' || l.status === 'CLOSED_WON',
        ).length;
        const pending = r.assignedLeads.filter(
          (l) =>
            !['CLOSED_WON', 'CLOSED_LOST', 'DISQUALIFIED'].includes(l.status) &&
            !['CLOSED_DEAL', 'DISQUALIFIED'].includes(l.stage),
        ).length;
        return { name: r.name, assigned, closed, pending };
      });

      if (repBreakdown.length > 0) {
        blocks.push({
          type: 'table',
          title: 'Sales Representative Breakdown',
          columns: ['Representative', 'Assigned Leads', 'Closed Deals', 'Pending'],
          rows: repBreakdown.map((r) => [r.name, r.assigned, r.closed, r.pending]),
        });
      }
    }

    return {
      toolResponse: {
        period,
        metrics: {
          totalLeads,
          convertedLeads,
          pendingLeads,
          disqualifiedLeads,
          followUpsCount,
          siteVisitsCount,
        },
        repBreakdown: this.permissions.canViewTeamPerformance(user)
          ? repBreakdown
          : undefined,
      },
      structuredBlocks: blocks,
    };
  }

  private async generateWeeklyCrmSummary(
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    const sevenDaysAhead = new Date(now);
    sevenDaysAhead.setDate(now.getDate() + 7);
    const scopeWhere = this.permissions.getLeadScopeWhere(user);

    const [
      newLeads,
      recentFollowUps,
      overdueFollowUps,
      upcomingVisits,
      closedDeals,
      activeNegotiations,
    ] = await Promise.all([
      this.prisma.lead.count({
        where: { ...scopeWhere, createdAt: { gte: sevenDaysAgo } },
      }),
      this.prisma.followUp.count({
        where: { createdAt: { gte: sevenDaysAgo }, lead: scopeWhere },
      }),
      this.prisma.followUp.count({
        where: {
          followUpDate: { lt: now },
          lead: {
            ...scopeWhere,
            status: { notIn: ['CLOSED_WON', 'CLOSED_LOST', 'DISQUALIFIED'] },
            stage: { notIn: ['CLOSED_DEAL', 'DISQUALIFIED'] },
          },
        },
      }),
      this.prisma.siteVisit.count({
        where: {
          scheduledDate: { gte: now, lte: sevenDaysAhead },
          status: { in: ['DUE', 'PENDING'] },
          lead: scopeWhere,
        },
      }),
      this.prisma.lead.count({
        where: {
          ...scopeWhere,
          stage: 'CLOSED_DEAL',
          closingDate: { gte: sevenDaysAgo },
        },
      }),
      this.prisma.lead.count({
        where: { ...scopeWhere, stage: 'ACTIVE_NEGOTIATION' },
      }),
    ]);

    return {
      toolResponse: {
        window: 'Past 7 Days & Next 7 Days',
        newLeads,
        followUpsLogged: recentFollowUps,
        overdueFollowUps,
        upcomingSiteVisits: upcomingVisits,
        closedDealsThisWeek: closedDeals,
        activeNegotiations,
      },
      structuredBlocks: [
        {
          type: 'cards',
          title: 'Weekly CRM Summary',
          cards: [
            { label: 'New Leads (7d)', value: newLeads },
            { label: 'Follow-ups Logged (7d)', value: recentFollowUps },
            { label: 'Overdue Follow-ups', value: overdueFollowUps },
            { label: 'Upcoming Visits (7d)', value: upcomingVisits },
            { label: 'Active Negotiations', value: activeNegotiations },
            { label: 'Closed Deals (7d)', value: closedDeals },
          ],
        },
      ],
    };
  }

  private async prepareCreateFollowUp(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    if (!args.followUpDate) {
      return {
        toolResponse: { error: 'Please provide a follow-up date.' },
      };
    }

    const parsedDate = new Date(args.followUpDate);
    if (isNaN(parsedDate.getTime())) {
      return {
        toolResponse: {
          error: `Invalid follow-up date "${args.followUpDate}". Please use YYYY-MM-DD format.`,
        },
      };
    }

    const resolved = await this.resolveLead(
      user,
      args.customerName,
      args.leadId,
    );
    if (resolved.error || !resolved.lead) {
      return { toolResponse: { error: resolved.error || 'Lead not found.' } };
    }

    const lead = resolved.lead;
    const details = [
      { label: 'Action', value: 'Create Follow-up' },
      { label: 'Customer', value: lead.name },
      { label: 'Follow-up Date', value: this.formatDate(parsedDate) },
      {
        label: 'Assigned Representative',
        value: lead.assignedSalesRepresentative?.name || user.name,
      },
    ];
    if (args.notes) {
      details.push({ label: 'Notes', value: String(args.notes) });
    }

    return {
      toolResponse: {
        status: 'CONFIRMATION_REQUIRED',
        message: `Confirmation card prepared to create a follow-up for ${lead.name} on ${this.formatDate(parsedDate)}. Ask the user to confirm.`,
      },
      pendingActionDraft: {
        toolName: 'create_follow_up',
        title: 'Confirm Follow-up Creation',
        summary: `Ready to schedule a follow-up for ${lead.name} on ${this.formatDate(parsedDate)}.`,
        details,
        payload: {
          leadId: lead.id,
          followUpDate: parsedDate.toISOString(),
          notes: args.notes ? String(args.notes).trim() : '',
        },
      },
    };
  }

  private async prepareCreateTask(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    try {
      this.permissions.assertCanCreateTask(user);
    } catch (e) {
      if (e instanceof ForbiddenException) {
        return { toolResponse: { error: e.message } };
      }
      throw e;
    }

    if (!args.title || !args.description || !args.assignedToName) {
      return {
        toolResponse: {
          error: 'Task title, description, and assigned employee name are all required.',
        },
      };
    }

    const matches = await this.prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: String(args.assignedToName).trim() } },
          { email: { contains: String(args.assignedToName).trim() } },
        ],
      },
      select: { id: true, name: true, email: true, role: true },
      take: 5,
    });

    if (matches.length === 0) {
      return {
        toolResponse: {
          error: `No employee found matching "${args.assignedToName}".`,
        },
      };
    }
    if (matches.length > 1) {
      return {
        toolResponse: {
          error: `Multiple employees matched "${args.assignedToName}": ${matches.map((m) => `${m.name} (${m.email})`).join(', ')}. Please specify the exact name or email.`,
        },
      };
    }

    const assignee = matches[0];
    const details = [
      { label: 'Action', value: 'Create CRM Task' },
      { label: 'Title', value: String(args.title).trim() },
      { label: 'Description', value: String(args.description).trim() },
      { label: 'Assigned To', value: `${assignee.name} (${assignee.email})` },
    ];
    if (args.dueDate) {
      details.push({
        label: 'Due Date (stored in description)',
        value: String(args.dueDate),
      });
    }

    return {
      toolResponse: {
        status: 'CONFIRMATION_REQUIRED',
        message: `Confirmation card prepared to create task "${args.title}" assigned to ${assignee.name}. Ask the user to confirm.`,
      },
      pendingActionDraft: {
        toolName: 'create_task',
        title: 'Confirm Task Creation',
        summary: `Ready to assign task "${args.title}" to ${assignee.name}.`,
        details,
        payload: {
          title: String(args.title).trim(),
          description: String(args.description).trim(),
          assignedToId: assignee.id,
          assignedToName: assignee.name,
          dueDate: args.dueDate ? String(args.dueDate).trim() : null,
        },
      },
    };
  }

  private async prepareUpdateLead(
    args: Record<string, any>,
    user: AuthUser,
  ): Promise<ToolExecutionResult> {
    const resolved = await this.resolveLead(
      user,
      args.customerName,
      args.leadId,
    );
    if (resolved.error || !resolved.lead) {
      return { toolResponse: { error: resolved.error || 'Lead not found.' } };
    }

    const lead = resolved.lead;
    const changes: Record<string, any> = {};
    const details: Array<{ label: string; value: string }> = [
      { label: 'Action', value: 'Update Lead Information' },
      { label: 'Customer', value: lead.name },
    ];

    for (const field of ALLOWED_UPDATE_FIELDS) {
      if (args[field] !== undefined && args[field] !== null && String(args[field]).trim() !== '') {
        const nextVal = String(args[field]).trim();
        if (field === 'stage' && !VALID_STAGES.includes(nextVal.toUpperCase())) {
          return {
            toolResponse: {
              error: `Invalid stage "${nextVal}". Allowed stages: ${VALID_STAGES.join(', ')}.`,
            },
          };
        }
        const normalizedVal = field === 'stage' ? nextVal.toUpperCase() : nextVal;
        const oldVal = (lead as any)[field] ?? 'Empty';
        if (String(oldVal) !== normalizedVal) {
          changes[field] = normalizedVal;
          details.push({
            label: field,
            value: `${oldVal} → ${normalizedVal}`,
          });
        }
      }
    }

    if (Object.keys(changes).length === 0) {
      return {
        toolResponse: {
          error: 'No changed fields were provided to update. Specify the field(s) and new value(s).',
        },
      };
    }

    return {
      toolResponse: {
        status: 'CONFIRMATION_REQUIRED',
        message: `Confirmation card prepared to update ${lead.name}. Ask the user to confirm the old and new values.`,
      },
      pendingActionDraft: {
        toolName: 'update_lead',
        title: `Confirm Update — ${lead.name}`,
        summary: `Ready to save ${Object.keys(changes).length} field change(s) for ${lead.name}.`,
        details,
        payload: {
          leadId: lead.id,
          changes,
        },
      },
    };
  }
}


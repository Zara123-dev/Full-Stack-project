import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as XLSX from 'xlsx';
import { PrismaService } from '../prisma/prisma.service';
import { SiteVisitsService } from '../site-visits/site-visits.service';
import { UploadService } from '../upload/upload.service';
import { SseService } from '../notifications/sse.service';
import { LeadMonitorService } from '../notifications/lead-monitor.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { AssignLeadDto } from './dto/assign-lead.dto';
import { AssignBulkLeadsDto } from './dto/assign-bulk-leads.dto';
import { UpdateLeadStageDto } from './dto/update-lead-stage.dto';
import { RequestAssistanceDto } from './dto/request-assistance.dto';

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly siteVisitsService: SiteVisitsService,
    private readonly uploadService: UploadService,
    private readonly sseService: SseService,
    private readonly leadMonitorService: LeadMonitorService,
  ) {}

  async importLeads(file: Express.Multer.File) {
    return this.uploadService.importLeadsFromBuffer(file);
  }

  generateSampleTemplate(): Buffer {
    return this.uploadService.generateSampleTemplateBuffer();
  }

  async createManualLead(dto: CreateLeadDto, user: any) {
    const {
      name,
      phone,
      email,
      property,
      project,
      city,
      budget,
      desiredPropertySize,
      purpose,
      holdingPeriod,
      decisionMaker,
      source,
      leadDate,
      assignedManagerId,
      assignedSalesRepresentativeId,
    } = dto;

    if (!name || !name.trim()) {
      throw new BadRequestException('Lead Name is required.');
    }

    if (!phone && !email) {
      throw new BadRequestException(
        'At least one contact method (Phone or Email) is required.',
      );
    }

    let finalManagerId = assignedManagerId || null;
    let finalSalesId = assignedSalesRepresentativeId || null;

    if (user) {
      if (user.role === 'MANAGER' && !finalManagerId) {
        finalManagerId = user.id;
      } else if (user.role === 'SALES_REPRESENTATIVE' && !finalSalesId) {
        finalSalesId = user.id;
      }
    }

    const parsedBudget =
      budget !== null && budget !== undefined && String(budget).trim() !== ''
        ? String(budget).trim()
        : null;
    const parsedDate = leadDate ? new Date(leadDate) : new Date();
    const targetProject =
      project || property ? String(project || property).trim() : null;

    const newLead = await this.prisma.lead.create({
      data: {
        name: name.trim(),
        phone: phone ? phone.trim() : null,
        email: email ? email.trim() : null,
        property: targetProject,
        city: city ? city.trim() : null,
        budget: parsedBudget,
        desiredPropertySize: desiredPropertySize
          ? desiredPropertySize.trim()
          : null,
        purpose: purpose ? purpose.trim() : null,
        holdingPeriod: holdingPeriod ? holdingPeriod.trim() : null,
        decisionMaker: decisionMaker ? decisionMaker.trim() : null,
        source: source ? source.trim() : 'Manual Entry',
        leadDate: isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
        assignedManagerId: finalManagerId,
        assignedSalesRepresentativeId: finalSalesId,
        assignedAt: finalSalesId ? new Date() : null,
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (finalSalesId) {
      try {
        await this.sseService.createAndSendNotification({
          userId: finalSalesId,
          type: 'NEW_LEAD_ASSIGNED',
          title: 'New Lead Assigned',
          message: `You have been assigned a new lead "${newLead.name}" (${newLead.property || 'General Inquiry'}).`,
          link: '/sales/dashboard',
        });
      } catch (nErr) {
        console.error('Failed to create lead creation notification:', nErr);
      }
    }

    this.leadMonitorService.triggerCheck();

    return {
      success: true,
      message: 'New lead created successfully.',
      lead: newLead,
    };
  }

  private async buildLeadWhereClause(query: Record<string, any> = {}) {
    const search = query.search || '';
    const startDate = query.startDate;
    const endDate = query.endDate;

    let status = query.status || '';
    let stage = query.stage || '';
    const activeTab = query.activeTab || '';
    const callStatus = query.callStatus || '';
    const source = query.source || '';
    const salesRepId = query.salesRepId || '';
    const managerId = query.managerId || '';
    const purpose = query.purpose || '';
    const project = query.project || query.property || '';
    const siteVisitStatus = query.siteVisitStatus || '';

    if (activeTab && activeTab !== 'ALL') {
      if (activeTab === 'QUALIFIED' && !status) status = 'QUALIFIED';
      else if (activeTab === 'SITE_VISIT' && !stage) stage = 'SITE_VISIT';
      else if (activeTab === 'ACTIVE_NEGOTIATION' && !stage)
        stage = 'ACTIVE_NEGOTIATION';
      else if (activeTab === 'CLOSED_DEAL' && !stage) stage = 'CLOSED_DEAL';
      else if (activeTab === 'DISQUALIFIED' && !stage && !status)
        stage = 'DISQUALIFIED';
    }

    const conditions: any[] = [];

    if (siteVisitStatus && siteVisitStatus !== 'ALL') {
      const rawMatches = await this.prisma.$queryRawUnsafe<
        Array<{ leadId: string }>
      >(
        `
        SELECT sv.leadId
        FROM site_visits sv
        WHERE sv.status = ?
          AND sv.id = (
            SELECT sv2.id
            FROM site_visits sv2
            WHERE sv2.leadId = sv.leadId
            ORDER BY sv2.createdAt DESC, sv2.id DESC
            LIMIT 1
          )
      `,
        siteVisitStatus,
      );

      const matchingLeadIds = (rawMatches || []).map((r) => r.leadId);

      if (siteVisitStatus === 'DUE') {
        const leadsWithoutVisits = await this.prisma.lead.findMany({
          where: {
            stage: 'SITE_VISIT',
            isDeleted: false,
            siteVisits: { none: {} },
          },
          select: { id: true },
        });
        for (const l of leadsWithoutVisits) {
          if (!matchingLeadIds.includes(l.id)) {
            matchingLeadIds.push(l.id);
          }
        }
      }

      if (matchingLeadIds.length > 0) {
        conditions.push({ id: { in: matchingLeadIds } });
      } else {
        conditions.push({ id: '__NONE__' });
      }
    }

    if (project && project !== 'ALL') {
      conditions.push({ property: { contains: project } });
    }

    if (callStatus && callStatus !== 'ALL') {
      if (callStatus === 'NOT_RECORDED') {
        conditions.push({ callStatus: null });
      } else {
        conditions.push({ callStatus });
      }
    }

    if (source && source !== 'ALL') {
      conditions.push({ source: { contains: source } });
    }

    if (purpose && purpose !== 'ALL') {
      conditions.push({ purpose: { contains: purpose } });
    }

    if (salesRepId && salesRepId !== 'ALL') {
      if (salesRepId === 'UNASSIGNED') {
        conditions.push({ assignedSalesRepresentativeId: null });
      } else {
        conditions.push({ assignedSalesRepresentativeId: salesRepId });
      }
    }

    if (managerId && managerId !== 'ALL') {
      if (managerId === 'UNASSIGNED') {
        conditions.push({ assignedManagerId: null });
      } else {
        conditions.push({ assignedManagerId: managerId });
      }
    }

    if (status === 'DISQUALIFIED' || stage === 'DISQUALIFIED') {
      conditions.push({
        OR: [{ status: 'DISQUALIFIED' }, { stage: 'DISQUALIFIED' }],
      });
    } else {
      conditions.push({
        status: { not: 'DISQUALIFIED' },
        stage: { not: 'DISQUALIFIED' },
      });

      if (status && status !== 'ALL') {
        if (status === 'QUALIFIED' && (!stage || stage === 'ALL')) {
          conditions.push({
            status: 'QUALIFIED',
            stage: {
              notIn: [
                'SITE_VISIT',
                'ACTIVE_NEGOTIATION',
                'CLOSED_DEAL',
                'DISQUALIFIED',
              ],
            },
          });
        } else {
          conditions.push({ status });
        }
      }

      if (stage && stage !== 'ALL') {
        conditions.push({ stage });
      }
    }

    if (search) {
      conditions.push({
        OR: [
          { name: { contains: search } },
          { email: { contains: search } },
          { property: { contains: search } },
          { phone: { contains: search } },
          {
            assignedSalesRepresentative: {
              is: { name: { contains: search } },
            },
          },
          {
            assignedManager: {
              is: { name: { contains: search } },
            },
          },
        ],
      });
    }

    if (startDate || endDate) {
      const dateCond: Record<string, any> = {};
      if (startDate) dateCond.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateCond.lte = end;
      }
      conditions.push({
        OR: [
          { leadDate: dateCond },
          { AND: [{ leadDate: null }, { createdAt: dateCond }] },
        ],
      });
    }

    if (
      query.assistanceRequested === 'true' ||
      query.assistanceRequested === true
    ) {
      conditions.push({ assistanceRequested: true });
    }

    const where: Record<string, any> = { isDeleted: false };
    if (conditions.length > 0) {
      where.AND = conditions;
    }

    return { where, status, stage, activeTab };
  }

  async getLeads(query: Record<string, any>, user?: any) {
    await this.siteVisitsService.syncPendingSiteVisits();

    const page = parseInt(query.page, 10) || 1;
    const limit = parseInt(query.limit, 10) || 10;
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';
    const skip = (page - 1) * limit;

    const { where } = await this.buildLeadWhereClause(query);

    if (user?.role === 'SALES_REPRESENTATIVE') {
      where.AND = [
        ...(where.AND || []),
        { assignedSalesRepresentativeId: user.id },
      ];
    }

    const [total, leads] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          assignedManager: { select: { id: true, name: true, email: true } },
          assignedSalesRepresentative: {
            select: { id: true, name: true, email: true },
          },
          followUps: { orderBy: { createdAt: 'asc' } },
          siteVisits: { orderBy: { createdAt: 'asc' } },
          activities: { orderBy: { createdAt: 'asc' } },
        },
      }),
    ]);

    return {
      success: true,
      leads,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getLeadById(id: string, user?: any) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, isDeleted: false },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    if (
      user?.role === 'SALES_REPRESENTATIVE' &&
      lead.assignedSalesRepresentativeId !== user.id
    ) {
      throw new ForbiddenException(
        'Access denied. You can only view leads assigned to you.',
      );
    }

    return { success: true, lead };
  }

  async updateLeadStage(id: string, dto: UpdateLeadStageDto, user: any) {
    const {
      stage,
      dealValue,
      closingDate,
      notes,
      callStatus,
      callDuration,
      editingActivityId,
    } = dto;

    const existingLead = await this.prisma.lead.findUnique({ where: { id } });
    if (!existingLead) {
      throw new NotFoundException('Lead not found.');
    }

    if (
      user?.role === 'SALES_REPRESENTATIVE' &&
      existingLead.assignedSalesRepresentativeId !== user.id
    ) {
      throw new ForbiddenException(
        'Access denied. You can only update leads assigned to you.',
      );
    }

    const dataToUpdate: Record<string, any> = { stage };
    if (callStatus) dataToUpdate.callStatus = callStatus;
    if (callDuration) dataToUpdate.callDuration = callDuration;
    let parsedDealValue: number | null = null;
    let finalClosingDate: Date | null = null;

    if (stage === 'CLOSED_DEAL') {
      dataToUpdate.status = 'CLOSED_WON';
      parsedDealValue =
        dealValue !== undefined
          ? parseFloat(String(dealValue)) || null
          : parseFloat(existingLead.budget || '') || null;
      dataToUpdate.dealValue = parsedDealValue;
      finalClosingDate = closingDate ? new Date(closingDate) : new Date();
      dataToUpdate.closingDate = finalClosingDate;
    } else if (stage === 'DISQUALIFIED') {
      dataToUpdate.status = 'DISQUALIFIED';
    } else if (
      existingLead &&
      (existingLead.status === 'CLOSED_WON' ||
        existingLead.status === 'DISQUALIFIED' ||
        existingLead.status === 'CLOSED_LOST')
    ) {
      dataToUpdate.status = 'QUALIFIED';
    }

    const stageTitles: Record<string, string> = {
      NEW_LEAD: 'New Lead Registered',
      SITE_VISIT: 'Site Visit Stage',
      ACTIVE_NEGOTIATION: 'Active Negotiation Stage',
      CLOSED_DEAL: 'Closed Deal Finalized',
      DISQUALIFIED: 'Lead Disqualified / Lost',
    };

    let existingActivity: any = null;
    if (editingActivityId) {
      existingActivity = await this.prisma.leadActivity
        .findUnique({ where: { id: editingActivityId } })
        .catch(() => null);
    }
    if (!existingActivity && editingActivityId) {
      existingActivity = await this.prisma.leadActivity.findFirst({
        where: { leadId: id, type: stage },
        orderBy: { updatedAt: 'desc' },
      });
    }

    if (existingActivity && editingActivityId) {
      await this.prisma.leadActivity.update({
        where: { id: existingActivity.id },
        data: {
          dealValue: parsedDealValue,
          date:
            stage === 'CLOSED_DEAL'
              ? finalClosingDate || existingActivity.date || new Date()
              : existingActivity.date || new Date(),
          notes: notes !== undefined ? notes : existingActivity.notes,
          callStatus: callStatus || existingActivity.callStatus,
          callDuration: callDuration || existingActivity.callDuration,
          updatedAt: new Date(),
        },
      });
    } else {
      await this.prisma.leadActivity.create({
        data: {
          leadId: id,
          type: stage,
          title: stageTitles[stage] || `${stage} Stage`,
          dealValue: parsedDealValue,
          date:
            stage === 'CLOSED_DEAL'
              ? finalClosingDate || new Date()
              : new Date(),
          notes:
            notes ||
            (stage === 'ACTIVE_NEGOTIATION'
              ? 'Lead advanced to Active Negotiation stage.'
              : stage === 'CLOSED_DEAL'
                ? 'Transaction finalized and closed successfully.'
                : stage === 'SITE_VISIT'
                  ? 'Lead stage set to Site Visit.'
                  : null),
          callStatus: callStatus || existingLead.callStatus || null,
          callDuration: callDuration || existingLead.callDuration || null,
          createdById: user?.id || null,
        },
      });
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: dataToUpdate,
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } },
      },
    });

    return {
      success: true,
      message: `Lead stage updated to ${stage}`,
      lead: updatedLead,
    };
  }

  async getNegotiationLeads(user?: any) {
    const where: Record<string, any> = {
      stage: 'ACTIVE_NEGOTIATION',
      isDeleted: false,
    };
    if (user?.role === 'SALES_REPRESENTATIVE') {
      where.assignedSalesRepresentativeId = user.id;
    }

    const leads = await this.prisma.lead.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } },
      },
    });

    return { success: true, leads };
  }

  async getClosedDeals(user?: any) {
    const where: Record<string, any> = {
      stage: 'CLOSED_DEAL',
      isDeleted: false,
    };
    if (user?.role === 'SALES_REPRESENTATIVE') {
      where.assignedSalesRepresentativeId = user.id;
    }

    const leads = await this.prisma.lead.findMany({
      where,
      orderBy: { closingDate: 'desc' },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } },
      },
    });

    return { success: true, leads };
  }

  async deleteSingleLead(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    await this.prisma.lead.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    return { success: true, message: 'Lead deleted successfully.' };
  }

  async deleteAllLeads() {
    const result = await this.prisma.lead.updateMany({
      where: { isDeleted: false },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    return {
      success: true,
      message: `Successfully deleted ${result.count} leads.`,
      count: result.count,
    };
  }

  async deleteBulkLeads(ids: string[]) {
    const result = await this.prisma.lead.updateMany({
      where: { id: { in: ids }, isDeleted: false },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    return {
      success: true,
      message: `Successfully deleted ${result.count} selected lead(s).`,
      count: result.count,
    };
  }

  async assignLead(id: string, dto: AssignLeadDto, user?: any) {
    const { assignedManagerId, assignedSalesRepresentativeId } = dto;

    const existingLead = await this.prisma.lead.findUnique({ where: { id } });
    if (!existingLead) {
      throw new NotFoundException('Lead not found.');
    }

    const updateData: Record<string, any> = {};
    if (assignedManagerId !== undefined) {
      updateData.assignedManagerId = assignedManagerId || null;
    }
    if (assignedSalesRepresentativeId !== undefined) {
      updateData.assignedSalesRepresentativeId =
        assignedSalesRepresentativeId || null;
      if (
        assignedSalesRepresentativeId &&
        assignedSalesRepresentativeId !==
          existingLead.assignedSalesRepresentativeId
      ) {
        updateData.assignedAt = new Date();
      } else if (!assignedSalesRepresentativeId) {
        updateData.assignedAt = null;
      }
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: updateData,
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (
      assignedSalesRepresentativeId &&
      assignedSalesRepresentativeId !==
        existingLead.assignedSalesRepresentativeId
    ) {
      await this.sseService.createAndSendNotification({
        userId: assignedSalesRepresentativeId,
        type: 'NEW_LEAD_ASSIGNED',
        title: 'New Lead Assigned',
        message: `You have been assigned a new lead: "${updatedLead.name}" (${updatedLead.property || 'General Inquiry'}).`,
        link: '/sales/dashboard',
      });
    }

    this.leadMonitorService.triggerCheck();

    return {
      success: true,
      message: 'Lead assignment updated successfully.',
      lead: updatedLead,
    };
  }

  async assignBulkLeads(dto: AssignBulkLeadsDto) {
    const { leadIds, assignedManagerId, assignedSalesRepresentativeId } = dto;

    const updateData: Record<string, any> = {};
    if (assignedManagerId !== undefined) {
      updateData.assignedManagerId = assignedManagerId || null;
    }
    if (assignedSalesRepresentativeId !== undefined) {
      updateData.assignedSalesRepresentativeId =
        assignedSalesRepresentativeId || null;
      updateData.assignedAt = assignedSalesRepresentativeId ? new Date() : null;
    }

    const result = await this.prisma.lead.updateMany({
      where: { id: { in: leadIds }, isDeleted: false },
      data: updateData,
    });

    if (assignedSalesRepresentativeId && result.count > 0) {
      await this.sseService.createAndSendNotification({
        userId: assignedSalesRepresentativeId,
        type: 'NEW_LEAD_ASSIGNED',
        title: 'New Leads Assigned',
        message: `You have been assigned ${result.count} new lead(s). Check your dashboard to follow up.`,
        link: '/sales/dashboard',
      });
    }

    this.leadMonitorService.triggerCheck();

    return {
      success: true,
      message: `Successfully assigned ${result.count} leads.`,
      count: result.count,
    };
  }

  async getUncontactedReminders(user: any) {
    const userRole = user?.role || 'SALES_REPRESENTATIVE';
    const userId = user?.id;
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const whereClause: Record<string, any> = {
      isDeleted: false,
      assignedSalesRepresentativeId: { not: null },
      OR: [
        { callStatus: null },
        { callStatus: '' },
        { callStatus: 'NOT_RECORDED' },
        { callStatus: 'Not Recorded' },
      ],
    };

    if (userRole === 'SALES_REPRESENTATIVE') {
      whereClause.assignedSalesRepresentativeId = userId;
    } else if (userRole === 'MANAGER') {
      whereClause.OR = [...whereClause.OR, { assignedManagerId: userId }];
    }

    const leads = await this.prisma.lead.findMany({
      where: {
        AND: [
          whereClause,
          {
            OR: [
              { assignedAt: { lte: tenMinutesAgo } },
              {
                AND: [
                  { assignedAt: null },
                  { createdAt: { lte: tenMinutesAgo } },
                ],
              },
            ],
          },
        ],
      },
      include: {
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        assignedManager: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const reminders = leads.map((l) => {
      const assignmentTime = l.assignedAt || l.createdAt;
      const elapsedMs = Date.now() - new Date(assignmentTime).getTime();
      const elapsedMinutes = Math.floor(elapsedMs / (1000 * 60));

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

    return { success: true, reminders };
  }

  async getUnassignedReminders(user: any) {
    if (user?.role !== 'ADMIN') {
      return { success: true, reminders: [] };
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const leads = await this.prisma.lead.findMany({
      where: {
        isDeleted: false,
        assignedSalesRepresentativeId: null,
        createdAt: { lte: tenMinutesAgo },
        status: { notIn: ['DISQUALIFIED', 'CLOSED_WON'] },
        stage: { notIn: ['DISQUALIFIED', 'CLOSED_DEAL'] },
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const reminders = leads.map((l) => {
      const elapsedMs = Date.now() - new Date(l.createdAt).getTime();
      const elapsedMinutes = Math.floor(elapsedMs / (1000 * 60));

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

    return { success: true, reminders };
  }

  async getProjects(user: any) {
    const whereClause: Record<string, any> = {
      isDeleted: false,
      property: { not: null },
    };

    if (user?.role !== 'ADMIN' && user?.id) {
      whereClause.OR = [
        { assignedSalesRepresentativeId: user.id },
        { assignedManagerId: user.id },
      ];
    }

    const leads = await this.prisma.lead.findMany({
      where: whereClause,
      select: { property: true },
    });

    const projectsSet = new Set<string>();
    leads.forEach((l) => {
      if (l.property && l.property.trim()) {
        projectsSet.add(l.property.trim());
      }
    });

    return { success: true, projects: Array.from(projectsSet).sort() };
  }

  async getSources(user: any) {
    const whereClause: Record<string, any> = {
      isDeleted: false,
      source: { not: null },
    };

    if (user?.role !== 'ADMIN' && user?.id) {
      whereClause.OR = [
        { assignedSalesRepresentativeId: user.id },
        { assignedManagerId: user.id },
      ];
    }

    const leads = await this.prisma.lead.findMany({
      where: whereClause,
      select: { source: true },
    });

    const sourcesSet = new Set<string>();
    leads.forEach((l) => {
      if (l.source && l.source.trim()) {
        sourcesSet.add(l.source.trim());
      }
    });

    return { success: true, sources: Array.from(sourcesSet).sort() };
  }

  async exportLeadsExcel(query: Record<string, any>) {
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    const { where, status, stage, activeTab } =
      await this.buildLeadWhereClause(query);

    const leads = await this.prisma.lead.findMany({
      where,
      include: {
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        assignedManager: { select: { id: true, name: true, email: true } },
      },
      orderBy: { [sortBy]: sortOrder },
    });

    const headers = [
      'ID',
      'Client Name',
      'Phone',
      'Email',
      'Project / Property',
      'Budget',
      'Desired Size',
      'Purpose',
      'Holding Period',
      'Decision Maker',
      'Call Status',
      'Lead Source',
      'Status',
      'Stage',
      'Deal Value',
      'Assigned Sales Rep',
      'Sales Rep Email',
      'Assigned Manager',
      'Manager Email',
      'Follow Up Date',
      'Follow Up Notes',
      'Lead Date',
      'Created At',
    ];

    const rows = leads.map((lead) => [
      lead.id,
      lead.name || '',
      lead.phone || '',
      lead.email || '',
      lead.property || '',
      lead.budget !== null && lead.budget !== undefined ? lead.budget : '',
      lead.desiredPropertySize || '',
      lead.purpose || '',
      lead.holdingPeriod || '',
      lead.decisionMaker || '',
      lead.callStatus || '',
      lead.source || '',
      lead.status || '',
      lead.stage || '',
      lead.dealValue !== null && lead.dealValue !== undefined
        ? lead.dealValue
        : '',
      lead.assignedSalesRepresentative?.name || 'Unassigned',
      lead.assignedSalesRepresentative?.email || '',
      lead.assignedManager?.name || 'Unassigned',
      lead.assignedManager?.email || '',
      lead.followUpDate
        ? new Date(lead.followUpDate).toISOString().split('T')[0]
        : '',
      lead.followUpNotes || '',
      lead.leadDate ? new Date(lead.leadDate).toISOString().split('T')[0] : '',
      lead.createdAt
        ? new Date(lead.createdAt).toISOString().split('T')[0]
        : '',
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');

    const buffer = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
    }) as Buffer;

    const timestamp = new Date().toISOString().split('T')[0];
    const rawTag = activeTab || stage || status || 'all';
    const cleanTag = String(rawTag).toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const filename = `growthdesk_${cleanTag}_leads_${timestamp}.xlsx`;

    return { buffer, filename };
  }

  async requestAssistance(id: string, dto: RequestAssistanceDto, user: any) {
    const target = dto.assistanceTarget || 'ALL';
    const notesText = (dto.assistanceNotes || dto.notes || '').trim();

    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    if (
      user?.role === 'SALES_REPRESENTATIVE' &&
      lead.assignedSalesRepresentativeId !== user.id
    ) {
      throw new ForbiddenException(
        'Access denied. You can only request assistance for leads assigned to you.',
      );
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: {
        assistanceRequested: true,
        assistanceStatus: 'PENDING',
        assistanceTarget: target,
        assistanceNotes: notesText || null,
        assistanceRequestedAt: new Date(),
        assistanceRequestedById: user?.id || null,
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
      },
    });

    const currentUserId = user?.id;
    const currentUserName = user?.name || 'Sales Representative';
    const notifyUserIds = new Set<string>();

    if (target === 'ADMIN' || target === 'ALL' || target === 'BOTH') {
      const admins = await this.prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true },
      });
      admins.forEach((a) => {
        if (a.id !== currentUserId) notifyUserIds.add(a.id);
      });
    }

    if (target === 'MANAGER' || target === 'ALL' || target === 'BOTH') {
      if (lead.assignedManagerId && lead.assignedManagerId !== currentUserId) {
        notifyUserIds.add(lead.assignedManagerId);
      } else {
        const managers = await this.prisma.user.findMany({
          where: { role: 'MANAGER' },
          select: { id: true },
        });
        managers.forEach((m) => {
          if (m.id !== currentUserId) notifyUserIds.add(m.id);
        });
      }
    }

    const notePreview = notesText ? `: "${notesText}"` : '';
    const targetUsers = await this.prisma.user.findMany({
      where: { id: { in: Array.from(notifyUserIds) } },
      select: { id: true, role: true },
    });

    for (const targetUser of targetUsers) {
      const destLink =
        targetUser.role === 'MANAGER'
          ? `/manager?leadId=${lead.id}&search=${encodeURIComponent(lead.name)}`
          : `/admin/leads?leadId=${lead.id}&search=${encodeURIComponent(lead.name)}`;

      await this.sseService.createAndSendNotification({
        userId: targetUser.id,
        type: 'ASSISTANCE_REQUESTED',
        title: 'Assistance Requested on Lead',
        message: `${currentUserName} requested assistance on lead "${lead.name}" (${lead.property || 'General Inquiry'})${notePreview}`,
        link: destLink,
      });
    }

    return {
      success: true,
      message: 'Assistance request submitted and notifications sent.',
      lead: updatedLead,
    };
  }

  async resolveAssistance(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: {
        assistanceRequested: false,
        assistanceStatus: 'RESOLVED',
        assistanceResolvedAt: new Date(),
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: {
          select: { id: true, name: true, email: true },
        },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (lead.assistanceRequestedById) {
      await this.sseService.createAndSendNotification({
        userId: lead.assistanceRequestedById,
        type: 'ASSISTANCE_RESOLVED',
        title: 'Assistance Request Resolved',
        message: `Your assistance request for lead "${lead.name}" has been resolved.`,
        link: '/sales/dashboard',
      });
    }

    return {
      success: true,
      message: 'Assistance request marked as resolved.',
      lead: updatedLead,
    };
  }
}


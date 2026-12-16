import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LeadMonitorService } from '../notifications/lead-monitor.service';
import { QualifyLeadDto } from './dto/qualify-lead.dto';
import { SetFollowUpDto } from './dto/set-follow-up.dto';

@Injectable()
export class FollowUpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly leadMonitorService: LeadMonitorService,
  ) {}

  async getSalesLeads(query: Record<string, any>, user: any) {
    const page = parseInt(query.page, 10) || 1;
    const limit = parseInt(query.limit, 10) || 10;
    const search = query.search || '';
    const status = query.status || '';
    const stage = query.stage || '';
    const startDate = query.startDate;
    const endDate = query.endDate;
    const skip = (page - 1) * limit;

    const currentUserId = user?.id;
    const currentUserRole = user?.role;

    const whereClause: Record<string, any> = { isDeleted: false };

    if (currentUserRole === 'ADMIN') {
      if (query.salesRepId) {
        whereClause.assignedSalesRepresentativeId = query.salesRepId;
      }
    } else {
      whereClause.OR = [
        { assignedSalesRepresentativeId: currentUserId },
        { assignedManagerId: currentUserId },
      ];
    }

    const callStatus = query.callStatus || '';
    const source = query.source || '';
    const purpose = query.purpose || '';
    const project = query.project || query.property || '';
    const siteVisitStatus = query.siteVisitStatus || '';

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

    if (project && project !== 'ALL') {
      conditions.push({ property: { contains: project } });
    }

    if (purpose && purpose !== 'ALL') {
      conditions.push({ purpose: { contains: purpose } });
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
        if (stage === 'FOLLOW_UP') {
          conditions.push({
            OR: [
              { followUps: { some: {} } },
              { followUpDate: { not: null } },
            ],
          });
        } else {
          conditions.push({ stage });
        }
      }
    }

    if (search) {
      conditions.push({
        OR: [
          { name: { contains: search } },
          { email: { contains: search } },
          { property: { contains: search } },
          { phone: { contains: search } },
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
      conditions.push({ leadDate: dateCond });
    }

    if (
      query.assistanceRequested === 'true' ||
      query.assistanceRequested === true
    ) {
      conditions.push({ assistanceRequested: true });
    }

    if (conditions.length > 0) {
      whereClause.AND = conditions;
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    const [total, leads] = await Promise.all([
      this.prisma.lead.count({ where: whereClause }),
      this.prisma.lead.findMany({
        where: whereClause,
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

  async qualifySalesLead(id: string, dto: QualifyLeadDto, user: any) {
    const {
      callStatus,
      callDuration,
      budget,
      desiredPropertySize,
      holdingPeriod,
      purpose,
      decisionMaker,
      followUpDate,
      followUpNotes,
      firstResponseComment,
      comment,
    } = dto;

    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    if (
      user?.role === 'SALES_REPRESENTATIVE' &&
      lead.assignedSalesRepresentativeId !== user.id
    ) {
      throw new ForbiddenException(
        'Access denied. You can only update leads assigned to you.',
      );
    }

    const finalFirstResponseComment =
      firstResponseComment !== undefined
        ? firstResponseComment
          ? String(firstResponseComment).trim()
          : null
        : comment !== undefined
          ? comment
            ? String(comment).trim()
            : null
          : lead.firstResponseComment;

    const parsedBudget =
      budget !== undefined && budget !== null && budget !== ''
        ? String(budget).trim()
        : lead.budget;

    const finalBudget = parsedBudget || null;
    const finalSize =
      desiredPropertySize !== undefined
        ? desiredPropertySize
          ? String(desiredPropertySize).trim()
          : null
        : lead.desiredPropertySize;
    const finalHolding =
      holdingPeriod !== undefined
        ? holdingPeriod
          ? String(holdingPeriod).trim()
          : null
        : lead.holdingPeriod;
    const finalPurpose =
      purpose !== undefined
        ? purpose
          ? String(purpose).trim()
          : null
        : lead.purpose;
    const finalDecisionMaker =
      decisionMaker !== undefined
        ? decisionMaker
          ? String(decisionMaker).trim()
          : null
        : lead.decisionMaker;

    let filledCount = 0;
    if (finalBudget) filledCount++;
    if (finalSize && finalSize.length > 0) filledCount++;
    if (finalHolding && finalHolding.length > 0) filledCount++;
    if (finalPurpose && finalPurpose.length > 0) filledCount++;
    if (finalDecisionMaker && finalDecisionMaker.length > 0) filledCount++;

    let newStatus = lead.status;
    let finalFollowUpDate = lead.followUpDate;
    let finalFollowUpNotes = lead.followUpNotes;

    if (followUpDate) {
      const customDate = new Date(followUpDate);
      if (!isNaN(customDate.getTime())) {
        finalFollowUpDate = customDate;
        finalFollowUpNotes =
          followUpNotes !== undefined ? followUpNotes : lead.followUpNotes;

        const editingActivityId = dto.editingActivityId;
        const followUpId = dto.followUpId;

        if (editingActivityId || followUpId) {
          let existingFollowUp: any = null;
          if (followUpId) {
            existingFollowUp = await this.prisma.followUp
              .findUnique({ where: { id: followUpId } })
              .catch(() => null);
          }
          if (!existingFollowUp) {
            existingFollowUp = await this.prisma.followUp.findFirst({
              where: { leadId: id },
              orderBy: { updatedAt: 'desc' },
            });
          }

          if (existingFollowUp) {
            await this.prisma.followUp.update({
              where: { id: existingFollowUp.id },
              data: {
                followUpDate: finalFollowUpDate,
                notes: finalFollowUpNotes,
                callStatus: callStatus || lead.callStatus,
                callDuration: callDuration || lead.callDuration,
                updatedAt: new Date(),
              },
            });
          }

          let existingActivity: any = null;
          if (editingActivityId) {
            existingActivity = await this.prisma.leadActivity
              .findUnique({ where: { id: editingActivityId } })
              .catch(() => null);
          }
          if (!existingActivity) {
            existingActivity = await this.prisma.leadActivity.findFirst({
              where: { leadId: id, type: 'FOLLOW_UP' },
              orderBy: { updatedAt: 'desc' },
            });
          }

          if (existingActivity) {
            await this.prisma.leadActivity.update({
              where: { id: existingActivity.id },
              data: {
                date: finalFollowUpDate,
                notes: finalFollowUpNotes,
                callStatus: callStatus || lead.callStatus,
                callDuration: callDuration || lead.callDuration,
                updatedAt: new Date(),
              },
            });
          }
        } else {
          await this.prisma.followUp.create({
            data: {
              leadId: id,
              followUpDate: finalFollowUpDate,
              notes: finalFollowUpNotes,
              callStatus: callStatus || lead.callStatus,
              callDuration: callDuration || lead.callDuration,
            },
          });

          await this.prisma.leadActivity.create({
            data: {
              leadId: id,
              type: 'FOLLOW_UP',
              title: 'Follow-Up Call Scheduled',
              date: finalFollowUpDate,
              notes: finalFollowUpNotes,
              callStatus: callStatus || lead.callStatus,
              callDuration: callDuration || lead.callDuration,
              createdById: user?.id || null,
            },
          });
        }
      }
    }

    const isFirstResponse = dto.isFirstResponse !== false;

    if (isFirstResponse) {
      const qualNotesParts: string[] = [];
      if (finalBudget) qualNotesParts.push(`Budget: ${finalBudget}`);
      if (finalSize) qualNotesParts.push(`Size: ${finalSize}`);
      if (finalPurpose) qualNotesParts.push(`Purpose: ${finalPurpose}`);
      if (finalHolding) qualNotesParts.push(`Holding: ${finalHolding}`);
      if (finalDecisionMaker)
        qualNotesParts.push(`Decision Maker: ${finalDecisionMaker}`);

      let qualNotesSummary = qualNotesParts.join(' • ');
      if (finalFirstResponseComment) {
        qualNotesSummary = qualNotesSummary
          ? `${qualNotesSummary}\nComment: ${finalFirstResponseComment}`
          : `Comment: ${finalFirstResponseComment}`;
      }
      if (!qualNotesSummary) qualNotesSummary = 'First response submitted';

      const existingFirstResponse = await this.prisma.leadActivity.findFirst({
        where: { leadId: id, type: 'FIRST_RESPONSE' },
        orderBy: { createdAt: 'desc' },
      });

      if (existingFirstResponse) {
        await this.prisma.leadActivity.update({
          where: { id: existingFirstResponse.id },
          data: {
            callStatus: callStatus || lead.callStatus || 'Not Recorded',
            callDuration: callDuration || lead.callDuration || 'N/A',
            notes: qualNotesSummary,
            updatedAt: new Date(),
          },
        });
        await this.prisma.leadActivity.deleteMany({
          where: {
            leadId: id,
            type: 'FIRST_RESPONSE',
            id: { not: existingFirstResponse.id },
          },
        });
      } else {
        await this.prisma.leadActivity.create({
          data: {
            leadId: id,
            type: 'FIRST_RESPONSE',
            title: 'First Response',
            date: new Date(),
            callStatus: callStatus || lead.callStatus || 'Not Recorded',
            callDuration: callDuration || lead.callDuration || 'N/A',
            notes: qualNotesSummary,
            createdById: user?.id || null,
          },
        });
      }

      if (filledCount >= 3) {
        newStatus = 'QUALIFIED';
      } else if (callStatus === 'Connected' && lead.status === 'NEW') {
        newStatus = 'CONTACTED';
      }
    }

    let assistanceUpdate: Record<string, any> = {};
    const isRequestingAssistance =
      dto.action === 'REQUEST_ASSISTANCE' || dto.assistanceRequested === true;

    if (isRequestingAssistance) {
      const target = dto.assistanceTarget || 'ALL';
      const notes = dto.assistanceNotes ? dto.assistanceNotes.trim() : '';
      assistanceUpdate = {
        assistanceRequested: true,
        assistanceStatus: 'PENDING',
        assistanceTarget: target,
        assistanceNotes: notes,
        assistanceRequestedAt: new Date(),
        assistanceRequestedById: user?.id || null,
      };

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

      const notePreview = notes ? `: "${notes}"` : '';
      const targetUsers = await this.prisma.user.findMany({
        where: { id: { in: Array.from(notifyUserIds) } },
        select: { id: true, role: true },
      });

      for (const targetUser of targetUsers) {
        try {
          const destLink =
            targetUser.role === 'MANAGER'
              ? `/manager?leadId=${lead.id}&search=${encodeURIComponent(lead.name)}`
              : `/admin/leads?leadId=${lead.id}&search=${encodeURIComponent(lead.name)}`;

          await this.prisma.notification.create({
            data: {
              userId: targetUser.id,
              type: 'ASSISTANCE_REQUESTED',
              title: 'Assistance Requested on Lead',
              message: `${currentUserName} requested assistance on lead "${lead.name}" (${lead.property || 'General Inquiry'})${notePreview}`,
              link: destLink,
            },
          });
        } catch (nErr) {
          console.error(
            'Failed to create assistance notification in qualifySalesLead:',
            nErr,
          );
        }
      }
    }

    const leadUpdateData: Record<string, any> = {
      followUpDate: finalFollowUpDate,
      followUpNotes: finalFollowUpNotes,
      ...assistanceUpdate,
    };

    if (callStatus) leadUpdateData.callStatus = callStatus;
    if (callDuration) leadUpdateData.callDuration = callDuration;

    if (isFirstResponse) {
      leadUpdateData.callStatus = callStatus || lead.callStatus;
      leadUpdateData.callDuration = callDuration || lead.callDuration;
      leadUpdateData.budget = finalBudget;
      leadUpdateData.desiredPropertySize = finalSize;
      leadUpdateData.holdingPeriod = finalHolding;
      leadUpdateData.purpose = finalPurpose;
      leadUpdateData.decisionMaker = finalDecisionMaker;
      leadUpdateData.status = newStatus;
      leadUpdateData.firstResponseComment = finalFirstResponseComment;
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: leadUpdateData,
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

    this.leadMonitorService.triggerCheck();

    return {
      success: true,
      message: isRequestingAssistance
        ? 'Lead qualification saved and assistance requested from Admin/Manager.'
        : `Lead call & qualification details saved. Status updated to ${newStatus}.`,
      lead: updatedLead,
      filledCount,
    };
  }

  async setFollowUpDate(id: string, dto: SetFollowUpDto, user: any) {
    const { followUpDate, followUpNotes, callStatus, callDuration } = dto;

    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    if (
      user?.role === 'SALES_REPRESENTATIVE' &&
      lead.assignedSalesRepresentativeId !== user.id
    ) {
      throw new ForbiddenException(
        'Access denied. You can only update leads assigned to you.',
      );
    }

    let finalDate: Date;
    if (followUpDate) {
      finalDate = new Date(followUpDate);
      if (isNaN(finalDate.getTime())) {
        throw new BadRequestException('Invalid follow-up date format.');
      }
    } else {
      finalDate = new Date(Date.now() + 48 * 60 * 60 * 1000);
    }

    const notesToSave =
      followUpNotes !== undefined ? followUpNotes : lead.followUpNotes;
    const finalCallStatus = callStatus || lead.callStatus;
    const finalCallDuration = callDuration || lead.callDuration;

    const { editingActivityId, followUpId } = dto;

    if (editingActivityId || followUpId) {
      let existingFollowUp: any = null;
      if (followUpId) {
        existingFollowUp = await this.prisma.followUp
          .findUnique({ where: { id: followUpId } })
          .catch(() => null);
      }
      if (!existingFollowUp) {
        existingFollowUp = await this.prisma.followUp.findFirst({
          where: { leadId: id },
          orderBy: { updatedAt: 'desc' },
        });
      }

      if (existingFollowUp) {
        await this.prisma.followUp.update({
          where: { id: existingFollowUp.id },
          data: {
            followUpDate: finalDate,
            notes: notesToSave,
            callStatus: finalCallStatus,
            callDuration: finalCallDuration,
            updatedAt: new Date(),
          },
        });
      }

      let existingActivity: any = null;
      if (editingActivityId) {
        existingActivity = await this.prisma.leadActivity
          .findUnique({ where: { id: editingActivityId } })
          .catch(() => null);
      }
      if (!existingActivity) {
        existingActivity = await this.prisma.leadActivity.findFirst({
          where: { leadId: id, type: 'FOLLOW_UP' },
          orderBy: { updatedAt: 'desc' },
        });
      }

      if (existingActivity) {
        await this.prisma.leadActivity.update({
          where: { id: existingActivity.id },
          data: {
            date: finalDate,
            notes: notesToSave,
            callStatus: finalCallStatus,
            callDuration: finalCallDuration,
            updatedAt: new Date(),
          },
        });
      }
    } else {
      await this.prisma.followUp.create({
        data: {
          leadId: id,
          followUpDate: finalDate,
          notes: notesToSave,
          callStatus: finalCallStatus,
          callDuration: finalCallDuration,
        },
      });

      await this.prisma.leadActivity.create({
        data: {
          leadId: id,
          type: 'FOLLOW_UP',
          title: 'Follow-Up Call Scheduled',
          date: finalDate,
          notes: notesToSave,
          callStatus: finalCallStatus,
          callDuration: finalCallDuration,
          createdById: user?.id || null,
        },
      });
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: {
        followUpDate: finalDate,
        followUpNotes: notesToSave,
      },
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
      message: `Follow-up scheduled for ${finalDate.toLocaleString()}`,
      lead: updatedLead,
    };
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

    return {
      success: true,
      projects: Array.from(projectsSet).sort(),
    };
  }
}


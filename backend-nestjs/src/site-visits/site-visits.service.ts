import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSiteVisitDto } from './dto/create-site-visit.dto';

@Injectable()
export class SiteVisitsService {
  constructor(private readonly prisma: PrismaService) {}

  computeSiteVisitTargetDate(
    scheduledDate: string | Date,
    scheduledTime?: string | null,
  ): Date | null {
    if (!scheduledDate) return null;

    let datePart = '';
    if (typeof scheduledDate === 'string') {
      datePart = scheduledDate.split('T')[0].trim();
    } else if (scheduledDate instanceof Date) {
      if (isNaN(scheduledDate.getTime())) return null;
      const pad = (n: number) => String(n).padStart(2, '0');
      if (
        scheduledDate.getUTCHours() === 0 &&
        scheduledDate.getUTCMinutes() === 0
      ) {
        datePart = `${scheduledDate.getUTCFullYear()}-${pad(scheduledDate.getUTCMonth() + 1)}-${pad(scheduledDate.getUTCDate())}`;
      } else {
        datePart = `${scheduledDate.getFullYear()}-${pad(scheduledDate.getMonth() + 1)}-${pad(scheduledDate.getDate())}`;
      }
    } else {
      const d = new Date(scheduledDate as any);
      if (isNaN(d.getTime())) return null;
      datePart = d.toISOString().split('T')[0];
    }

    const parts = datePart.split('-');
    if (parts.length < 3) return null;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);

    if (!year || !month || !day) return null;

    if (
      scheduledTime &&
      typeof scheduledTime === 'string' &&
      scheduledTime.trim() !== ''
    ) {
      const timeParts = scheduledTime.trim().split(':');
      const hours = parseInt(timeParts[0], 10) || 0;
      const minutes = parseInt(timeParts[1], 10) || 0;
      const seconds = parseInt(timeParts[2], 10) || 0;
      return new Date(year, month - 1, day, hours, minutes, seconds, 0);
    }

    return new Date(year, month - 1, day, 23, 59, 59, 999);
  }

  async syncPendingSiteVisits() {
    try {
      const now = new Date();

      const visits = await this.prisma.siteVisit.findMany({
        where: { status: { in: ['DUE', 'PENDING'] } },
        include: { lead: { include: { siteVisits: true } } },
      });

      for (const visit of visits) {
        const targetDateTime = this.computeSiteVisitTargetDate(
          visit.scheduledDate,
          visit.scheduledTime,
        );
        if (!targetDateTime) continue;

        if (targetDateTime > now) {
          if (visit.status === 'PENDING') {
            await this.prisma.siteVisit.update({
              where: { id: visit.id },
              data: { status: 'DUE' },
            });

            await this.prisma.leadActivity
              .updateMany({
                where: {
                  leadId: visit.leadId,
                  type: 'SITE_VISIT',
                  OR: [
                    { title: { contains: visit.id } },
                    { title: 'Site Visit Status: PENDING' },
                  ],
                },
                data: {
                  status: 'DUE',
                  title: `Site Visit Scheduled (DUE) [ref:${visit.id}]`,
                },
              })
              .catch(() => {});
          }
        } else if (visit.status === 'DUE') {
          const otherPendingCount = (visit.lead?.siteVisits || []).filter(
            (v) => v.id !== visit.id && v.status === 'PENDING',
          ).length;
          const totalPendingCount = otherPendingCount + 1;
          const targetStatus = totalPendingCount >= 5 ? 'NOT_DONE' : 'PENDING';

          await this.prisma.siteVisit.update({
            where: { id: visit.id },
            data: { status: targetStatus },
          });

          const existingActivity = await this.prisma.leadActivity.findFirst({
            where: {
              leadId: visit.leadId,
              type: 'SITE_VISIT',
              title: { contains: visit.id },
            },
          });

          if (existingActivity) {
            await this.prisma.leadActivity.update({
              where: { id: existingActivity.id },
              data: {
                status: targetStatus,
                title: `Site Visit Scheduled (${targetStatus}) [ref:${visit.id}]`,
              },
            });
          } else {
            await this.prisma.leadActivity.create({
              data: {
                leadId: visit.leadId,
                type: 'SITE_VISIT',
                title: `Site Visit Scheduled (${targetStatus}) [ref:${visit.id}]`,
                property: visit.property,
                date: visit.scheduledDate,
                scheduledTime: visit.scheduledTime,
                status: targetStatus,
                notes:
                  targetStatus === 'NOT_DONE'
                    ? 'Site visit automatically marked as NOT DONE after 5 pending site visit occurrences.'
                    : `Site visit reached scheduled date and time without completion (Pending attempt: ${totalPendingCount}/5).`,
              },
            });
          }
        }
      }
    } catch (err) {
      console.error('Error in syncPendingSiteVisits:', err);
    }
  }

  async createSiteVisit(dto: CreateSiteVisitDto, user: any) {
    const {
      leadId,
      property,
      scheduledDate,
      scheduledTime,
      status,
      notes,
      callStatus,
      callDuration,
      editingActivityId,
      visitId,
    } = dto;

    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: { siteVisits: true },
    });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    if (
      user?.role === 'SALES_REPRESENTATIVE' &&
      lead.assignedSalesRepresentativeId !== user.id
    ) {
      throw new ForbiddenException(
        'Access denied. You can only schedule site visits for leads assigned to you.',
      );
    }

    const now = new Date();
    const targetDateTime = this.computeSiteVisitTargetDate(
      scheduledDate,
      scheduledTime,
    );

    let initialStatus: any = 'DUE';
    if (status === 'COMPLETED' || status === 'NOT_DONE') {
      initialStatus = status;
    } else if (targetDateTime && targetDateTime <= now) {
      initialStatus = 'PENDING';
      const pendingCount =
        (lead.siteVisits || []).filter((v) => v.status === 'PENDING').length +
        1;
      if (pendingCount >= 5) {
        initialStatus = 'NOT_DONE';
      }
    }

    const targetProperty = property || lead.property || 'Default Property';

    if (editingActivityId || visitId) {
      let existingVisit: any = null;
      if (visitId) {
        existingVisit = await this.prisma.siteVisit
          .findUnique({ where: { id: visitId } })
          .catch(() => null);
      }
      if (!existingVisit && editingActivityId) {
        existingVisit = await this.prisma.siteVisit.findFirst({
          where: { leadId },
          orderBy: { updatedAt: 'desc' },
        });
      }

      if (existingVisit) {
        await this.prisma.siteVisit.update({
          where: { id: existingVisit.id },
          data: {
            property: targetProperty,
            scheduledDate: new Date(scheduledDate),
            scheduledTime: scheduledTime || null,
            status: initialStatus,
            notes: notes || null,
            callStatus: callStatus || lead.callStatus || null,
            callDuration: callDuration || lead.callDuration || null,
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
          where: { leadId, type: 'SITE_VISIT' },
          orderBy: { updatedAt: 'desc' },
        });
      }

      if (existingActivity) {
        await this.prisma.leadActivity.update({
          where: { id: existingActivity.id },
          data: {
            property: targetProperty,
            date: new Date(scheduledDate),
            scheduledTime: scheduledTime || null,
            status: initialStatus,
            notes: notes || null,
            callStatus: callStatus || lead.callStatus || null,
            callDuration: callDuration || lead.callDuration || null,
            updatedAt: new Date(),
          },
        });
      }

      const leadUpdateData: Record<string, any> = { stage: 'SITE_VISIT' };
      if (callStatus) leadUpdateData.callStatus = callStatus;
      if (callDuration) leadUpdateData.callDuration = callDuration;

      const updatedLead = await this.prisma.lead.update({
        where: { id: leadId },
        data: leadUpdateData,
        include: {
          assignedManager: { select: { id: true, name: true, email: true } },
          assignedSalesRepresentative: {
            select: { id: true, name: true, email: true },
          },
          siteVisits: true,
        },
      });

      return {
        statusCode: 200,
        body: {
          success: true,
          message: 'Site visit updated successfully.',
          siteVisit: existingVisit,
          lead: updatedLead,
        },
      };
    }

    const siteVisit = await this.prisma.siteVisit.create({
      data: {
        leadId,
        property: targetProperty,
        scheduledDate: new Date(scheduledDate),
        scheduledTime: scheduledTime || null,
        status: initialStatus,
        notes: notes || null,
        callStatus: callStatus || lead.callStatus || null,
        callDuration: callDuration || lead.callDuration || null,
      },
      include: {
        lead: {
          include: {
            assignedManager: { select: { id: true, name: true, email: true } },
            assignedSalesRepresentative: {
              select: { id: true, name: true, email: true },
            },
            siteVisits: true,
          },
        },
      },
    });

    await this.prisma.leadActivity.create({
      data: {
        leadId,
        type: 'SITE_VISIT',
        title: `Site Visit Scheduled (${initialStatus}) [ref:${siteVisit.id}]`,
        property: targetProperty,
        date: new Date(scheduledDate),
        scheduledTime: scheduledTime || null,
        status: initialStatus,
        notes: notes || null,
        callStatus: callStatus || lead.callStatus || null,
        callDuration: callDuration || lead.callDuration || null,
        createdById: user?.id || null,
      },
    });

    const leadUpdateData: Record<string, any> = { stage: 'SITE_VISIT' };
    if (callStatus) leadUpdateData.callStatus = callStatus;
    if (callDuration) leadUpdateData.callDuration = callDuration;
    await this.prisma.lead.update({
      where: { id: leadId },
      data: leadUpdateData,
    });

    return {
      statusCode: 201,
      body: {
        success: true,
        message: 'Site visit scheduled successfully.',
        siteVisit,
      },
    };
  }

  async getSiteVisits(query: Record<string, any>, user?: any) {
    await this.syncPendingSiteVisits();

    const { status, search, stage, project } = query;

    const leadCondition: Record<string, any> = { isDeleted: false };
    if (user?.role === 'SALES_REPRESENTATIVE') {
      leadCondition.assignedSalesRepresentativeId = user.id;
    }
    if (stage && stage !== 'ALL') leadCondition.stage = stage;
    if (project && project !== 'ALL')
      leadCondition.property = { contains: project };

    const where: Record<string, any> = { lead: leadCondition };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { property: { contains: search } },
        { lead: { name: { contains: search } } },
      ];
    }

    const siteVisits = await this.prisma.siteVisit.findMany({
      where,
      orderBy: { scheduledDate: 'desc' },
      include: {
        lead: {
          include: {
            assignedManager: { select: { id: true, name: true, email: true } },
            assignedSalesRepresentative: {
              select: { id: true, name: true, email: true },
            },
            siteVisits: true,
          },
        },
      },
    });

    const siteVisitLeads = await this.prisma.lead.findMany({
      where: leadCondition,
      include: { siteVisits: { orderBy: { createdAt: 'desc' } } },
    });

    let due = 0;
    let pending = 0;
    let completed = 0;
    let notDone = 0;

    for (const l of siteVisitLeads) {
      const topVisit =
        l.siteVisits && l.siteVisits.length > 0 ? l.siteVisits[0] : null;
      const topStatus = topVisit ? topVisit.status : 'DUE';
      if (topStatus === 'DUE') due++;
      else if (topStatus === 'PENDING') pending++;
      else if (topStatus === 'COMPLETED') completed++;
      else if (topStatus === 'NOT_DONE') notDone++;
    }

    return {
      success: true,
      siteVisits,
      metrics: {
        due,
        pending,
        completed,
        notDone,
        total: siteVisitLeads.length,
      },
    };
  }

  async updateSiteVisitStatus(id: string, status: string, notes?: string) {
    const validStatuses = ['DUE', 'PENDING', 'COMPLETED', 'NOT_DONE'];
    if (!validStatuses.includes(status)) {
      throw new BadRequestException(`Invalid status: ${status}`);
    }

    let existingVisit: any = await this.prisma.siteVisit.findUnique({
      where: { id },
      include: { lead: { include: { siteVisits: true } } },
    });

    let matchedActivity: any = null;

    if (!existingVisit) {
      matchedActivity = await this.prisma.leadActivity.findUnique({
        where: { id },
        include: { lead: { include: { siteVisits: true } } },
      });

      if (matchedActivity) {
        const refMatch = matchedActivity.title?.match(/\[ref:([^\]]+)\]/);
        if (refMatch) {
          existingVisit = await this.prisma.siteVisit.findUnique({
            where: { id: refMatch[1] },
            include: { lead: { include: { siteVisits: true } } },
          });
        }

        if (!existingVisit && matchedActivity.leadId) {
          const allActivities = await this.prisma.leadActivity.findMany({
            where: { leadId: matchedActivity.leadId, type: 'SITE_VISIT' },
            orderBy: { createdAt: 'asc' },
          });
          const actIndex = allActivities.findIndex(
            (a) => a.id === matchedActivity.id,
          );
          const leadVisits = (matchedActivity.lead?.siteVisits || [])
            .slice()
            .sort(
              (a: any, b: any) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime(),
            );
          if (actIndex !== -1 && leadVisits[actIndex]) {
            existingVisit = await this.prisma.siteVisit.findUnique({
              where: { id: leadVisits[actIndex].id },
              include: { lead: { include: { siteVisits: true } } },
            });
          }
        }

        if (!existingVisit && matchedActivity.leadId) {
          existingVisit = await this.prisma.siteVisit.create({
            data: {
              leadId: matchedActivity.leadId,
              property:
                matchedActivity.property ||
                matchedActivity.lead?.property ||
                'General Inquiry',
              scheduledDate: matchedActivity.date || new Date(),
              scheduledTime: matchedActivity.scheduledTime || null,
              status: status as any,
              notes: matchedActivity.notes || null,
              callStatus: matchedActivity.callStatus || null,
              callDuration: matchedActivity.callDuration || null,
            },
            include: { lead: { include: { siteVisits: true } } },
          });
        }
      }
    }

    if (!existingVisit) {
      throw new NotFoundException('Site visit not found');
    }

    let finalStatus = status;
    if (status === 'PENDING') {
      const otherPendingCount = (existingVisit.lead?.siteVisits || []).filter(
        (v: any) => v.id !== existingVisit.id && v.status === 'PENDING',
      ).length;
      if (otherPendingCount + 1 >= 5) {
        finalStatus = 'NOT_DONE';
      }
    }

    const dataToUpdate: Record<string, any> = { status: finalStatus };
    if (notes !== undefined) dataToUpdate.notes = notes;

    const siteVisit = await this.prisma.siteVisit.update({
      where: { id: existingVisit.id },
      data: dataToUpdate,
      include: {
        lead: {
          include: {
            assignedManager: { select: { id: true, name: true, email: true } },
            assignedSalesRepresentative: {
              select: { id: true, name: true, email: true },
            },
            siteVisits: true,
          },
        },
      },
    });

    if (matchedActivity) {
      await this.prisma.leadActivity
        .update({
          where: { id: matchedActivity.id },
          data: {
            status: finalStatus,
            title: `Site Visit Scheduled (${finalStatus}) [ref:${existingVisit.id}]`,
            updatedAt: new Date(),
          },
        })
        .catch(() => {});
    } else {
      let targetActivity = await this.prisma.leadActivity.findFirst({
        where: {
          leadId: existingVisit.leadId,
          type: 'SITE_VISIT',
          title: { contains: existingVisit.id },
        },
      });

      if (!targetActivity) {
        const allVisits = await this.prisma.siteVisit.findMany({
          where: { leadId: existingVisit.leadId },
          orderBy: { createdAt: 'asc' },
        });
        const visitIndex = allVisits.findIndex(
          (v) => v.id === existingVisit.id,
        );
        if (visitIndex !== -1) {
          const allActivities = await this.prisma.leadActivity.findMany({
            where: { leadId: existingVisit.leadId, type: 'SITE_VISIT' },
            orderBy: { createdAt: 'asc' },
          });
          if (allActivities[visitIndex]) {
            targetActivity = allActivities[visitIndex];
          }
        }
      }

      if (targetActivity) {
        await this.prisma.leadActivity
          .update({
            where: { id: targetActivity.id },
            data: {
              status: finalStatus,
              title: `Site Visit Scheduled (${finalStatus}) [ref:${existingVisit.id}]`,
              updatedAt: new Date(),
            },
          })
          .catch(() => {});
      }
    }

    return {
      success: true,
      message: `Site visit status updated to ${finalStatus}`,
      siteVisit,
    };
  }

  async deleteSiteVisit(id: string) {
    const siteVisit = await this.prisma.siteVisit.findUnique({
      where: { id },
    });
    if (!siteVisit) {
      throw new NotFoundException('Site visit record not found.');
    }

    await this.prisma.siteVisit.delete({ where: { id } });

    return {
      success: true,
      message: 'Site visit record deleted successfully.',
    };
  }
}


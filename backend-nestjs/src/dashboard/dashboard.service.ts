import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  getHealth() {
    return {
      status: 'online',
      system: 'Growth Desk API (NestJS)',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }

  async getSidebarStageAnalytics(query: Record<string, any>, user?: any) {
    const { startDate, endDate, period } = query;
    const where: Record<string, any> = { isDeleted: false };

    if (user?.role === 'SALES_REPRESENTATIVE') {
      where.assignedSalesRepresentativeId = user.id;
    }

    let sDate = startDate;
    let eDate = endDate;

    if (period === 'LAST_3_MONTHS' && !sDate && !eDate) {
      const now = new Date();
      const past3Months = new Date(now);
      past3Months.setMonth(now.getMonth() - 3);
      sDate = past3Months.toISOString().split('T')[0];
      eDate = now.toISOString().split('T')[0];
    }

    if (sDate || eDate) {
      const dateFilter: Record<string, any> = {};
      if (sDate) dateFilter.gte = new Date(sDate);
      if (eDate) {
        const end = new Date(eDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.OR = [
        { leadDate: dateFilter },
        { AND: [{ leadDate: null }, { createdAt: dateFilter }] },
      ];
    }

    const leads = await this.prisma.lead.findMany({
      where,
      select: { id: true, status: true, stage: true },
    });

    const totalLeads = leads.length;

    let qualifiedCount = 0;
    let siteVisitCount = 0;
    let negotiationCount = 0;
    let closedDealCount = 0;
    let disqualifiedCount = 0;

    leads.forEach((l) => {
      const isClosed =
        l.stage === 'CLOSED_DEAL' || l.status === 'CLOSED_WON';
      const isDisqualified =
        l.stage === 'DISQUALIFIED' ||
        l.status === 'DISQUALIFIED' ||
        l.status === 'CLOSED_LOST';
      const isNegotiation = l.stage === 'ACTIVE_NEGOTIATION' || isClosed;
      const isSiteVisit = l.stage === 'SITE_VISIT' || isNegotiation || isClosed;
      const isQualified =
        l.status === 'QUALIFIED' ||
        (l.stage as string) === 'QUALIFIED' ||
        isSiteVisit ||
        isNegotiation ||
        isClosed;

      if (isClosed) closedDealCount++;
      if (isDisqualified) disqualifiedCount++;
      if (isNegotiation) negotiationCount++;
      if (isSiteVisit) siteVisitCount++;
      if (isQualified) qualifiedCount++;
    });

    const calcPct = (count: number) => {
      if (totalLeads === 0) return '0%';
      const pct = Math.round((count / totalLeads) * 100);
      return `${pct}%`;
    };

    return {
      success: true,
      totalLeads,
      counts: {
        all: totalLeads,
        qualified: qualifiedCount,
        siteVisits: siteVisitCount,
        negotiation: negotiationCount,
        closedDeals: closedDealCount,
        disqualified: disqualifiedCount,
      },
      analytics: {
        allLeads: '100%',
        qualified: calcPct(qualifiedCount),
        siteVisits: calcPct(siteVisitCount),
        negotiation: calcPct(negotiationCount),
        closedDeals: calcPct(closedDealCount),
        disqualified: calcPct(disqualifiedCount),
      },
    };
  }

  async getSalesProgressionTrend(user?: any) {
    const where: Record<string, any> = { isDeleted: false };
    if (user?.role === 'SALES_REPRESENTATIVE') {
      where.assignedSalesRepresentativeId = user.id;
    }

    const leads = await this.prisma.lead.findMany({
      where,
      select: {
        id: true,
        status: true,
        stage: true,
        assignedAt: true,
        createdAt: true,
        updatedAt: true,
        closingDate: true,
        activities: {
          select: { type: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        siteVisits: {
          select: { createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const earliestTime = (dates: Array<Date | null | undefined>): number | null => {
      const valid = dates
        .filter((d): d is Date => d instanceof Date && !Number.isNaN(d.getTime()))
        .map((d) => d.getTime());
      return valid.length > 0 ? Math.min(...valid) : null;
    };

    const milestones = leads.map((lead) => {
      const activityByType = (types: string[]) =>
        lead.activities
          .filter((a) => types.includes(a.type))
          .map((a) => a.createdAt);

      const isClosed =
        lead.stage === 'CLOSED_DEAL' || lead.status === 'CLOSED_WON';
      const isNegotiation =
        lead.stage === 'ACTIVE_NEGOTIATION' || isClosed;
      const isSiteVisit =
        lead.stage === 'SITE_VISIT' || isNegotiation;
      const isQualified =
        lead.status === 'QUALIFIED' ||
        (lead.stage as string) === 'QUALIFIED' ||
        isSiteVisit;

      const fallbackDate = lead.updatedAt || lead.createdAt;

      let closedAt = earliestTime([
        ...activityByType(['CLOSED_DEAL']),
        lead.closingDate,
      ]);
      if (closedAt === null && isClosed) {
        closedAt = fallbackDate.getTime();
      }

      let negotiationAt = earliestTime(activityByType(['ACTIVE_NEGOTIATION']));
      if (negotiationAt === null && isNegotiation) {
        negotiationAt = closedAt ?? fallbackDate.getTime();
      }

      let siteVisitAt = earliestTime([
        ...activityByType(['SITE_VISIT']),
        ...lead.siteVisits.map((sv) => sv.createdAt),
      ]);
      if (siteVisitAt === null && isSiteVisit) {
        siteVisitAt = negotiationAt ?? closedAt ?? fallbackDate.getTime();
      }

      let qualifiedAt = earliestTime(
        activityByType(['QUALIFIED', 'FIRST_RESPONSE']),
      );
      if (qualifiedAt === null && isQualified) {
        qualifiedAt =
          siteVisitAt ?? negotiationAt ?? closedAt ?? fallbackDate.getTime();
      }

      const assignedAt = earliestTime([
        lead.assignedAt,
        lead.createdAt,
        qualifiedAt ? new Date(qualifiedAt) : null,
        siteVisitAt ? new Date(siteVisitAt) : null,
        negotiationAt ? new Date(negotiationAt) : null,
        closedAt ? new Date(closedAt) : null,
      ]);

      return {
        assignedAt,
        qualifiedAt,
        siteVisitAt,
        negotiationAt,
        closedAt,
      };
    });

    const countAsOf = (endMs: number) => {
      let assigned = 0;
      let qual = 0;
      let siteVisit = 0;
      let negotiation = 0;
      let closed = 0;

      for (const m of milestones) {
        if (m.assignedAt !== null && m.assignedAt <= endMs) assigned++;
        if (m.qualifiedAt !== null && m.qualifiedAt <= endMs) qual++;
        if (m.siteVisitAt !== null && m.siteVisitAt <= endMs) siteVisit++;
        if (m.negotiationAt !== null && m.negotiationAt <= endMs) negotiation++;
        if (m.closedAt !== null && m.closedAt <= endMs) closed++;
      }

      return { assigned, qual, siteVisit, negotiation, closed };
    };

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const now = new Date();

    const weekly = [];
    for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
      const d = new Date(now);
      d.setDate(now.getDate() - daysAgo);
      d.setHours(23, 59, 59, 999);
      weekly.push({
        label: dayNames[d.getDay()],
        ...countAsOf(d.getTime()),
      });
    }

    const monthly = [];
    for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
      const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo + 1, 0);
      d.setHours(23, 59, 59, 999);
      monthly.push({
        label: monthNames[d.getMonth()],
        ...countAsOf(d.getTime()),
      });
    }

    return {
      success: true,
      weekly,
      monthly,
    };
  }

  async getCallStatusAnalytics() {
    const leads = await this.prisma.lead.findMany({
      where: { isDeleted: false },
      select: {
        id: true,
        property: true,
        callStatus: true,
      },
    });

    const projectsSet = new Set<string>();
    leads.forEach((l) => {
      if (l.property && l.property.trim()) {
        projectsSet.add(l.property.trim());
      }
    });
    const projects = Array.from(projectsSet).sort();

    return {
      success: true,
      projects,
      leads: leads.map((l) => ({
        property: l.property ? l.property.trim() : 'General Inquiry',
        callStatus: l.callStatus || 'Not Recorded',
      })),
    };
  }

  async getManagerLeads(query: Record<string, any>, user: any) {
    const page = parseInt(query.page, 10) || 1;
    const limit = parseInt(query.limit, 10) || 10;
    const search = query.search || '';
    const startDate = query.startDate;
    const endDate = query.endDate;
    const project = query.project || query.property || '';
    const skip = (page - 1) * limit;

    const managerId = user?.id;

    const callStatus = query.callStatus || '';
    const source = query.source || '';
    const salesRepId = query.salesRepId || '';
    const stage = query.stage || '';
    const assistanceRequested = query.assistanceRequested;

    const whereClause: Record<string, any> = {
      isDeleted: false,
      OR: [
        { assignedManagerId: managerId },
        { assignedManagerId: null },
        {
          assistanceRequested: true,
          assistanceTarget: { in: ['MANAGER', 'ALL', 'BOTH'] },
        },
      ],
    };

    const conditions: any[] = [];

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

    if (salesRepId && salesRepId !== 'ALL') {
      if (salesRepId === 'UNASSIGNED') {
        conditions.push({ assignedSalesRepresentativeId: null });
      } else {
        conditions.push({ assignedSalesRepresentativeId: salesRepId });
      }
    }

    if (stage && stage !== 'ALL') {
      conditions.push({ stage });
    }

    if (assistanceRequested === 'true' || assistanceRequested === true) {
      conditions.push({ assistanceRequested: true });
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

    if (conditions.length > 0) {
      whereClause.AND = conditions;
    }

    const [total, leads] = await Promise.all([
      this.prisma.lead.count({ where: whereClause }),
      this.prisma.lead.findMany({
        where: whereClause,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          assignedManager: { select: { id: true, name: true, email: true } },
          assignedSalesRepresentative: {
            select: { id: true, name: true, email: true },
          },
          followUps: { orderBy: { createdAt: 'asc' } },
          siteVisits: { orderBy: { createdAt: 'asc' } },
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
}


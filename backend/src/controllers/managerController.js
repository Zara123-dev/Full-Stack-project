import prisma from '../utils/prisma.js';

export const getManagerLeads = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;
    const project = req.query.project || req.query.property || '';
    const skip = (page - 1) * limit;

    const managerId = req.user?.id;

    const callStatus = req.query.callStatus || '';
    const source = req.query.source || '';
    const salesRepId = req.query.salesRepId || '';
    const stage = req.query.stage || '';
    const assistanceRequested = req.query.assistanceRequested;

    const whereClause = {
      isDeleted: false,
      OR: [
        { assignedManagerId: managerId },
        { assignedManagerId: null },
        { assistanceRequested: true, assistanceTarget: { in: ['MANAGER', 'ALL', 'BOTH'] } }
      ]
    };

    const conditions = [];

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
          { phone: { contains: search } }
        ]
      });
    }

    if (startDate || endDate) {
      const dateCond = {};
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
      prisma.lead.count({ where: whereClause }),
      prisma.lead.findMany({
        where: whereClause,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          assignedManager: { select: { id: true, name: true, email: true } },
          assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
          followUps: { orderBy: { createdAt: 'asc' } },
          siteVisits: { orderBy: { createdAt: 'asc' } }
        }
      })
    ]);

    res.json({
      success: true,
      leads,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

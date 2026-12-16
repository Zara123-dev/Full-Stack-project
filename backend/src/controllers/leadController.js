import XLSX from 'xlsx';
import prisma from '../utils/prisma.js';
import { parseExcelFile } from '../services/excelParserService.js';
import { saveLeadsToDatabase } from '../services/leadImportService.js';
import { syncPendingSiteVisits } from './siteVisitController.js';
import sseService from '../services/sseService.js';
import leadMonitorService from '../services/leadMonitorService.js';

export const importLeads = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded. Please upload a valid .xlsx or .xls file.'
      });
    }

    const { totalRows, validLeads, failedRows } = parseExcelFile(req.file.buffer);

    let importedCount = 0;
    if (validLeads.length > 0) {
      const result = await saveLeadsToDatabase(validLeads);
      importedCount = result.count;
    }

    res.json({
      success: true,
      message: `Lead import processed successfully. ${importedCount} leads imported, ${failedRows.length} rows failed.`,
      stats: {
        totalRows,
        importedCount,
        failedCount: failedRows.length,
      },
      failedRows
    });
  } catch (error) {
    next(error);
  }
};

export const createManualLead = async (req, res, next) => {
  try {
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
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Lead Name is required.'
      });
    }

    if (!phone && !email) {
      return res.status(400).json({
        success: false,
        message: 'At least one contact method (Phone or Email) is required.'
      });
    }

    // Auto-assign based on user role if not explicitly passed
    let finalManagerId = assignedManagerId || null;
    let finalSalesId = assignedSalesRepresentativeId || null;

    if (req.user) {
      if (req.user.role === 'MANAGER' && !finalManagerId) {
        finalManagerId = req.user.id;
      } else if (req.user.role === 'SALES_REPRESENTATIVE' && !finalSalesId) {
        finalSalesId = req.user.id;
      }
    }

    const parsedBudget = (budget !== null && budget !== undefined && String(budget).trim() !== '')
      ? String(budget).trim()
      : null;
    const parsedDate = leadDate ? new Date(leadDate) : new Date();
    const targetProject = (project || property) ? String(project || property).trim() : null;

    const newLead = await prisma.lead.create({
      data: {
        name: name.trim(),
        phone: phone ? phone.trim() : null,
        email: email ? email.trim() : null,
        property: targetProject,
        city: city ? city.trim() : null,
        budget: parsedBudget,
        desiredPropertySize: desiredPropertySize ? desiredPropertySize.trim() : null,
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
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } }
      }
    });

    if (finalSalesId) {
      try {
        await sseService.createAndSendNotification({
          userId: finalSalesId,
          type: 'NEW_LEAD_ASSIGNED',
          title: 'New Lead Assigned',
          message: `You have been assigned a new lead "${newLead.name}" (${newLead.property || 'General Inquiry'}).`,
          link: '/sales/dashboard'
        });
      } catch (nErr) {
        console.error('Failed to create lead creation notification:', nErr);
      }
    }

    leadMonitorService.triggerCheck();

    res.status(201).json({
      success: true,
      message: 'New lead created successfully.',
      lead: newLead
    });
  } catch (error) {
    next(error);
  }
};

const buildLeadWhereClause = async (query = {}) => {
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
    else if (activeTab === 'ACTIVE_NEGOTIATION' && !stage) stage = 'ACTIVE_NEGOTIATION';
    else if (activeTab === 'CLOSED_DEAL' && !stage) stage = 'CLOSED_DEAL';
    else if (activeTab === 'DISQUALIFIED' && !stage && !status) stage = 'DISQUALIFIED';
  }

  const conditions = [];

  if (siteVisitStatus && siteVisitStatus !== 'ALL') {
    // Only match leads whose TOP-MOST (latest) site visit status matches siteVisitStatus
    const rawMatches = await prisma.$queryRawUnsafe(`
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
    `, siteVisitStatus);

    const matchingLeadIds = (rawMatches || []).map(r => r.leadId);

    // If filtering by DUE, also include leads in stage SITE_VISIT that do not have any site visits yet (which default to DUE)
    if (siteVisitStatus === 'DUE') {
      const leadsWithoutVisits = await prisma.lead.findMany({
        where: {
          stage: 'SITE_VISIT',
          isDeleted: false,
          siteVisits: { none: {} }
        },
        select: { id: true }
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
      OR: [
        { status: 'DISQUALIFIED' },
        { stage: 'DISQUALIFIED' }
      ]
    });
  } else {
    conditions.push({
      status: { not: 'DISQUALIFIED' },
      stage: { not: 'DISQUALIFIED' }
    });

    if (status && status !== 'ALL') {
      if (status === 'QUALIFIED' && (!stage || stage === 'ALL')) {
        conditions.push({
          status: 'QUALIFIED',
          stage: { notIn: ['SITE_VISIT', 'ACTIVE_NEGOTIATION', 'CLOSED_DEAL', 'DISQUALIFIED'] }
        });
      } else {
        conditions.push({ status: status });
      }
    }

    if (stage && stage !== 'ALL') {
      if (stage === 'FOLLOW_UP') {
        conditions.push({
          OR: [
            { followUps: { some: {} } },
            { followUpDate: { not: null } }
          ]
        });
      } else {
        conditions.push({ stage: stage });
      }
    }
  }

  if (search) {
    conditions.push({
      OR: [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { property: { contains: search } },
        { city: { contains: search } },
        { source: { contains: search } },
      ]
    });
  }

  // Date Range Filter
  if (startDate || endDate) {
    const leadDateFilter = {};
    if (startDate) {
      leadDateFilter.gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      leadDateFilter.lte = end;
    }
    conditions.push({ leadDate: leadDateFilter });
  }

  if (query.assistanceRequested === 'true' || query.assistanceRequested === true) {
    conditions.push({ assistanceRequested: true });
  }

  const where = { isDeleted: false };
  if (conditions.length > 0) {
    where.AND = conditions;
  }

  return { where, status, stage, activeTab };
};

export const getLeads = async (req, res, next) => {
  try {
    await syncPendingSiteVisits();

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder || 'desc';

    const { where } = await buildLeadWhereClause(req.query);

    const skip = (page - 1) * limit;

    const [total, leads] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          assignedManager: { select: { id: true, name: true, email: true } },
          assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
          followUps: { orderBy: { createdAt: 'asc' } },
          siteVisits: { orderBy: { createdAt: 'asc' } },
          activities: { orderBy: { createdAt: 'asc' } }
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

export const getLeadById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } }
      }
    });

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    res.json({ success: true, lead });
  } catch (error) {
    next(error);
  }
};

export const downloadSampleTemplate = (req, res) => {
  const sampleData = [
    {
      "Name": "Hamza Ali",
      "Phone": "+923001234567",
      "Email": "hamza.ali@example.com",
      "Project": "EverNest Heights - Tower A",
      "City": "Islamabad",
      "Budget": 25000000,
      "Desired Property Size": "2,400 sq ft",
      "Purpose": "Investment",
      "Holding Period": "3-5 Years",
      "Source": "Website Inquiry",
      "Lead Date": "2026-09-10"
    },
    {
      "Name": "Sarah Ahmed",
      "Phone": "+923219876543",
      "Email": "sarah.ahmed@example.com",
      "Project": "Grand Horizon Villas",
      "City": "Lahore",
      "Budget": 45000000,
      "Desired Property Size": "4 Bed Villa",
      "Purpose": "Own Use",
      "Holding Period": "Permanent",
      "Source": "Facebook Ads",
      "Lead Date": "2026-09-12"
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sample Leads');

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=growthdesk_sample_leads.xlsx');
  res.send(buffer);
};

export const updateLeadStage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { stage, dealValue, closingDate, notes, callStatus, callDuration, editingActivityId } = req.body;

    const validStages = ['NEW_LEAD', 'SITE_VISIT', 'ACTIVE_NEGOTIATION', 'CLOSED_DEAL', 'DISQUALIFIED'];
    if (!validStages.includes(stage)) {
      return res.status(400).json({ success: false, message: `Invalid stage: ${stage}` });
    }

    const existingLead = await prisma.lead.findUnique({ where: { id } });
    if (!existingLead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const dataToUpdate = { stage };
    if (callStatus) dataToUpdate.callStatus = callStatus;
    if (callDuration) dataToUpdate.callDuration = callDuration;
    let parsedDealValue = null;
    let finalClosingDate = null;

    if (stage === 'CLOSED_DEAL') {
      dataToUpdate.status = 'CLOSED_WON';
      parsedDealValue = dealValue !== undefined ? (parseFloat(dealValue) || null) : (parseFloat(existingLead.budget) || null);
      dataToUpdate.dealValue = parsedDealValue;
      finalClosingDate = closingDate ? new Date(closingDate) : new Date();
      dataToUpdate.closingDate = finalClosingDate;
    } else if (stage === 'DISQUALIFIED') {
      dataToUpdate.status = 'DISQUALIFIED';
    } else if (existingLead && (existingLead.status === 'CLOSED_WON' || existingLead.status === 'DISQUALIFIED' || existingLead.status === 'CLOSED_LOST')) {
      dataToUpdate.status = 'QUALIFIED';
    }

    // Record activity history for stage changes
    const stageTitles = {
      'NEW_LEAD': 'New Lead Registered',
      'SITE_VISIT': 'Site Visit Stage',
      'ACTIVE_NEGOTIATION': 'Active Negotiation Stage',
      'CLOSED_DEAL': 'Closed Deal Finalized',
      'DISQUALIFIED': 'Lead Disqualified / Lost'
    };

    let existingActivity = null;
    if (editingActivityId) {
      existingActivity = await prisma.leadActivity.findUnique({ where: { id: editingActivityId } }).catch(() => null);
    }
    if (!existingActivity && editingActivityId) {
      existingActivity = await prisma.leadActivity.findFirst({
        where: { leadId: id, type: stage },
        orderBy: { updatedAt: 'desc' }
      });
    }

    if (existingActivity && editingActivityId) {
      await prisma.leadActivity.update({
        where: { id: existingActivity.id },
        data: {
          dealValue: parsedDealValue,
          date: stage === 'CLOSED_DEAL' ? (finalClosingDate || existingActivity.date || new Date()) : (existingActivity.date || new Date()),
          notes: notes !== undefined ? notes : existingActivity.notes,
          callStatus: callStatus || existingActivity.callStatus,
          callDuration: callDuration || existingActivity.callDuration,
          updatedAt: new Date()
        }
      });
    } else {
      await prisma.leadActivity.create({
        data: {
          leadId: id,
          type: stage,
          title: stageTitles[stage] || `${stage} Stage`,
          dealValue: parsedDealValue,
          date: stage === 'CLOSED_DEAL' ? (finalClosingDate || new Date()) : new Date(),
          notes: notes || (
            stage === 'ACTIVE_NEGOTIATION'
              ? 'Lead advanced to Active Negotiation stage.'
              : stage === 'CLOSED_DEAL'
                ? 'Transaction finalized and closed successfully.'
                : stage === 'SITE_VISIT'
                ? 'Lead stage set to Site Visit.'
                : null
        ),
          callStatus: callStatus || existingLead.callStatus || null,
          callDuration: callDuration || existingLead.callDuration || null,
          createdById: req.user?.id || null
        }
      });
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: dataToUpdate,
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } }
      }
    });

    res.json({
      success: true,
      message: `Lead stage updated to ${stage}`,
      lead: updatedLead
    });
  } catch (error) {
    next(error);
  }
};

export const getNegotiationLeads = async (req, res, next) => {
  try {
    const leads = await prisma.lead.findMany({
      where: { stage: 'ACTIVE_NEGOTIATION', isDeleted: false },
      orderBy: { updatedAt: 'desc' },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } }
      }
    });

    res.json({
      success: true,
      leads
    });
  } catch (error) {
    next(error);
  }
};

export const getClosedDeals = async (req, res, next) => {
  try {
    const leads = await prisma.lead.findMany({
      where: { stage: 'CLOSED_DEAL', isDeleted: false },
      orderBy: { closingDate: 'desc' },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } }
      }
    });

    res.json({
      success: true,
      leads
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSingleLead = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingLead = await prisma.lead.findUnique({
      where: { id }
    });

    if (!existingLead || existingLead.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found or already deleted.'
      });
    }

    await prisma.lead.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      }
    });

    res.json({
      success: true,
      message: `Lead '${existingLead.name}' has been permanently deleted.`
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAllLeads = async (req, res, next) => {
  try {
    const result = await prisma.lead.updateMany({
      where: { isDeleted: false },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      }
    });

    res.json({
      success: true,
      message: `Successfully deleted all ${result.count} leads from the database.`,
      count: result.count
    });
  } catch (error) {
    next(error);
  }
};

export const deleteBulkLeads = async (req, res, next) => {
  try {
    const { ids } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No lead IDs provided for deletion.'
      });
    }

    const result = await prisma.lead.updateMany({
      where: {
        id: { in: ids },
        isDeleted: false
      },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      }
    });

    res.json({
      success: true,
      message: `Successfully deleted ${result.count} selected leads from the database.`,
      count: result.count
    });
  } catch (error) {
    next(error);
  }
};

export const assignLead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { assignedManagerId, assignedSalesRepresentativeId } = req.body;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const dataToUpdate = {};
    if (assignedManagerId !== undefined) {
      dataToUpdate.assignedManagerId = assignedManagerId || null;
    }
    if (assignedSalesRepresentativeId !== undefined) {
      dataToUpdate.assignedSalesRepresentativeId = assignedSalesRepresentativeId || null;
      dataToUpdate.assignedAt = assignedSalesRepresentativeId ? new Date() : null;
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: dataToUpdate,
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } }
      }
    });

    // Create Notification if assigned to a Sales Representative
    if (assignedSalesRepresentativeId && assignedSalesRepresentativeId !== lead.assignedSalesRepresentativeId) {
      try {
        await sseService.createAndSendNotification({
          userId: assignedSalesRepresentativeId,
          type: 'NEW_LEAD_ASSIGNED',
          title: 'New Lead Assigned',
          message: `You have been assigned a new lead "${updatedLead.name}" (${updatedLead.property || 'General Inquiry'}).`,
          link: '/sales/dashboard'
        });
      } catch (nErr) {
        console.error('Failed to create lead assignment notification:', nErr);
      }
    }

    leadMonitorService.triggerCheck();

    res.json({
      success: true,
      message: 'Lead assignment updated successfully.',
      lead: updatedLead
    });
  } catch (error) {
    next(error);
  }
};

export const assignBulkLeads = async (req, res, next) => {
  try {
    const { ids, assignedManagerId, assignedSalesRepresentativeId } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No lead IDs provided for assignment.'
      });
    }

    const dataToUpdate = {};
    if (assignedManagerId !== undefined) {
      dataToUpdate.assignedManagerId = assignedManagerId || null;
    }
    if (assignedSalesRepresentativeId !== undefined) {
      dataToUpdate.assignedSalesRepresentativeId = assignedSalesRepresentativeId || null;
      dataToUpdate.assignedAt = assignedSalesRepresentativeId ? new Date() : null;
    }

    if (Object.keys(dataToUpdate).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No assignment data specified.'
      });
    }

    const result = await prisma.lead.updateMany({
      where: {
        id: { in: ids },
        isDeleted: false
      },
      data: dataToUpdate
    });

    // Create Notification if assigned to a Sales Representative
    if (assignedSalesRepresentativeId) {
      try {
        await sseService.createAndSendNotification({
          userId: assignedSalesRepresentativeId,
          type: 'NEW_LEAD_ASSIGNED',
          title: 'New Leads Assigned',
          message: `You have been assigned ${result.count} new lead(s) by administration.`,
          link: '/sales/dashboard'
        });
      } catch (nErr) {
        console.error('Failed to create bulk lead assignment notification:', nErr);
      }
    }

    leadMonitorService.triggerCheck();

    res.json({
      success: true,
      message: `Successfully assigned ${result.count} lead(s).`,
      count: result.count
    });
  } catch (error) {
    next(error);
  }
};

export const getUncontactedReminders = async (req, res, next) => {
  try {
    const userRole = req.user?.role || 'SALES_REPRESENTATIVE';
    const userId = req.user?.id;

    // 10 minutes threshold ago
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const whereClause = {
      isDeleted: false,
      assignedSalesRepresentativeId: { not: null },
      OR: [
        { callStatus: null },
        { callStatus: '' },
        { callStatus: 'NOT_RECORDED' },
        { callStatus: 'Not Recorded' }
      ]
    };

    if (userRole === 'SALES_REPRESENTATIVE') {
      whereClause.assignedSalesRepresentativeId = userId;
    } else if (userRole === 'MANAGER') {
      whereClause.OR = [
        ...whereClause.OR,
        { assignedManagerId: userId }
      ];
    }
    // ADMIN gets all assigned uncontacted leads across the entire system

    const leads = await prisma.lead.findMany({
      where: {
        AND: [
          whereClause,
          {
            OR: [
              { assignedAt: { lte: tenMinutesAgo } },
              {
                AND: [
                  { assignedAt: null },
                  { createdAt: { lte: tenMinutesAgo } }
                ]
              }
            ]
          }
        ]
      },
      include: {
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        assignedManager: { select: { id: true, name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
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
        elapsedMinutes: Math.max(10, elapsedMinutes)
      };
    });

    res.json({
      success: true,
      reminders
    });
  } catch (error) {
    next(error);
  }
};

export const getUnassignedReminders = async (req, res, next) => {
  try {
    const userRole = req.user?.role || '';
    if (userRole !== 'ADMIN') {
      return res.json({ success: true, reminders: [] });
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const leads = await prisma.lead.findMany({
      where: {
        isDeleted: false,
        assignedSalesRepresentativeId: null,
        createdAt: { lte: tenMinutesAgo },
        status: { notIn: ['DISQUALIFIED', 'CLOSED_WON'] },
        stage: { notIn: ['DISQUALIFIED', 'CLOSED_DEAL'] }
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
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
        elapsedMinutes: Math.max(10, elapsedMinutes)
      };
    });

    res.json({
      success: true,
      reminders
    });
  } catch (error) {
    next(error);
  }
};

export const getProjects = async (req, res, next) => {
  try {
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role;

    const whereClause = { isDeleted: false, property: { not: null } };

    if (currentUserRole !== 'ADMIN' && currentUserId) {
      whereClause.OR = [
        { assignedSalesRepresentativeId: currentUserId },
        { assignedManagerId: currentUserId }
      ];
    }

    const leads = await prisma.lead.findMany({
      where: whereClause,
      select: { property: true }
    });

    const projectsSet = new Set();
    leads.forEach(l => {
      if (l.property && l.property.trim()) {
        projectsSet.add(l.property.trim());
      }
    });

    const projects = Array.from(projectsSet).sort();

    res.json({
      success: true,
      projects
    });
  } catch (error) {
    next(error);
  }
};

export const getSources = async (req, res, next) => {
  try {
    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role;

    const whereClause = { isDeleted: false, source: { not: null } };

    if (currentUserRole !== 'ADMIN' && currentUserId) {
      whereClause.OR = [
        { assignedSalesRepresentativeId: currentUserId },
        { assignedManagerId: currentUserId }
      ];
    }

    const leads = await prisma.lead.findMany({
      where: whereClause,
      select: { source: true }
    });

    const sourcesSet = new Set();
    leads.forEach(l => {
      if (l.source && l.source.trim()) {
        sourcesSet.add(l.source.trim());
      }
    });

    const sources = Array.from(sourcesSet).sort();

    res.json({
      success: true,
      sources
    });
  } catch (error) {
    next(error);
  }
};

export const getSidebarStageAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate, period } = req.query;
    const where = { isDeleted: false };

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
      const dateFilter = {};
      if (sDate) {
        dateFilter.gte = new Date(sDate);
      }
      if (eDate) {
        const end = new Date(eDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.OR = [
        { leadDate: dateFilter },
        { AND: [{ leadDate: null }, { createdAt: dateFilter }] }
      ];
    }

    const leads = await prisma.lead.findMany({
      where,
      select: { id: true, status: true, stage: true }
    });

    const totalLeads = leads.length;

    let qualifiedCount = 0;
    let siteVisitCount = 0;
    let negotiationCount = 0;
    let closedDealCount = 0;
    let disqualifiedCount = 0;

    leads.forEach((l) => {
      const isClosed = l.stage === 'CLOSED_DEAL' || l.status === 'CLOSED_WON';
      const isDisqualified = l.stage === 'DISQUALIFIED' || l.status === 'DISQUALIFIED' || l.status === 'CLOSED_LOST';
      const isNegotiation = l.stage === 'ACTIVE_NEGOTIATION' || isClosed;
      const isSiteVisit = l.stage === 'SITE_VISIT' || isNegotiation || isClosed;
      const isQualified = l.status === 'QUALIFIED' || l.stage === 'QUALIFIED' || isSiteVisit || isNegotiation || isClosed;

      if (isClosed) closedDealCount++;
      if (isDisqualified) disqualifiedCount++;
      if (isNegotiation) negotiationCount++;
      if (isSiteVisit) siteVisitCount++;
      if (isQualified) qualifiedCount++;
    });

    const calcPct = (count) => {
      if (totalLeads === 0) return '0%';
      const pct = Math.round((count / totalLeads) * 100);
      return `${pct}%`;
    };

    res.json({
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
      }
    });
  } catch (error) {
    next(error);
  }
};

// Project-wise dynamic Call Status Analytics
export const getCallStatusAnalytics = async (req, res, next) => {
  try {
    const leads = await prisma.lead.findMany({
      where: { isDeleted: false },
      select: {
        id: true,
        property: true,
        callStatus: true,
      }
    });

    const projectsSet = new Set();
    leads.forEach((l) => {
      if (l.property && l.property.trim()) {
        projectsSet.add(l.property.trim());
      }
    });
    const projects = Array.from(projectsSet).sort();

    res.json({
      success: true,
      projects,
      leads: leads.map((l) => ({
        property: l.property ? l.property.trim() : 'General Inquiry',
        callStatus: l.callStatus || 'Not Recorded'
      }))
    });
  } catch (error) {
    next(error);
  }
};

// Export section leads to CSV (Admin only)
export const exportLeadsCSV = async (req, res, next) => {
  try {
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder || 'desc';

    const { where, status, stage, activeTab } = await buildLeadWhereClause(req.query);

    const leads = await prisma.lead.findMany({
      where,
      include: {
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        assignedManager: { select: { id: true, name: true, email: true } }
      },
      orderBy: { [sortBy]: sortOrder }
    });

    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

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
      'Created At'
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
      lead.dealValue !== null && lead.dealValue !== undefined ? lead.dealValue : '',
      lead.assignedSalesRepresentative?.name || 'Unassigned',
      lead.assignedSalesRepresentative?.email || '',
      lead.assignedManager?.name || 'Unassigned',
      lead.assignedManager?.email || '',
      lead.followUpDate ? new Date(lead.followUpDate).toISOString().split('T')[0] : '',
      lead.followUpNotes || '',
      lead.leadDate ? new Date(lead.leadDate).toISOString().split('T')[0] : '',
      lead.createdAt ? new Date(lead.createdAt).toISOString().split('T')[0] : ''
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const timestamp = new Date().toISOString().split('T')[0];
    const rawTag = activeTab || stage || status || 'all';
    const cleanTag = String(rawTag).toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const filename = `growthdesk_${cleanTag}_leads_${timestamp}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
};

// Request Assistance on a Lead (Sales Rep -> Admin & Manager)
export const requestAssistance = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { target = 'ALL', notes = '' } = req.body;
    const currentUserId = req.user?.id;
    const currentUserName = req.user?.name || 'Sales Representative';

    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } }
      }
    });

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        assistanceRequested: true,
        assistanceStatus: 'PENDING',
        assistanceTarget: target,
        assistanceNotes: notes ? notes.trim() : '',
        assistanceRequestedAt: new Date(),
        assistanceRequestedById: currentUserId
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } }
      }
    });

    // Determine target users to notify (Admins and/or Managers)
    const notifyUserIds = new Set();

    if (target === 'ADMIN' || target === 'ALL' || target === 'BOTH') {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true }
      });
      admins.forEach((a) => {
        if (a.id !== currentUserId) notifyUserIds.add(a.id);
      });
    }

    if (target === 'MANAGER' || target === 'ALL' || target === 'BOTH') {
      if (lead.assignedManagerId && lead.assignedManagerId !== currentUserId) {
        notifyUserIds.add(lead.assignedManagerId);
      } else {
        const managers = await prisma.user.findMany({
          where: { role: 'MANAGER' },
          select: { id: true }
        });
        managers.forEach((m) => {
          if (m.id !== currentUserId) notifyUserIds.add(m.id);
        });
      }
    }

    const notePreview = notes && notes.trim() ? `: "${notes.trim()}"` : '';
    const targetUsers = await prisma.user.findMany({
      where: { id: { in: Array.from(notifyUserIds) } },
      select: { id: true, role: true }
    });

    for (const targetUser of targetUsers) {
      try {
        const destLink = targetUser.role === 'MANAGER'
          ? `/manager?leadId=${lead.id}&search=${encodeURIComponent(lead.name)}`
          : `/admin/leads?leadId=${lead.id}&search=${encodeURIComponent(lead.name)}`;

        await prisma.notification.create({
          data: {
            userId: targetUser.id,
            type: 'ASSISTANCE_REQUESTED',
            title: 'Assistance Requested on Lead',
            message: `${currentUserName} requested assistance on lead "${lead.name}" (${lead.property || 'General Inquiry'})${notePreview}`,
            link: destLink
          }
        });
      } catch (nErr) {
        console.error('Failed to create assistance notification:', nErr);
      }
    }

    res.json({
      success: true,
      message: 'Assistance request successfully submitted. Admin and Manager have been notified.',
      lead: updatedLead
    });
  } catch (error) {
    next(error);
  }
};

// Resolve Assistance on a Lead (Admin / Manager)
export const resolveAssistance = async (req, res, next) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user?.id;
    const currentUserName = req.user?.name || 'Admin/Manager';

    const lead = await prisma.lead.findUnique({
      where: { id },
      include: {
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } }
      }
    });

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        assistanceRequested: false,
        assistanceStatus: 'RESOLVED',
        assistanceResolvedAt: new Date()
      },
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } }
      }
    });

    // Notify the sales representative who requested assistance
    const targetRepId = lead.assistanceRequestedById || lead.assignedSalesRepresentativeId;
    if (targetRepId && targetRepId !== currentUserId) {
      try {
        await prisma.notification.create({
          data: {
            userId: targetRepId,
            type: 'ASSISTANCE_RESOLVED',
            title: 'Assistance Request Resolved',
            message: `${currentUserName} resolved the assistance request on lead "${lead.name}".`,
            link: '/sales/pipeline'
          }
        });
      } catch (nErr) {
        console.error('Failed to create assistance resolved notification:', nErr);
      }
    }

    res.json({
      success: true,
      message: 'Assistance request marked as resolved.',
      lead: updatedLead
    });
  } catch (error) {
    next(error);
  }
};








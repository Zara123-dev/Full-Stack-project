import prisma from '../utils/prisma.js';
import leadMonitorService from '../services/leadMonitorService.js';

export const getSalesLeads = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const status = req.query.status || '';
    const stage = req.query.stage || '';
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;
    const skip = (page - 1) * limit;

    const currentUserId = req.user?.id;
    const currentUserRole = req.user?.role;

    const whereClause = { isDeleted: false };

    // Role-based visibility scoping:
    // ADMIN: Can view all sales leads across all sales reps
    // MANAGER / SALES_REPRESENTATIVE: Views leads assigned to their account (as Sales Rep or Manager)
    if (currentUserRole === 'ADMIN') {
      if (req.query.salesRepId) {
        whereClause.assignedSalesRepresentativeId = req.query.salesRepId;
      }
    } else {
      whereClause.OR = [
        { assignedSalesRepresentativeId: currentUserId },
        { assignedManagerId: currentUserId }
      ];
    }

    const callStatus = req.query.callStatus || '';
    const source = req.query.source || '';
    const purpose = req.query.purpose || '';
    const project = req.query.project || req.query.property || '';
    const siteVisitStatus = req.query.siteVisitStatus || '';

    const conditions = [];

    if (siteVisitStatus && siteVisitStatus !== 'ALL') {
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
          { property: { contains: search } },
          { phone: { contains: search } },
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

    if (req.query.assistanceRequested === 'true' || req.query.assistanceRequested === true) {
      conditions.push({ assistanceRequested: true });
    }

    if (conditions.length > 0) {
      whereClause.AND = conditions;
    }

    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder || 'desc';

    const [total, leads] = await Promise.all([
      prisma.lead.count({ where: whereClause }),
      prisma.lead.findMany({
        where: whereClause,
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

export const qualifySalesLead = async (req, res, next) => {
  try {
    const { id } = req.params;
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
      comment
    } = req.body;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const finalFirstResponseComment = firstResponseComment !== undefined 
      ? (firstResponseComment ? String(firstResponseComment).trim() : null)
      : (comment !== undefined ? (comment ? String(comment).trim() : null) : lead.firstResponseComment);

    // Parse budget
    const parsedBudget = (budget !== undefined && budget !== null && budget !== '')
      ? String(budget).trim()
      : lead.budget;

    const finalBudget = parsedBudget || null;
    const finalSize = desiredPropertySize !== undefined ? (desiredPropertySize ? String(desiredPropertySize).trim() : null) : lead.desiredPropertySize;
    const finalHolding = holdingPeriod !== undefined ? (holdingPeriod ? String(holdingPeriod).trim() : null) : lead.holdingPeriod;
    const finalPurpose = purpose !== undefined ? (purpose ? String(purpose).trim() : null) : lead.purpose;
    const finalDecisionMaker = decisionMaker !== undefined ? (decisionMaker ? String(decisionMaker).trim() : null) : lead.decisionMaker;

    // Count non-empty qualification fields among qualification fields
    let filledCount = 0;
    if (finalBudget) filledCount++;
    if (finalSize && finalSize.length > 0) filledCount++;
    if (finalHolding && finalHolding.length > 0) filledCount++;
    if (finalPurpose && finalPurpose.length > 0) filledCount++;
    if (finalDecisionMaker && finalDecisionMaker.length > 0) filledCount++;

    let newStatus = lead.status;
    let finalFollowUpDate = lead.followUpDate;
    let finalFollowUpNotes = lead.followUpNotes;

    // Custom follow-up submitted from qualification modal only if provided
    if (followUpDate) {
      const customDate = new Date(followUpDate);
      if (!isNaN(customDate.getTime())) {
        finalFollowUpDate = customDate;
        finalFollowUpNotes = followUpNotes !== undefined ? followUpNotes : lead.followUpNotes;

        const editingActivityId = req.body.editingActivityId;
        const followUpId = req.body.followUpId;

        if (editingActivityId || followUpId) {
          let existingFollowUp = null;
          if (followUpId) {
            existingFollowUp = await prisma.followUp.findUnique({ where: { id: followUpId } }).catch(() => null);
          }
          if (!existingFollowUp) {
            existingFollowUp = await prisma.followUp.findFirst({
              where: { leadId: id },
              orderBy: { updatedAt: 'desc' }
            });
          }

          if (existingFollowUp) {
            await prisma.followUp.update({
              where: { id: existingFollowUp.id },
              data: {
                followUpDate: finalFollowUpDate,
                notes: finalFollowUpNotes,
                callStatus: callStatus || lead.callStatus,
                callDuration: callDuration || lead.callDuration,
                updatedAt: new Date()
              }
            });
          }

          let existingActivity = null;
          if (editingActivityId) {
            existingActivity = await prisma.leadActivity.findUnique({ where: { id: editingActivityId } }).catch(() => null);
          }
          if (!existingActivity) {
            existingActivity = await prisma.leadActivity.findFirst({
              where: { leadId: id, type: 'FOLLOW_UP' },
              orderBy: { updatedAt: 'desc' }
            });
          }

          if (existingActivity) {
            await prisma.leadActivity.update({
              where: { id: existingActivity.id },
              data: {
                date: finalFollowUpDate,
                notes: finalFollowUpNotes,
                callStatus: callStatus || lead.callStatus,
                callDuration: callDuration || lead.callDuration,
                updatedAt: new Date()
              }
            });
          }
        } else {
          await prisma.followUp.create({
            data: {
              leadId: id,
              followUpDate: finalFollowUpDate,
              notes: finalFollowUpNotes,
              callStatus: callStatus || lead.callStatus,
              callDuration: callDuration || lead.callDuration
            }
          });

          await prisma.leadActivity.create({
            data: {
              leadId: id,
              type: 'FOLLOW_UP',
              title: 'Follow-Up Call Scheduled',
              date: finalFollowUpDate,
              notes: finalFollowUpNotes,
              callStatus: callStatus || lead.callStatus,
              callDuration: callDuration || lead.callDuration,
              createdById: req.user?.id || null
            }
          });
        }
      }
    }

    // Record or update First Response activity in lead_activities only if isFirstResponse is true
    const isFirstResponse = req.body.isFirstResponse !== false;

    if (isFirstResponse) {
      const qualNotesParts = [];
      if (finalBudget) qualNotesParts.push(`Budget: ${finalBudget}`);
      if (finalSize) qualNotesParts.push(`Size: ${finalSize}`);
      if (finalPurpose) qualNotesParts.push(`Purpose: ${finalPurpose}`);
      if (finalHolding) qualNotesParts.push(`Holding: ${finalHolding}`);
      if (finalDecisionMaker) qualNotesParts.push(`Decision Maker: ${finalDecisionMaker}`);
      let qualNotesSummary = qualNotesParts.join(' • ');
      if (finalFirstResponseComment) {
        qualNotesSummary = qualNotesSummary 
          ? `${qualNotesSummary}\nComment: ${finalFirstResponseComment}` 
          : `Comment: ${finalFirstResponseComment}`;
      }
      if (!qualNotesSummary) qualNotesSummary = 'First response submitted';

      const existingFirstResponse = await prisma.leadActivity.findFirst({
        where: { leadId: id, type: 'FIRST_RESPONSE' },
        orderBy: { createdAt: 'desc' }
      });

      if (existingFirstResponse) {
        await prisma.leadActivity.update({
          where: { id: existingFirstResponse.id },
          data: {
            callStatus: callStatus || lead.callStatus || 'Not Recorded',
            callDuration: callDuration || lead.callDuration || 'N/A',
            notes: qualNotesSummary,
            updatedAt: new Date()
          }
        });
        // Delete any duplicates from previous submissions
        await prisma.leadActivity.deleteMany({
          where: {
            leadId: id,
            type: 'FIRST_RESPONSE',
            id: { not: existingFirstResponse.id }
          }
        });
      } else {
        await prisma.leadActivity.create({
          data: {
            leadId: id,
            type: 'FIRST_RESPONSE',
            title: 'First Response',
            date: new Date(),
            callStatus: callStatus || lead.callStatus || 'Not Recorded',
            callDuration: callDuration || lead.callDuration || 'N/A',
            notes: qualNotesSummary,
            createdById: req.user?.id || null
          }
        });
      }

      if (filledCount >= 3) {
        newStatus = 'QUALIFIED';
      } else if (callStatus === 'Connected' && lead.status === 'NEW') {
        newStatus = 'CONTACTED';
      }
    }

    let assistanceUpdate = {};
    const isRequestingAssistance = req.body.action === 'REQUEST_ASSISTANCE' || req.body.assistanceRequested === true;
    if (isRequestingAssistance) {
      const target = req.body.assistanceTarget || 'ALL';
      const notes = req.body.assistanceNotes ? req.body.assistanceNotes.trim() : '';
      assistanceUpdate = {
        assistanceRequested: true,
        assistanceStatus: 'PENDING',
        assistanceTarget: target,
        assistanceNotes: notes,
        assistanceRequestedAt: new Date(),
        assistanceRequestedById: req.user?.id || null
      };

      // Create notifications for Admin / Manager
      const currentUserId = req.user?.id;
      const currentUserName = req.user?.name || 'Sales Representative';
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

      const notePreview = notes ? `: "${notes}"` : '';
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
          console.error('Failed to create assistance notification in qualifySalesLead:', nErr);
        }
      }
    }

    const leadUpdateData = {
      followUpDate: finalFollowUpDate,
      followUpNotes: finalFollowUpNotes,
      ...assistanceUpdate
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

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: leadUpdateData,
      include: {
        assignedManager: { select: { id: true, name: true, email: true } },
        assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
        followUps: { orderBy: { createdAt: 'asc' } },
        siteVisits: { orderBy: { createdAt: 'asc' } },
        activities: { orderBy: { createdAt: 'asc' } }
      }
    });

    // Notify monitor service to recalculate unconnected/unassigned states
    leadMonitorService.triggerCheck();

    res.json({
      success: true,
      message: isRequestingAssistance
        ? 'Lead qualification saved and assistance requested from Admin/Manager.'
        : `Lead call & qualification details saved. Status updated to ${newStatus}.`,
      lead: updatedLead,
      filledCount
    });
  } catch (error) {
    next(error);
  }
};

export const setFollowUpDate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { followUpDate, followUpNotes, callStatus, callDuration } = req.body;

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    let finalDate;
    if (followUpDate) {
      finalDate = new Date(followUpDate);
      if (isNaN(finalDate.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid follow-up date format.' });
      }
    } else {
      // Default to 48 hours from now if not set manually
      finalDate = new Date(Date.now() + 48 * 60 * 60 * 1000);
    }

    const notesToSave = followUpNotes !== undefined ? followUpNotes : lead.followUpNotes;
    const finalCallStatus = callStatus || lead.callStatus;
    const finalCallDuration = callDuration || lead.callDuration;

    const editingActivityId = req.body.editingActivityId;
    const followUpId = req.body.followUpId;

    if (editingActivityId || followUpId) {
      let existingFollowUp = null;
      if (followUpId) {
        existingFollowUp = await prisma.followUp.findUnique({ where: { id: followUpId } }).catch(() => null);
      }
      if (!existingFollowUp) {
        existingFollowUp = await prisma.followUp.findFirst({
          where: { leadId: id },
          orderBy: { updatedAt: 'desc' }
        });
      }

      if (existingFollowUp) {
        await prisma.followUp.update({
          where: { id: existingFollowUp.id },
          data: {
            followUpDate: finalDate,
            notes: notesToSave,
            callStatus: finalCallStatus,
            callDuration: finalCallDuration,
            updatedAt: new Date()
          }
        });
      }

      let existingActivity = null;
      if (editingActivityId) {
        existingActivity = await prisma.leadActivity.findUnique({ where: { id: editingActivityId } }).catch(() => null);
      }
      if (!existingActivity) {
        existingActivity = await prisma.leadActivity.findFirst({
          where: { leadId: id, type: 'FOLLOW_UP' },
          orderBy: { updatedAt: 'desc' }
        });
      }

      if (existingActivity) {
        await prisma.leadActivity.update({
          where: { id: existingActivity.id },
          data: {
            date: finalDate,
            notes: notesToSave,
            callStatus: finalCallStatus,
            callDuration: finalCallDuration,
            updatedAt: new Date()
          }
        });
      }
    } else {
      // Save entry into FollowUp table history
      await prisma.followUp.create({
        data: {
          leadId: id,
          followUpDate: finalDate,
          notes: notesToSave,
          callStatus: finalCallStatus,
          callDuration: finalCallDuration
        }
      });

      await prisma.leadActivity.create({
        data: {
          leadId: id,
          type: 'FOLLOW_UP',
          title: 'Follow-Up Call Scheduled',
          date: finalDate,
          notes: notesToSave,
          callStatus: finalCallStatus,
          callDuration: finalCallDuration,
          createdById: req.user?.id || null
        }
      });
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        followUpDate: finalDate,
        followUpNotes: notesToSave
      },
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
      message: `Follow-up scheduled for ${finalDate.toLocaleString()}`,
      lead: updatedLead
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



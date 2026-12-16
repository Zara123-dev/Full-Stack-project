import prisma from '../utils/prisma.js';

// Helper to calculate exact scheduled target Date based on scheduledDate and scheduledTime
export const computeSiteVisitTargetDate = (scheduledDate, scheduledTime) => {
  if (!scheduledDate) return null;

  let datePart = '';
  if (typeof scheduledDate === 'string') {
    datePart = scheduledDate.split('T')[0].trim();
  } else if (scheduledDate instanceof Date) {
    if (isNaN(scheduledDate.getTime())) return null;
    const pad = (n) => String(n).padStart(2, '0');
    // If stored as UTC midnight (standard when saving "YYYY-MM-DD")
    if (scheduledDate.getUTCHours() === 0 && scheduledDate.getUTCMinutes() === 0) {
      datePart = `${scheduledDate.getUTCFullYear()}-${pad(scheduledDate.getUTCMonth() + 1)}-${pad(scheduledDate.getUTCDate())}`;
    } else {
      datePart = `${scheduledDate.getFullYear()}-${pad(scheduledDate.getMonth() + 1)}-${pad(scheduledDate.getDate())}`;
    }
  } else {
    const d = new Date(scheduledDate);
    if (isNaN(d.getTime())) return null;
    datePart = d.toISOString().split('T')[0];
  }

  const parts = datePart.split('-');
  if (parts.length < 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);

  if (!year || !month || !day) return null;

  if (scheduledTime && typeof scheduledTime === 'string' && scheduledTime.trim() !== '') {
    const timeParts = scheduledTime.trim().split(':');
    const hours = parseInt(timeParts[0], 10) || 0;
    const minutes = parseInt(timeParts[1], 10) || 0;
    const seconds = parseInt(timeParts[2], 10) || 0;
    return new Date(year, month - 1, day, hours, minutes, seconds, 0);
  }

  // If no time is specified, the visit remains valid/due for the whole day
  // and only becomes PENDING after the day ends (23:59:59.999).
  return new Date(year, month - 1, day, 23, 59, 59, 999);
};

// Automatically synchronize site visit statuses with their scheduled date and time:
// 1. If scheduled date & time is in the future, status must be DUE.
// 2. If scheduled date & time has passed and not completed/cancelled, status becomes PENDING (or NOT_DONE if 5 attempts).
export const syncPendingSiteVisits = async () => {
  try {
    const now = new Date();

    const visits = await prisma.siteVisit.findMany({
      where: {
        status: { in: ['DUE', 'PENDING'] }
      },
      include: {
        lead: {
          include: {
            siteVisits: true
          }
        }
      }
    });

    for (const visit of visits) {
      const targetDateTime = computeSiteVisitTargetDate(visit.scheduledDate, visit.scheduledTime);
      if (!targetDateTime) continue;

      if (targetDateTime > now) {
        // Scheduled date and time is in the FUTURE -> Status MUST be DUE
        if (visit.status === 'PENDING') {
          await prisma.siteVisit.update({
            where: { id: visit.id },
            data: { status: 'DUE' }
          });

          await prisma.leadActivity.updateMany({
            where: {
              leadId: visit.leadId,
              type: 'SITE_VISIT',
              OR: [
                { title: { contains: visit.id } },
                { title: 'Site Visit Status: PENDING' }
              ]
            },
            data: {
              status: 'DUE',
              title: `Site Visit Scheduled (DUE) [ref:${visit.id}]`
            }
          }).catch(() => { });
        }
      } else {
        // Scheduled date and time HAS PASSED -> Status transitions from DUE to PENDING (or NOT_DONE)
        if (visit.status === 'DUE') {
          const otherPendingCount = (visit.lead?.siteVisits || [])
            .filter(v => v.id !== visit.id && v.status === 'PENDING').length;
          const totalPendingCount = otherPendingCount + 1;

          if (totalPendingCount >= 5) {
            await prisma.siteVisit.update({
              where: { id: visit.id },
              data: { status: 'NOT_DONE' }
            });

            const existingActivity = await prisma.leadActivity.findFirst({
              where: {
                leadId: visit.leadId,
                type: 'SITE_VISIT',
                title: { contains: visit.id }
              }
            });

            if (existingActivity) {
              await prisma.leadActivity.update({
                where: { id: existingActivity.id },
                data: {
                  status: 'NOT_DONE',
                  title: `Site Visit Scheduled (NOT_DONE) [ref:${visit.id}]`
                }
              });
            } else {
              await prisma.leadActivity.create({
                data: {
                  leadId: visit.leadId,
                  type: 'SITE_VISIT',
                  title: `Site Visit Scheduled (NOT_DONE) [ref:${visit.id}]`,
                  property: visit.property,
                  date: visit.scheduledDate,
                  scheduledTime: visit.scheduledTime,
                  status: 'NOT_DONE',
                  notes: 'Site visit automatically marked as NOT DONE after 5 pending site visit occurrences.'
                }
              });
            }
          } else {
            await prisma.siteVisit.update({
              where: { id: visit.id },
              data: { status: 'PENDING' }
            });

            const existingActivity = await prisma.leadActivity.findFirst({
              where: {
                leadId: visit.leadId,
                type: 'SITE_VISIT',
                title: { contains: visit.id }
              }
            });

            if (existingActivity) {
              await prisma.leadActivity.update({
                where: { id: existingActivity.id },
                data: {
                  status: 'PENDING',
                  title: `Site Visit Scheduled (PENDING) [ref:${visit.id}]`
                }
              });
            } else {
              await prisma.leadActivity.create({
                data: {
                  leadId: visit.leadId,
                  type: 'SITE_VISIT',
                  title: `Site Visit Scheduled (PENDING) [ref:${visit.id}]`,
                  property: visit.property,
                  date: visit.scheduledDate,
                  scheduledTime: visit.scheduledTime,
                  status: 'PENDING',
                  notes: `Site visit reached scheduled date and time without completion (Pending attempt: ${totalPendingCount}/5).`
                }
              });
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('Error in syncPendingSiteVisits:', err);
  }
};

export const createSiteVisit = async (req, res, next) => {
  try {
    const { leadId, property, scheduledDate, scheduledTime, status, notes, callStatus, callDuration, editingActivityId, visitId } = req.body;

    if (!leadId) {
      return res.status(400).json({ success: false, message: 'Lead ID is required.' });
    }

    if (!scheduledDate) {
      return res.status(400).json({ success: false, message: 'Scheduled date is required.' });
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: { siteVisits: true }
    });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const now = new Date();
    const targetDateTime = computeSiteVisitTargetDate(scheduledDate, scheduledTime);

    let initialStatus = 'DUE';
    if (status === 'COMPLETED' || status === 'NOT_DONE') {
      initialStatus = status;
    } else if (targetDateTime && targetDateTime <= now) {
      initialStatus = 'PENDING';
      const pendingCount = (lead.siteVisits || []).filter(v => v.status === 'PENDING').length + 1;
      if (pendingCount >= 5) {
        initialStatus = 'NOT_DONE';
      }
    } else {
      initialStatus = 'DUE';
    }

    const targetProperty = property || lead.property || 'Default Property';

    // If editing existing site visit / activity, update in place instead of creating new box
    if (editingActivityId || visitId) {
      let existingVisit = null;
      if (visitId) {
        existingVisit = await prisma.siteVisit.findUnique({ where: { id: visitId } }).catch(() => null);
      }
      if (!existingVisit && editingActivityId) {
        existingVisit = await prisma.siteVisit.findFirst({
          where: { leadId },
          orderBy: { updatedAt: 'desc' }
        });
      }

      if (existingVisit) {
        await prisma.siteVisit.update({
          where: { id: existingVisit.id },
          data: {
            property: targetProperty,
            scheduledDate: new Date(scheduledDate),
            scheduledTime: scheduledTime || null,
            status: initialStatus,
            notes: notes || null,
            callStatus: callStatus || lead.callStatus || null,
            callDuration: callDuration || lead.callDuration || null,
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
          where: { leadId, type: 'SITE_VISIT' },
          orderBy: { updatedAt: 'desc' }
        });
      }

      if (existingActivity) {
        await prisma.leadActivity.update({
          where: { id: existingActivity.id },
          data: {
            property: targetProperty,
            date: new Date(scheduledDate),
            scheduledTime: scheduledTime || null,
            status: initialStatus,
            notes: notes || null,
            callStatus: callStatus || lead.callStatus || null,
            callDuration: callDuration || lead.callDuration || null,
            updatedAt: new Date()
          }
        });
      }

      const leadUpdateData = { stage: 'SITE_VISIT' };
      if (callStatus) leadUpdateData.callStatus = callStatus;
      if (callDuration) leadUpdateData.callDuration = callDuration;
      const updatedLead = await prisma.lead.update({
        where: { id: leadId },
        data: leadUpdateData,
        include: {
          assignedManager: { select: { id: true, name: true, email: true } },
          assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
          siteVisits: true
        }
      });

      return res.status(200).json({
        success: true,
        message: 'Site visit updated successfully.',
        siteVisit: existingVisit,
        lead: updatedLead
      });
    }

    const siteVisit = await prisma.siteVisit.create({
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
            assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
            siteVisits: true
          }
        }
      }
    });

    await prisma.leadActivity.create({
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
        createdById: req.user?.id || null
      }
    });

    // Automatically update lead stage to SITE_VISIT
    const leadUpdateData = { stage: 'SITE_VISIT' };
    if (callStatus) leadUpdateData.callStatus = callStatus;
    if (callDuration) leadUpdateData.callDuration = callDuration;
    await prisma.lead.update({
      where: { id: leadId },
      data: leadUpdateData
    });

    res.status(201).json({
      success: true,
      message: 'Site visit scheduled successfully.',
      siteVisit
    });
  } catch (error) {
    next(error);
  }
};

export const getSiteVisits = async (req, res, next) => {
  try {
    await syncPendingSiteVisits();

    const { status, search, stage, project } = req.query;

    const leadCondition = { isDeleted: false };
    if (stage && stage !== 'ALL') {
      leadCondition.stage = stage;
    }
    if (project && project !== 'ALL') {
      leadCondition.property = { contains: project };
    }

    const where = {
      lead: leadCondition
    };
    if (status) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { property: { contains: search } },
        { lead: { name: { contains: search } } },
      ];
    }

    const siteVisits = await prisma.siteVisit.findMany({
      where,
      orderBy: { scheduledDate: 'desc' },
      include: {
        lead: {
          include: {
            assignedManager: { select: { id: true, name: true, email: true } },
            assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
            siteVisits: true
          }
        }
      }
    });

    // Calculate metric counts based on the top-most (latest) site visit status per unique lead
    const siteVisitLeads = await prisma.lead.findMany({
      where: leadCondition,
      include: {
        siteVisits: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    let due = 0;
    let pending = 0;
    let completed = 0;
    let notDone = 0;

    for (const l of siteVisitLeads) {
      const topVisit = l.siteVisits && l.siteVisits.length > 0 ? l.siteVisits[0] : null;
      const topStatus = topVisit ? topVisit.status : 'DUE';
      if (topStatus === 'DUE') due++;
      else if (topStatus === 'PENDING') pending++;
      else if (topStatus === 'COMPLETED') completed++;
      else if (topStatus === 'NOT_DONE') notDone++;
    }

    const metrics = {
      due,
      pending,
      completed,
      notDone,
      total: siteVisitLeads.length
    };

    res.json({
      success: true,
      siteVisits,
      metrics
    });
  } catch (error) {
    next(error);
  }
};

export const updateSiteVisitStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const validStatuses = ['DUE', 'PENDING', 'COMPLETED', 'NOT_DONE'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status: ${status}` });
    }

    let existingVisit = await prisma.siteVisit.findUnique({
      where: { id },
      include: {
        lead: {
          include: {
            siteVisits: true
          }
        }
      }
    });

    let matchedActivity = null;

    // Fallback: If not found directly in siteVisit table, check if id is a leadActivity id
    if (!existingVisit) {
      matchedActivity = await prisma.leadActivity.findUnique({
        where: { id },
        include: {
          lead: {
            include: {
              siteVisits: true
            }
          }
        }
      });

      if (matchedActivity) {
        // Try finding by [ref:UUID] in matchedActivity.title
        const refMatch = matchedActivity.title?.match(/\[ref:([^\]]+)\]/);
        if (refMatch) {
          existingVisit = await prisma.siteVisit.findUnique({
            where: { id: refMatch[1] },
            include: {
              lead: {
                include: {
                  siteVisits: true
                }
              }
            }
          });
        }

        // If not found by ref, match by chronological index
        if (!existingVisit && matchedActivity.leadId) {
          const allActivities = await prisma.leadActivity.findMany({
            where: { leadId: matchedActivity.leadId, type: 'SITE_VISIT' },
            orderBy: { createdAt: 'asc' }
          });
          const actIndex = allActivities.findIndex(a => a.id === matchedActivity.id);
          const leadVisits = (matchedActivity.lead?.siteVisits || []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
          if (actIndex !== -1 && leadVisits[actIndex]) {
            existingVisit = await prisma.siteVisit.findUnique({
              where: { id: leadVisits[actIndex].id },
              include: {
                lead: {
                  include: {
                    siteVisits: true
                  }
                }
              }
            });
          }
        }

        // If lead doesn't have a siteVisit record yet in site_visits table, create one from this activity
        if (!existingVisit && matchedActivity.leadId) {
          existingVisit = await prisma.siteVisit.create({
            data: {
              leadId: matchedActivity.leadId,
              property: matchedActivity.property || matchedActivity.lead?.property || 'General Inquiry',
              scheduledDate: matchedActivity.date || new Date(),
              scheduledTime: matchedActivity.scheduledTime || null,
              status: status,
              notes: matchedActivity.notes || null,
              callStatus: matchedActivity.callStatus || null,
              callDuration: matchedActivity.callDuration || null
            },
            include: {
              lead: {
                include: {
                  siteVisits: true
                }
              }
            }
          });
        }
      }
    }

    if (!existingVisit) {
      return res.status(404).json({ success: false, message: 'Site visit not found' });
    }

    let finalStatus = status;

    // If status is PENDING, check if 5 pending rule triggers
    if (status === 'PENDING') {
      const otherPendingCount = (existingVisit.lead?.siteVisits || [])
        .filter(v => v.id !== existingVisit.id && v.status === 'PENDING').length;
      if (otherPendingCount + 1 >= 5) {
        finalStatus = 'NOT_DONE';
      }
    }

    const dataToUpdate = { status: finalStatus };
    if (notes !== undefined) {
      dataToUpdate.notes = notes;
    }

    // Update ONLY this specific site visit record
    const siteVisit = await prisma.siteVisit.update({
      where: { id: existingVisit.id },
      data: dataToUpdate,
      include: {
        lead: {
          include: {
            assignedManager: { select: { id: true, name: true, email: true } },
            assignedSalesRepresentative: { select: { id: true, name: true, email: true } },
            siteVisits: true
          }
        }
      }
    });

    // Synchronize ONLY the specific matching leadActivity record
    if (matchedActivity) {
      await prisma.leadActivity.update({
        where: { id: matchedActivity.id },
        data: {
          status: finalStatus,
          title: `Site Visit Scheduled (${finalStatus}) [ref:${existingVisit.id}]`,
          updatedAt: new Date()
        }
      }).catch(() => { });
    } else {
      // Find the specific activity corresponding to existingVisit.id
      let targetActivity = await prisma.leadActivity.findFirst({
        where: {
          leadId: existingVisit.leadId,
          type: 'SITE_VISIT',
          title: { contains: existingVisit.id }
        }
      });

      if (!targetActivity) {
        // Match by chronological index among siteVisits and SITE_VISIT activities
        const allVisits = await prisma.siteVisit.findMany({
          where: { leadId: existingVisit.leadId },
          orderBy: { createdAt: 'asc' }
        });
        const visitIndex = allVisits.findIndex(v => v.id === existingVisit.id);
        if (visitIndex !== -1) {
          const allActivities = await prisma.leadActivity.findMany({
            where: { leadId: existingVisit.leadId, type: 'SITE_VISIT' },
            orderBy: { createdAt: 'asc' }
          });
          if (allActivities[visitIndex]) {
            targetActivity = allActivities[visitIndex];
          }
        }
      }

      if (targetActivity) {
        await prisma.leadActivity.update({
          where: { id: targetActivity.id },
          data: {
            status: finalStatus,
            title: `Site Visit Scheduled (${finalStatus}) [ref:${existingVisit.id}]`,
            updatedAt: new Date()
          }
        }).catch(() => { });
      }
    }

    res.json({
      success: true,
      message: `Site visit status updated to ${finalStatus}`,
      siteVisit
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSiteVisit = async (req, res, next) => {
  try {
    const { id } = req.params;

    const siteVisit = await prisma.siteVisit.findUnique({ where: { id } });
    if (!siteVisit) {
      return res.status(404).json({ success: false, message: 'Site visit record not found.' });
    }

    await prisma.siteVisit.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Site visit record deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

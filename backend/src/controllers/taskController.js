import prisma from '../utils/prisma.js';

// Create a new task (Admin only)
export const createTask = async (req, res, next) => {
  try {
    const { title, description, assignedToId, assignedToIds, assignAll } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Task Title is required.'
      });
    }

    if (!description || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Task Description is required.'
      });
    }

    let targetIds = [];

    if (assignAll) {
      const allUsers = await prisma.user.findMany({
        where: { role: { in: ['SALES_REPRESENTATIVE', 'MANAGER'] } },
        select: { id: true }
      });
      targetIds = allUsers.map((u) => u.id);
    } else if (Array.isArray(assignedToIds) && assignedToIds.length > 0) {
      targetIds = assignedToIds;
    } else if (assignedToId) {
      targetIds = [assignedToId];
    }

    if (targetIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one assigned employee is required.'
      });
    }

    const createdTasks = [];

    for (const userId of targetIds) {
      const task = await prisma.task.create({
        data: {
          title: title.trim(),
          description: description.trim(),
          assignedToId: userId,
          createdById: req.user?.id || null
        },
        include: {
          assignedTo: { select: { id: true, name: true, email: true, role: true } },
          createdBy: { select: { id: true, name: true, email: true } }
        }
      });
      createdTasks.push(task);

      try {
        await prisma.notification.create({
          data: {
            userId,
            type: 'NEW_TASK_ASSIGNED',
            title: 'New Task Assigned',
            message: `You have been assigned a new task: "${task.title}".`,
            link: '/sales/tasks'
          }
        });
      } catch (nErr) {
        console.error('Failed to create task notification:', nErr);
      }
    }

    res.status(201).json({
      success: true,
      message: `Task successfully assigned to ${createdTasks.length} employee(s).`,
      count: createdTasks.length,
      tasks: createdTasks,
      task: createdTasks[0]
    });
  } catch (error) {
    next(error);
  }
};

// Get tasks (Admin sees all; Sales Rep sees ONLY their assigned tasks)
export const getTasks = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    let where = {};
    if (userRole === 'SALES_REPRESENTATIVE') {
      where = { assignedToId: userId };
    }

    const tasks = await prisma.task.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } }
      }
    });

    res.json({
      success: true,
      tasks
    });
  } catch (error) {
    next(error);
  }
};

// Update task (Admin / Manager)
export const updateTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, assignedToId, status } = req.body;

    const existingTask = await prisma.task.findUnique({
      where: { id }
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.'
      });
    }

    const updateData = {};
    if (title && title.trim()) updateData.title = title.trim();
    if (description && description.trim()) updateData.description = description.trim();
    if (assignedToId) updateData.assignedToId = assignedToId;

    const task = await prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } }
      }
    });

    res.json({
      success: true,
      message: 'Task updated successfully.',
      task
    });
  } catch (error) {
    next(error);
  }
};

// Update task status (Sales Rep assigned user ONLY)
export const updateTaskStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // "COMPLETED", "ACKNOWLEDGED", or "PENDING"
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (userRole !== 'SALES_REPRESENTATIVE') {
      return res.status(403).json({
        success: false,
        message: 'Only Sales Representatives can update task status.'
      });
    }

    const existingTask = await prisma.task.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } }
      }
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.'
      });
    }

    // Sales Reps can only update status for tasks assigned to them
    if (existingTask.assignedToId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update status for this task.'
      });
    }

    const rawStatus = (status || '').toString().toUpperCase();
    let newStatus = 'PENDING';
    if (rawStatus === 'COMPLETED' || rawStatus === 'DONE' || status === true) {
      newStatus = 'COMPLETED';
    } else if (rawStatus === 'ACKNOWLEDGED' || rawStatus === 'ACKNOWLEDGE') {
      newStatus = 'ACKNOWLEDGED';
    } else {
      newStatus = 'PENDING';
    }

    const completedAt = newStatus === 'COMPLETED' ? new Date() : null;

    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        status: newStatus,
        completedAt
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } }
      }
    });

    // Notify task creator or Admins
    const repName = req.user?.name || 'Sales Rep';
    let targetAdminIds = [];
    if (existingTask.createdById) {
      targetAdminIds = [existingTask.createdById];
    } else {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true }
      });
      targetAdminIds = admins.map((u) => u.id);
    }

    if (newStatus === 'ACKNOWLEDGED') {
      for (const adminId of targetAdminIds) {
        if (adminId !== userId) {
          try {
            await prisma.notification.create({
              data: {
                userId: adminId,
                type: 'TASK_ACKNOWLEDGED',
                title: 'Task Acknowledged',
                message: `Task "${existingTask.title}" has been acknowledged by ${repName}.`,
                link: '/admin/tasks'
              }
            });
          } catch (nErr) {
            console.error('Failed to create task acknowledgement notification:', nErr);
          }
        }
      }
    } else if (newStatus === 'COMPLETED') {
      for (const adminId of targetAdminIds) {
        if (adminId !== userId) {
          try {
            await prisma.notification.create({
              data: {
                userId: adminId,
                type: 'TASK_COMPLETED',
                title: 'Task Completed',
                message: `Task "${existingTask.title}" has been marked as DONE by ${repName}.`,
                link: '/admin/tasks'
              }
            });
          } catch (nErr) {
            console.error('Failed to create task completion notification:', nErr);
          }
        }
      }
    }

    res.json({
      success: true,
      message: `Task status updated to ${newStatus}.`,
      task: updatedTask
    });
  } catch (error) {
    next(error);
  }
};

// Delete task (Admin only)
export const deleteTask = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingTask = await prisma.task.findUnique({
      where: { id }
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.'
      });
    }

    await prisma.task.delete({
      where: { id }
    });

    res.json({
      success: true,
      message: 'Task deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

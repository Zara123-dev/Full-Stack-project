import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async createTask(dto: CreateTaskDto, createdByUser: any) {
    const { title, description, assignedToId, assignedToIds, assignAll } = dto;

    if (!title || !title.trim()) {
      throw new BadRequestException('Task Title is required.');
    }
    if (!description || !description.trim()) {
      throw new BadRequestException('Task Description is required.');
    }

    let targetIds: string[] = [];

    if (assignAll) {
      const allUsers = await this.prisma.user.findMany({
        where: { role: { in: ['SALES_REPRESENTATIVE', 'MANAGER'] } },
        select: { id: true },
      });
      targetIds = allUsers.map((u) => u.id);
    } else if (Array.isArray(assignedToIds) && assignedToIds.length > 0) {
      targetIds = assignedToIds;
    } else if (assignedToId) {
      targetIds = [assignedToId];
    }

    if (targetIds.length === 0) {
      throw new BadRequestException('At least one assigned employee is required.');
    }

    const createdTasks: any[] = [];

    for (const userId of targetIds) {
      const task = await this.prisma.task.create({
        data: {
          title: title.trim(),
          description: description.trim(),
          assignedToId: userId,
          createdById: createdByUser?.id || null,
        },
        include: {
          assignedTo: { select: { id: true, name: true, email: true, role: true } },
          createdBy: { select: { id: true, name: true, email: true } },
        },
      });
      createdTasks.push(task);

      try {
        await this.prisma.notification.create({
          data: {
            userId,
            type: 'NEW_TASK_ASSIGNED',
            title: 'New Task Assigned',
            message: `You have been assigned a new task: "${task.title}".`,
            link: '/sales/tasks',
          },
        });
      } catch (nErr) {
        console.error('Failed to create task notification:', nErr);
      }
    }

    return {
      success: true,
      message: `Task successfully assigned to ${createdTasks.length} employee(s).`,
      count: createdTasks.length,
      tasks: createdTasks,
      task: createdTasks[0],
    };
  }

  async getTasks(user: any) {
    const where: Record<string, any> = {};
    if (user?.role === 'SALES_REPRESENTATIVE') {
      where.assignedToId = user.id;
    }

    const tasks = await this.prisma.task.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return {
      success: true,
      tasks,
    };
  }

  async updateTask(id: string, dto: UpdateTaskDto) {
    const existingTask = await this.prisma.task.findUnique({ where: { id } });
    if (!existingTask) {
      throw new NotFoundException('Task not found.');
    }

    const updateData: Record<string, any> = {};
    if (dto.title && dto.title.trim()) updateData.title = dto.title.trim();
    if (dto.description && dto.description.trim())
      updateData.description = dto.description.trim();
    if (dto.assignedToId) updateData.assignedToId = dto.assignedToId;

    const task = await this.prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return {
      success: true,
      message: 'Task updated successfully.',
      task,
    };
  }

  async updateTaskStatus(id: string, status: string | boolean, user: any) {
    if (user?.role !== 'SALES_REPRESENTATIVE') {
      throw new ForbiddenException(
        'Only Sales Representatives can update task status.',
      );
    }

    const existingTask = await this.prisma.task.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (!existingTask) {
      throw new NotFoundException('Task not found.');
    }

    if (existingTask.assignedToId !== user.id) {
      throw new ForbiddenException(
        'You are not authorized to update status for this task.',
      );
    }

    const rawStatus = (status || '').toString().toUpperCase();
    let newStatus = 'PENDING';
    if (rawStatus === 'COMPLETED' || rawStatus === 'DONE' || status === true) {
      newStatus = 'COMPLETED';
    } else if (rawStatus === 'ACKNOWLEDGED' || rawStatus === 'ACKNOWLEDGE') {
      newStatus = 'ACKNOWLEDGED';
    }

    const completedAt = newStatus === 'COMPLETED' ? new Date() : null;

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: { status: newStatus as any, completedAt },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    const repName = user?.name || 'Sales Rep';
    let targetAdminIds: string[] = [];
    if (existingTask.createdById) {
      targetAdminIds = [existingTask.createdById];
    } else {
      const admins = await this.prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true },
      });
      targetAdminIds = admins.map((u) => u.id);
    }

    if (newStatus === 'ACKNOWLEDGED' || newStatus === 'COMPLETED') {
      const type =
        newStatus === 'ACKNOWLEDGED' ? 'TASK_ACKNOWLEDGED' : 'TASK_COMPLETED';
      const title =
        newStatus === 'ACKNOWLEDGED' ? 'Task Acknowledged' : 'Task Completed';
      const msgAction =
        newStatus === 'ACKNOWLEDGED'
          ? 'acknowledged'
          : 'marked as DONE';

      for (const adminId of targetAdminIds) {
        if (adminId !== user.id) {
          try {
            await this.prisma.notification.create({
              data: {
                userId: adminId,
                type,
                title,
                message: `Task "${existingTask.title}" has been ${msgAction} by ${repName}.`,
                link: '/admin/tasks',
              },
            });
          } catch (nErr) {
            console.error('Failed to create task notification:', nErr);
          }
        }
      }
    }

    return {
      success: true,
      message: `Task status updated to ${newStatus}.`,
      task: updatedTask,
    };
  }

  async deleteTask(id: string) {
    const existingTask = await this.prisma.task.findUnique({ where: { id } });
    if (!existingTask) {
      throw new NotFoundException('Task not found.');
    }

    await this.prisma.task.delete({ where: { id } });

    return {
      success: true,
      message: 'Task deleted successfully.',
    };
  }
}


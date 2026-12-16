import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getUsers() {
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        phone: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, users };
  }

  async createUser(dto: CreateUserDto) {
    const { name, email, password, role, phone } = dto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      throw new BadRequestException(
        'A user account with this email already exists.',
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        role: (role as any) || 'SALES_REPRESENTATIVE',
        phone: phone ? phone.trim() : null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    return {
      success: true,
      message: 'Team member account created successfully.',
      user,
    };
  }

  async deleteUser(id: string, currentUser: any, bodyEmail?: string) {
    if (
      currentUser &&
      (currentUser.id === id ||
        (bodyEmail &&
          currentUser.email?.toLowerCase() === bodyEmail.toLowerCase()))
    ) {
      throw new BadRequestException(
        'You cannot delete your own logged-in account.',
      );
    }

    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Team member account not found.');
    }

    if (currentUser && currentUser.id === user.id) {
      throw new BadRequestException(
        'You cannot delete your own logged-in account.',
      );
    }

    await this.prisma.user.delete({ where: { id } });

    return {
      success: true,
      message: 'Team member account deleted successfully.',
    };
  }

  async getEmployeePerformance(
    period = 'ALL',
    startDate?: string,
    endDate?: string,
  ) {
    const dateFilter: Record<string, any> = {};
    const now = new Date();

    if (period === 'WEEKLY') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(now.getDate() - 7);
      dateFilter.gte = sevenDaysAgo;
    } else if (period === 'MONTHLY') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(now.getDate() - 30);
      dateFilter.gte = thirtyDaysAgo;
    } else if (period === 'CUSTOM' && (startDate || endDate)) {
      if (startDate) dateFilter.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
    }

    const leadWhere: Record<string, any> = { isDeleted: false };
    if (Object.keys(dateFilter).length > 0) {
      leadWhere.createdAt = dateFilter;
    }

    const users = await this.prisma.user.findMany({
      include: {
        assignedLeads: { where: leadWhere },
        managedLeads: { where: leadWhere },
      },
      orderBy: { createdAt: 'desc' },
    });

    const performanceData = users.map((u) => {
      const rawLeads =
        u.role === 'MANAGER'
          ? [
              ...u.managedLeads,
              ...u.assignedLeads.filter(
                (l) => !u.managedLeads.some((ml) => ml.id === l.id),
              ),
            ]
          : u.assignedLeads;

      const userLeads = rawLeads.filter((l) => !l.isDeleted);
      const assigned = userLeads.length;

      let deals = 0;
      let nego = 0;
      let visits = 0;
      let qualified = 0;
      let dealVolume = 0;

      userLeads.forEach((l) => {
        const isClosed =
          l.stage === 'CLOSED_DEAL' || l.status === 'CLOSED_WON';
        if (isClosed) {
          deals++;
          dealVolume += l.dealValue || parseFloat(l.budget || '0') || 0;
        } else if (l.stage === 'ACTIVE_NEGOTIATION') {
          nego++;
        } else if (l.stage === 'SITE_VISIT') {
          visits++;
        } else if (l.status === 'QUALIFIED') {
          qualified++;
        }
      });

      const qualificationRate =
        assigned > 0 ? Math.round((qualified / assigned) * 100) : 0;
      const visitRate =
        qualified > 0 ? Math.round((visits / qualified) * 100) : 0;
      const negotiationRate =
        visits > 0 ? Math.round((nego / visits) * 100) : 0;
      const closingRate = nego > 0 ? Math.round((deals / nego) * 100) : 0;
      const overallConversion =
        assigned > 0 ? Math.round((deals / assigned) * 100) : 0;

      let progress = 0;
      if (assigned > 0) {
        const weightedPoints =
          deals * 1.0 + nego * 0.75 + visits * 0.5 + qualified * 0.25;
        progress = Math.min(
          100,
          Math.round((weightedPoints / assigned) * 100),
        );
      }

      let status = 'Steady Performer';
      if (progress >= 75) status = 'Top Performer';
      else if (progress >= 55) status = 'High Performer';
      else if (progress >= 35) status = 'Steady Performer';
      else status = 'Needs Focus';

      const roleDisplay =
        u.role === 'ADMIN'
          ? 'Admin'
          : u.role === 'MANAGER'
            ? 'Manager'
            : 'Sales Rep';

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone || '—',
        role: roleDisplay,
        assigned,
        qualified,
        visits,
        nego,
        deals,
        progress,
        dealVolume,
        avgClosingDays: 14,
        status,
        rates: {
          qualificationRate,
          visitRate,
          negotiationRate,
          closingRate,
          overallConversion,
        },
      };
    });

    return { success: true, employees: performanceData };
  }
}


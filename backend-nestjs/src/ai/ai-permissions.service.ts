import { Injectable, ForbiddenException } from '@nestjs/common';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'SALES_REPRESENTATIVE';
}

@Injectable()
export class AiPermissionsService {
  isAdmin(user: AuthUser): boolean {
    return user?.role === 'ADMIN';
  }

  isManager(user: AuthUser): boolean {
    return user?.role === 'MANAGER';
  }

  isSalesRep(user: AuthUser): boolean {
    return user?.role === 'SALES_REPRESENTATIVE';
  }

  getLeadScopeWhere(user: AuthUser): Record<string, any> {
    if (this.isAdmin(user)) {
      return { isDeleted: false };
    }
    if (this.isManager(user)) {
      return {
        isDeleted: false,
        OR: [{ assignedManagerId: user.id }, { assignedManagerId: null }],
      };
    }
    return {
      isDeleted: false,
      assignedSalesRepresentativeId: user.id,
    };
  }

  assertCanAccessLead(user: AuthUser, lead: any): void {
    if (!lead) return;
    if (this.isAdmin(user)) return;
    if (
      this.isManager(user) &&
      (lead.assignedManagerId === user.id || lead.assignedManagerId === null)
    ) {
      return;
    }
    if (
      this.isSalesRep(user) &&
      lead.assignedSalesRepresentativeId === user.id
    ) {
      return;
    }
    throw new ForbiddenException(
      'You do not have permission to access this lead.',
    );
  }

  assertCanCreateTask(user: AuthUser): void {
    if (!this.isAdmin(user) && !this.isManager(user)) {
      throw new ForbiddenException(
        'Only Administrators (or Managers) can create and assign CRM tasks.',
      );
    }
  }

  canViewTeamPerformance(user: AuthUser): boolean {
    return this.isAdmin(user) || this.isManager(user);
  }

  sanitizeUser(user: any) {
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}


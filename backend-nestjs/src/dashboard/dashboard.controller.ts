import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('api')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('health')
  getHealth() {
    return this.dashboardService.getHealth();
  }

  @Get('leads/sidebar-stats')
  @UseGuards(JwtAuthGuard)
  getSidebarStageAnalytics(
    @Query() query: Record<string, any>,
    @CurrentUser() user: any,
  ) {
    return this.dashboardService.getSidebarStageAnalytics(query, user);
  }

  @Get('sales/progression-trend')
  @UseGuards(JwtAuthGuard)
  getSalesProgressionTrend(@CurrentUser() user: any) {
    return this.dashboardService.getSalesProgressionTrend(user);
  }

  @Get('leads/call-status-analytics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  getCallStatusAnalytics() {
    return this.dashboardService.getCallStatusAnalytics();
  }

  @Get('manager/leads')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  getManagerLeads(
    @Query() query: Record<string, any>,
    @CurrentUser() user: any,
  ) {
    return this.dashboardService.getManagerLeads(query, user);
  }
}


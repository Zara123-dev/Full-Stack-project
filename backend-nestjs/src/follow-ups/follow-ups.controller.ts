import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FollowUpsService } from './follow-ups.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { QualifyLeadDto } from './dto/qualify-lead.dto';
import { SetFollowUpDto } from './dto/set-follow-up.dto';

@Controller('api/sales')
@UseGuards(JwtAuthGuard)
export class FollowUpsController {
  constructor(private readonly followUpsService: FollowUpsService) {}

  @Get('projects')
  getProjects(@CurrentUser() user: any) {
    return this.followUpsService.getProjects(user);
  }

  @Get('leads')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  getSalesLeads(@Query() query: Record<string, any>, @CurrentUser() user: any) {
    return this.followUpsService.getSalesLeads(query, user);
  }

  @Patch('leads/:id/qualify')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  qualifySalesLead(
    @Param('id') id: string,
    @Body() dto: QualifyLeadDto,
    @CurrentUser() user: any,
  ) {
    return this.followUpsService.qualifySalesLead(id, dto, user);
  }

  @Patch('leads/:id/follow-up')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  setFollowUpDate(
    @Param('id') id: string,
    @Body() dto: SetFollowUpDto,
    @CurrentUser() user: any,
  ) {
    return this.followUpsService.setFollowUpDate(id, dto, user);
  }
}


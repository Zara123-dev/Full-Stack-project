import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { SiteVisitsService } from './site-visits.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateSiteVisitDto } from './dto/create-site-visit.dto';
import { UpdateSiteVisitStatusDto } from './dto/update-site-visit-status.dto';

@Controller('api/site-visits')
@UseGuards(JwtAuthGuard)
export class SiteVisitsController {
  constructor(private readonly siteVisitsService: SiteVisitsService) {}

  @Get()
  getSiteVisits(@Query() query: Record<string, any>, @CurrentUser() user: any) {
    return this.siteVisitsService.getSiteVisits(query, user);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  async createSiteVisit(
    @Body() dto: CreateSiteVisitDto,
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const result = await this.siteVisitsService.createSiteVisit(dto, user);
    return res.status(result.statusCode).json(result.body);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  updateSiteVisitStatus(
    @Param('id') id: string,
    @Body() dto: UpdateSiteVisitStatusDto,
  ) {
    return this.siteVisitsService.updateSiteVisitStatus(
      id,
      dto.status,
      dto.notes,
    );
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  deleteSiteVisit(@Param('id') id: string) {
    return this.siteVisitsService.deleteSiteVisit(id);
  }
}


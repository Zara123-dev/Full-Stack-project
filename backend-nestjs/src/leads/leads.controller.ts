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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { LeadsService } from './leads.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateLeadDto } from './dto/create-lead.dto';
import { AssignLeadDto } from './dto/assign-lead.dto';
import { AssignBulkLeadsDto } from './dto/assign-bulk-leads.dto';
import { DeleteBulkLeadsDto } from './dto/delete-bulk-leads.dto';
import { UpdateLeadStageDto } from './dto/update-lead-stage.dto';
import { RequestAssistanceDto } from './dto/request-assistance.dto';

@Controller('api/leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get('export-csv')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async exportLeadsCSV(
    @Query() query: Record<string, any>,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.leadsService.exportLeadsExcel(query);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  }

  @Get('projects')
  @UseGuards(JwtAuthGuard)
  getProjects(@CurrentUser() user: any) {
    return this.leadsService.getProjects(user);
  }

  @Get('sources')
  @UseGuards(JwtAuthGuard)
  getSources(@CurrentUser() user: any) {
    return this.leadsService.getSources(user);
  }

  @Get('sample-template')
  downloadSampleTemplate(@Res() res: Response) {
    const buffer = this.leadsService.generateSampleTemplate();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=growthdesk_sample_leads.xlsx',
    );
    res.send(buffer);
  }

  @Get('uncontacted-reminders')
  @UseGuards(JwtAuthGuard)
  getUncontactedReminders(@CurrentUser() user: any) {
    return this.leadsService.getUncontactedReminders(user);
  }

  @Get('unassigned-reminders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getUnassignedReminders(@CurrentUser() user: any) {
    return this.leadsService.getUnassignedReminders(user);
  }

  @Get('negotiations')
  @UseGuards(JwtAuthGuard)
  getNegotiationLeads(@CurrentUser() user: any) {
    return this.leadsService.getNegotiationLeads(user);
  }

  @Get('closed-deals')
  @UseGuards(JwtAuthGuard)
  getClosedDeals(@CurrentUser() user: any) {
    return this.leadsService.getClosedDeals(user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  createManualLead(@Body() dto: CreateLeadDto, @CurrentUser() user: any) {
    return this.leadsService.createManualLead(dto, user);
  }

  @Post('delete-bulk')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  deleteBulkLeads(@Body() dto: DeleteBulkLeadsDto) {
    return this.leadsService.deleteBulkLeads(dto.ids);
  }

  @Patch('assign-bulk')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  assignBulkLeads(@Body() dto: AssignBulkLeadsDto) {
    return this.leadsService.assignBulkLeads(dto);
  }

  @Post('import')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        const isXlsxExt = file.originalname.toLowerCase().endsWith('.xlsx');
        const isXlsxMime =
          file.mimetype ===
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
          file.mimetype === 'application/octet-stream';
        if (isXlsxExt || isXlsxMime) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              'Invalid file format. Only .xlsx Excel files are allowed for import.',
            ),
            false,
          );
        }
      },
    }),
  )
  importLeads(@UploadedFile() file: Express.Multer.File) {
    return this.leadsService.importLeads(file);
  }

  @Delete('all')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  deleteAllLeads() {
    return this.leadsService.deleteAllLeads();
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  getLeads(@Query() query: Record<string, any>, @CurrentUser() user: any) {
    return this.leadsService.getLeads(query, user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  getLeadById(@Param('id') id: string, @CurrentUser() user: any) {
    return this.leadsService.getLeadById(id, user);
  }

  @Patch(':id/assign')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  assignLead(
    @Param('id') id: string,
    @Body() dto: AssignLeadDto,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.assignLead(id, dto, user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  deleteSingleLead(@Param('id') id: string) {
    return this.leadsService.deleteSingleLead(id);
  }

  @Patch(':id/stage')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE')
  updateLeadStage(
    @Param('id') id: string,
    @Body() dto: UpdateLeadStageDto,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.updateLeadStage(id, dto, user);
  }

  @Post(':id/request-assistance')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  requestAssistance(
    @Param('id') id: string,
    @Body() dto: RequestAssistanceDto,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.requestAssistance(id, dto, user);
  }

  @Patch(':id/resolve-assistance')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  resolveAssistance(@Param('id') id: string) {
    return this.leadsService.resolveAssistance(id);
  }
}


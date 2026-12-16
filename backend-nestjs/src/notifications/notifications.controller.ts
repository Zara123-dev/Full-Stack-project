import {
  Controller,
  Get,
  Patch,
  Delete,
  Post,
  Param,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { SseService } from './sse.service';
import { DeleteBatchNotificationsDto } from './dto/delete-batch.dto';

@Controller('api/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly sseService: SseService,
  ) {}

  @Get('stream')
  streamNotifications(
    @CurrentUser() user: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    this.sseService.addClient(user.id, user.role, res, req);
  }

  @Get()
  getNotifications(@CurrentUser() user: any) {
    return this.notificationsService.getNotifications(user.id);
  }

  @Patch('read-all')
  markAllAsRead(@CurrentUser() user: any) {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @Patch(':id/read')
  markAsRead(@Param('id') id: string, @CurrentUser() user: any) {
    return this.notificationsService.markAsRead(id, user.id);
  }

  @Delete('clear-all')
  clearAllNotifications(@CurrentUser() user: any) {
    return this.notificationsService.clearAllNotifications(user.id);
  }

  @Post('delete-batch')
  @HttpCode(HttpStatus.OK)
  deleteSelectedNotifications(
    @Body() dto: DeleteBatchNotificationsDto,
    @CurrentUser() user: any,
  ) {
    return this.notificationsService.deleteSelectedNotifications(
      dto.ids,
      user.id,
    );
  }

  @Delete(':id')
  deleteNotification(@Param('id') id: string, @CurrentUser() user: any) {
    return this.notificationsService.deleteNotification(id, user.id);
  }
}


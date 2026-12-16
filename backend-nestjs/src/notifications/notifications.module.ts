import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { SseService } from './sse.service';
import { LeadMonitorService } from './lead-monitor.service';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, SseService, LeadMonitorService],
  exports: [NotificationsService, SseService, LeadMonitorService],
})
export class NotificationsModule {}

import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';
import { SiteVisitsModule } from '../site-visits/site-visits.module';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [SiteVisitsModule, UploadModule],
  controllers: [LeadsController],
  providers: [LeadsService],
  exports: [LeadsService],
})
export class LeadsModule {}


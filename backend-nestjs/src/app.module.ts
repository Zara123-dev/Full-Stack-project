import * as path from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { UploadModule } from './upload/upload.module';
import { SiteVisitsModule } from './site-visits/site-visits.module';
import { FollowUpsModule } from './follow-ups/follow-ups.module';
import { TasksModule } from './tasks/tasks.module';
import { LeadsModule } from './leads/leads.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [path.resolve(__dirname, '..', '.env'), '.env'],
    }),
    PrismaModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    DashboardModule,
    UploadModule,
    SiteVisitsModule,
    FollowUpsModule,
    TasksModule,
    LeadsModule,
    AiModule,
  ],
})
export class AppModule {}


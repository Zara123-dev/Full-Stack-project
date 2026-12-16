import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { GeminiService } from './gemini.service';
import { AiToolsService } from './ai-tools.service';
import { AiPermissionsService } from './ai-permissions.service';
import { FollowUpsModule } from '../follow-ups/follow-ups.module';
import { TasksModule } from '../tasks/tasks.module';

@Module({
  imports: [FollowUpsModule, TasksModule],
  controllers: [AiController],
  providers: [AiService, GeminiService, AiToolsService, AiPermissionsService],
  exports: [AiService],
})
export class AiModule {}


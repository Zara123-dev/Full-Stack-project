import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AiService } from './ai.service';
import { ChatRequestDto } from './dto/chat-request.dto';
import { ConfirmActionDto } from './dto/confirm-action.dto';

@Controller('api/ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('status')
  getStatus() {
    return this.aiService.getStatus();
  }

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  chat(@Body() dto: ChatRequestDto, @CurrentUser() user: any) {
    return this.aiService.chat(dto, user);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  confirmAction(@Body() dto: ConfirmActionDto, @CurrentUser() user: any) {
    return this.aiService.confirmAction(dto, user);
  }

  @Delete('conversation/:id')
  clearConversation(@Param('id') id: string, @CurrentUser() user: any) {
    return this.aiService.clearConversation(id, user);
  }
}


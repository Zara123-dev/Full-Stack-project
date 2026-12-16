import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateUserDto } from './dto/create-user.dto';

@Controller('api/auth')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('users')
  getUsers() {
    return this.usersService.getUsers();
  }

  @Get('performance')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  getEmployeePerformance(
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.usersService.getEmployeePerformance(
      period || 'ALL',
      startDate,
      endDate,
    );
  }

  @Post('users')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  createUser(@Body() dto: CreateUserDto) {
    return this.usersService.createUser(dto);
  }

  @Delete('users/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  deleteUser(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body('email') bodyEmail?: string,
  ) {
    return this.usersService.deleteUser(id, user, bodyEmail);
  }
}


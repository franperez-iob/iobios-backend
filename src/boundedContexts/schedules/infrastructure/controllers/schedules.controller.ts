import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ScheduleUseCases } from '../../application/use-cases/schedule.use-cases';
import { UpsertScheduleDto } from '../../application/dtos/upsert-schedule.dto';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import {
  Roles,
  AllowManager,
} from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

@ApiTags('schedules')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('schedules')
export class SchedulesController {
  constructor(private readonly useCases: ScheduleUseCases) {}

  @Post('me')
  upsertMySchedule(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertScheduleDto,
  ) {
    return this.useCases.upsert(userId, dto);
  }

  @Post('employee/:id')
  @Roles(EmployeeRole.ADMIN)
  upsertEmployeeSchedule(
    @Param('id') id: string,
    @Body() dto: UpsertScheduleDto,
  ) {
    return this.useCases.upsert(id, dto);
  }

  @Get('me')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getMySchedules(
    @CurrentUser('id') userId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.findByEmployeeAndDateRange(userId, startDate, endDate);
  }

  @Get('employee/:id')
  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getEmployeeSchedules(
    @Param('id') id: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.findByEmployeeAndDateRange(id, startDate, endDate);
  }

  @Get('all')
  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getAllSchedules(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.findByDateRange(startDate, endDate);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TimeEntryUseCases } from '../../application/use-cases/time-entry.use-cases';
import {
  CreateTimeEntryDto,
  UpdateTimeEntryDto,
} from '../../application/dtos/create-time-entry.dto';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import {
  Roles,
  AllowManager,
} from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

@ApiTags('time-entries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('time-entries')
export class TimeEntriesController {
  constructor(private readonly useCases: TimeEntryUseCases) {}

  @Get('me')
  getMyEntries(@CurrentUser('id') userId: string) {
    return this.useCases.findByEmployee(userId);
  }

  @Get('me/range')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getMyEntriesByRange(
    @CurrentUser('id') userId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.findByEmployeeAndDateRange(userId, startDate, endDate);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateTimeEntryDto) {
    return this.useCases.create(userId, dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateTimeEntryDto,
  ) {
    return this.useCases.update(id, userId, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.useCases.delete(id, userId);
  }

  @Get('me/available-hours/:date')
  getAvailableHours(
    @CurrentUser('id') userId: string,
    @Param('date') dateStr: string,
  ) {
    return this.useCases.getAvailableHours(userId, dateStr);
  }

  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @Get('report/project/:projectId')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getProjectReport(
    @Param('projectId') projectId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.getProjectReport(projectId, startDate, endDate);
  }

  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @Get('report/employee/:employeeId')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getEmployeeReport(
    @Param('employeeId') employeeId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.getEmployeeReport(employeeId, startDate, endDate);
  }

  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @Get('report/all')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getAllEntries(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.findByDateRange(startDate, endDate);
  }

  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @Get('report/variance')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  getHoursVariance(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.useCases.getHoursVarianceReport(startDate, endDate);
  }

  @Roles(EmployeeRole.ADMIN)
  @AllowManager()
  @Get('report/export/csv')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  async exportCsv(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Res() res: Response,
  ) {
    const entries = await this.useCases.findByDateRange(startDate, endDate);

    const header = 'Employee,Project,Date,Hours,Description\n';
    const rows = entries.map((e: any) => {
      const employeeName = e.employee
        ? `${e.employee.firstName} ${e.employee.lastName}`
        : e.employeeId;
      const projectName = e.project ? e.project.name : e.projectId;
      const description = (e.description ?? '').replace(/"/g, '""');
      return `"${employeeName}","${projectName}","${e.date}",${e.hours},"${description}"`;
    });

    const csv = header + rows.join('\n');
    const filename = `report_${startDate}_${endDate}.csv`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}

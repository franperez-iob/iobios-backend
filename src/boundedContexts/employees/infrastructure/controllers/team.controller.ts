import {
  Controller,
  Get,
  Query,
  UseGuards,
  ForbiddenException,
  Inject,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import { AllowManager } from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../domain/entities/employee.entity';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../domain/ports/employee.persistence.port';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../schedules/domain/ports/schedule.persistence.port';
import {
  ITimeEntryPersistencePort,
  TIME_ENTRY_PERSISTENCE_PORT,
} from '../../../time-entries/domain/ports/time-entry.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../vacations/domain/ports/vacation.persistence.port';
import { VacationStatus } from '../../../vacations/domain/entities/vacation.entity';

@ApiTags('team')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('team')
export class TeamController {
  constructor(
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
    @Inject(SCHEDULE_PERSISTENCE_PORT)
    private readonly scheduleRepo: ISchedulePersistencePort,
    @Inject(TIME_ENTRY_PERSISTENCE_PORT)
    private readonly timeEntryRepo: ITimeEntryPersistencePort,
    @Inject(VACATION_PERSISTENCE_PORT)
    private readonly vacationRepo: IVacationPersistencePort,
  ) {}

  @AllowManager()
  @Get('members')
  async getTeamMembers(
    @CurrentUser('id') managerId: string,
    @CurrentUser('isManager') isManager: boolean,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    if (role !== EmployeeRole.ADMIN && !isManager) {
      throw new ForbiddenException('Only managers can view team data');
    }

    if (role === EmployeeRole.ADMIN) {
      return this.employeeRepo.findAll();
    }

    return this.employeeRepo.findByManager(managerId);
  }

  @AllowManager()
  @Get('overview')
  @ApiQuery({ name: 'startDate', required: true })
  @ApiQuery({ name: 'endDate', required: true })
  async getTeamOverview(
    @CurrentUser('id') managerId: string,
    @CurrentUser('isManager') isManager: boolean,
    @CurrentUser('role') role: EmployeeRole,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    if (role !== EmployeeRole.ADMIN && !isManager) {
      throw new ForbiddenException('Only managers can view team data');
    }

    const members =
      role === EmployeeRole.ADMIN
        ? await this.employeeRepo.findAll()
        : await this.employeeRepo.findByManager(managerId);

    const start = new Date(startDate);
    const end = new Date(endDate);

    const overview = await Promise.all(
      members.map(async (member) => {
        const [schedules, timeEntries, vacations] = await Promise.all([
          this.scheduleRepo.findByEmployeeAndDateRange(member.id, start, end),
          this.timeEntryRepo.findByEmployeeAndDateRange(member.id, start, end),
          this.vacationRepo.findByEmployee(member.id),
        ]);

        const workedDays = schedules.filter(
          (s) => s.entryTime && s.exitTime,
        ).length;
        const totalHours = timeEntries.reduce((sum, e) => sum + e.hours, 0);
        const approvedVacations = vacations.filter(
          (v) =>
            v.status === VacationStatus.APPROVED &&
            new Date(v.startDate) <= end &&
            new Date(v.endDate) >= start,
        );

        return {
          id: member.id,
          firstName: member.firstName,
          lastName: member.lastName,
          department: member.department,
          position: member.position,
          isActive: member.isActive,
          workedDays,
          totalHours: Math.round(totalHours * 10) / 10,
          vacations: approvedVacations.map((v) => ({
            id: v.id,
            startDate: v.startDate,
            endDate: v.endDate,
            type: v.type,
          })),
        };
      }),
    );

    return overview;
  }
}

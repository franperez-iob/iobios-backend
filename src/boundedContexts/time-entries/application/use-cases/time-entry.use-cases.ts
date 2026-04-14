import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  ITimeEntryPersistencePort,
  TIME_ENTRY_PERSISTENCE_PORT,
} from '../../domain/ports/time-entry.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../vacations/domain/ports/vacation.persistence.port';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../schedules/domain/ports/schedule.persistence.port';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../employees/domain/ports/employee.persistence.port';
import { TimeEntry } from '../../domain/entities/time-entry.entity';
import {
  CreateTimeEntryDto,
  UpdateTimeEntryDto,
} from '../dtos/create-time-entry.dto';
import {
  HoursVarianceDto,
  HoursVarianceReportDto,
} from '../dtos/hours-variance-report.dto';
import { TimeEntryValidationService } from '../services/time-entry-validation.service';

@Injectable()
export class TimeEntryUseCases {
  constructor(
    @Inject(TIME_ENTRY_PERSISTENCE_PORT)
    private readonly timeEntryRepo: ITimeEntryPersistencePort,
    @Inject(VACATION_PERSISTENCE_PORT)
    private readonly vacationRepo: IVacationPersistencePort,
    @Inject(SCHEDULE_PERSISTENCE_PORT)
    private readonly scheduleRepo: ISchedulePersistencePort,
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
    private readonly validationService: TimeEntryValidationService,
  ) {}

  private async assertNotOnApprovedVacation(
    employeeId: string,
    date: Date,
  ): Promise<void> {
    const conflicts = await this.vacationRepo.findApprovedByEmployeeAndDate(
      employeeId,
      date,
    );
    if (conflicts.length > 0) {
      throw new BadRequestException(
        'Cannot log hours on an approved vacation day',
      );
    }
  }

  async findByEmployee(employeeId: string): Promise<TimeEntry[]> {
    return this.timeEntryRepo.findByEmployee(employeeId);
  }

  async findByEmployeeAndDateRange(
    employeeId: string,
    startDate: string,
    endDate: string,
  ): Promise<TimeEntry[]> {
    return this.timeEntryRepo.findByEmployeeAndDateRange(
      employeeId,
      new Date(startDate),
      new Date(endDate),
    );
  }

  async findByProject(projectId: string): Promise<TimeEntry[]> {
    return this.timeEntryRepo.findByProject(projectId);
  }

  async findByDateRange(
    startDate: string,
    endDate: string,
  ): Promise<TimeEntry[]> {
    return this.timeEntryRepo.findByDateRange(
      new Date(startDate),
      new Date(endDate),
    );
  }

  async create(
    employeeId: string,
    dto: CreateTimeEntryDto,
  ): Promise<TimeEntry> {
    const date = new Date(dto.date);
    await this.assertNotOnApprovedVacation(employeeId, date);

    // Validate schedule exists and allocate within limits
    await this.validationService.validateHoursAllocation(
      employeeId,
      date,
      dto.hours,
    );

    const entry = new TimeEntry();
    entry.employeeId = employeeId;
    entry.projectId = dto.projectId;
    entry.date = date;
    entry.hours = dto.hours;
    entry.description = dto.description ?? null;
    return this.timeEntryRepo.save(entry);
  }

  async update(
    id: string,
    employeeId: string,
    dto: UpdateTimeEntryDto,
  ): Promise<TimeEntry> {
    const existing = await this.timeEntryRepo.findById(id);
    if (!existing || existing.employeeId !== employeeId) {
      throw new NotFoundException(`Time entry ${id} not found`);
    }
    const updateData: Partial<TimeEntry> = {};
    if (dto.projectId) updateData.projectId = dto.projectId;
    if (dto.date) {
      const date = new Date(dto.date);
      await this.assertNotOnApprovedVacation(employeeId, date);
      updateData.date = date;
    }
    if (dto.hours !== undefined) {
      // Validate hours allocation, excluding the current entry being updated
      const dateToCheck = dto.date ? new Date(dto.date) : new Date(existing.date);
      await this.validationService.validateHoursAllocation(
        employeeId,
        dateToCheck,
        dto.hours,
        id,
      );
      updateData.hours = dto.hours;
    }
    if (dto.description !== undefined) updateData.description = dto.description;
    return this.timeEntryRepo.update(id, updateData);
  }

  async delete(id: string, employeeId: string): Promise<void> {
    const existing = await this.timeEntryRepo.findById(id);
    if (!existing || existing.employeeId !== employeeId) {
      throw new NotFoundException(`Time entry ${id} not found`);
    }
    return this.timeEntryRepo.delete(id);
  }

  async getAvailableHours(
    employeeId: string,
    dateStr: string,
  ): Promise<{
    availableHours: number;
    scheduledHours: number;
    allocatedHours: number;
    pendingHours: number;
  }> {
    const date = new Date(dateStr);
    const scheduledHours = await this.validationService.validateScheduleExists(
      employeeId,
      date,
    );
    const availableHours = await this.validationService.getAvailableHours(
      employeeId,
      date,
    );

    // Get allocated hours for display
    const entries = await this.timeEntryRepo.findByEmployeeAndDate(
      employeeId,
      date,
    );
    const allocatedHours = entries.reduce((sum, e) => sum + e.hours, 0);
    const pendingHours = scheduledHours - allocatedHours;

    return {
      availableHours: Math.round(availableHours * 100) / 100,
      scheduledHours: Math.round(scheduledHours * 100) / 100,
      allocatedHours: Math.round(allocatedHours * 100) / 100,
      pendingHours: Math.round(pendingHours * 100) / 100,
    };
  }

  async getProjectReport(
    projectId: string,
    startDate: string,
    endDate: string,
  ) {
    const entries = await this.timeEntryRepo.findByProjectAndDateRange(
      projectId,
      new Date(startDate),
      new Date(endDate),
    );
    const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);
    return { entries, totalHours };
  }

  async getEmployeeReport(
    employeeId: string,
    startDate: string,
    endDate: string,
  ) {
    const entries = await this.timeEntryRepo.findByEmployeeAndDateRange(
      employeeId,
      new Date(startDate),
      new Date(endDate),
    );
    const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);
    const byProject: Record<string, number> = {};
    entries.forEach((e) => {
      byProject[e.projectId] = (byProject[e.projectId] || 0) + e.hours;
    });
    return { entries, totalHours, byProject };
  }

  async getHoursVarianceReport(
    startDate: string,
    endDate: string,
  ): Promise<HoursVarianceReportDto> {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const monthKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;

    // Get all employees
    const employees = await this.employeeRepo.findAll();

    // Get schedules for the period
    const schedules = await this.scheduleRepo.findByDateRange(start, end);

    // Get vacations for the period
    const vacations = await this.vacationRepo.findApprovedByDateRange(
      start,
      end,
    );

    // Get time entries for the period
    const timeEntries = await this.timeEntryRepo.findByDateRange(start, end);

    const employeeVariances: HoursVarianceDto[] = [];
    let totalAvailableHours = 0;
    let totalVacationHours = 0;
    let totalLoggedHours = 0;

    for (const emp of employees) {
      // Calculate available hours (working days * 8 hours or based on schedule)
      const empSchedules = schedules.filter((s) => s.employeeId === emp.id);
      const availableHours = empSchedules.length * 8; // Assuming 8-hour workday

      // Calculate vacation hours
      const empVacations = vacations.filter((v) => v.employeeId === emp.id);
      const vacationHours = empVacations.reduce((sum, v) => {
        const vStart = new Date(v.startDate);
        const vEnd = new Date(v.endDate);
        let days = 0;
        for (let d = new Date(vStart); d <= vEnd; d.setDate(d.getDate() + 1)) {
          const day = d.getDay();
          if (day !== 0 && day !== 6) days++; // Count working days only
        }
        return sum + days * 8;
      }, 0);

      // Calculate logged hours
      const empTimeEntries = timeEntries.filter((e) => e.employeeId === emp.id);
      const loggedHours = empTimeEntries.reduce((sum, e) => sum + e.hours, 0);

      // Determine status based on logged vs available hours
      let status: 'MATCH' | 'EXCESS' | 'DEFICIT';
      const threshold = 2; // 2 hour tolerance
      const difference = loggedHours - availableHours;
      if (Math.abs(difference) <= threshold) {
        status = 'MATCH';
      } else if (difference > 0) {
        status = 'EXCESS';
      } else {
        status = 'DEFICIT';
      }

      if (availableHours > 0 || loggedHours > 0) {
        employeeVariances.push({
          employeeId: emp.id,
          employeeName: `${emp.firstName} ${emp.lastName}`,
          month: monthKey,
          availableHours: Math.round(availableHours * 10) / 10,
          vacationHours: Math.round(vacationHours * 10) / 10,
          loggedHours: Math.round(loggedHours * 10) / 10,
          status,
        });

        totalAvailableHours += availableHours;
        totalVacationHours += vacationHours;
        totalLoggedHours += loggedHours;
      }
    }

    return {
      month: monthKey,
      totalAvailableHours: Math.round(totalAvailableHours * 10) / 10,
      totalVacationHours: Math.round(totalVacationHours * 10) / 10,
      totalLoggedHours: Math.round(totalLoggedHours * 10) / 10,
      employees: employeeVariances.sort((a, b) => 
        a.employeeName.localeCompare(b.employeeName)
      ),
    };
  }
}

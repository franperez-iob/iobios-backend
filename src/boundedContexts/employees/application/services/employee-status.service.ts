import { Injectable, Inject, Optional } from '@nestjs/common';
import { Employee } from '../../domain/entities/employee.entity';
import {
  EmployeeTodayStatus,
  EmployeeWithStatusDto,
} from '../dtos/employee-with-status.dto';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../vacations/domain/ports/vacation.persistence.port';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../schedules/domain/ports/schedule.persistence.port';

@Injectable()
export class EmployeeStatusService {
  constructor(
    @Optional()
    @Inject(VACATION_PERSISTENCE_PORT)
    private readonly vacationRepo?: IVacationPersistencePort,
    @Optional()
    @Inject(SCHEDULE_PERSISTENCE_PORT)
    private readonly scheduleRepo?: ISchedulePersistencePort,
  ) {}

  /**
   * Determines today's status for an employee
   * Priority: INACTIVE > ABSENT (vacation) > WEEKEND (returns as INACTIVE) > WORKING (has schedule entry or scheduled to work) > WORKING (default)
   * Note: If has schedule WITHOUT entryTime → WORKING (not yet clocked in, but scheduled to work)
   */
  async getTodayStatus(employee: Employee): Promise<EmployeeTodayStatus> {
    // Check if employee is inactive
    if (!employee.isActive) {
      return EmployeeTodayStatus.INACTIVE;
    }

    // Create today's date - use simple Date constructor to avoid timezone issues
    const today = new Date();

    // Check if employee has approved vacation for today
    if (this.vacationRepo) {
      const approvedVacations =
        await this.vacationRepo.findApprovedByEmployeeAndDate(
          employee.id,
          today,
        );

      if (approvedVacations && approvedVacations.length > 0) {
        return EmployeeTodayStatus.ABSENT;
      }
    }

    // Check if it's weekend (Saturday = 6, Sunday = 0)
    const dayOfWeek = today.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      return EmployeeTodayStatus.INACTIVE;
    }

    // Check if employee has schedule entry for today
    if (this.scheduleRepo) {
      const schedule = await this.scheduleRepo.findByEmployeeAndDate(
        employee.id,
        today,
      );

      // If schedule exists (with or without entryTime), they are scheduled to work
      // Either already working (has entryTime) or will work (no entryTime yet)
      if (schedule) {
        return EmployeeTodayStatus.WORKING;
      }
    }

    // Default: Active employees with no schedule are WORKING
    // (no explicit absence record created)
    return EmployeeTodayStatus.WORKING;
  }

  /**
   * Converts an Employee to EmployeeWithStatusDto with today's status
   */
  async toDto(employee: Employee): Promise<EmployeeWithStatusDto> {
    const todayStatus = await this.getTodayStatus(employee);

    const { statusLabel, statusIcon } = this.getStatusDisplay(todayStatus);

    return {
      id: employee.id,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      role: employee.role,
      isManager: employee.isManager,
      department: employee.department,
      position: employee.position,
      managerId: employee.managerId,
      isActive: employee.isActive,
      createdAt: employee.createdAt,
      updatedAt: employee.updatedAt,
      fullName: employee.fullName,
      todayStatus,
      statusLabel,
      statusIcon,
    };
  }

  /**
   * Converts multiple employees to EmployeeWithStatusDto
   */
  async toDtos(employees: Employee[]): Promise<EmployeeWithStatusDto[]> {
    return Promise.all(employees.map((e) => this.toDto(e)));
  }

  /**
   * Get display label key and icon for status
   */
  private getStatusDisplay(status: EmployeeTodayStatus): {
    statusLabel: string;
    statusIcon: string;
  } {
    switch (status) {
      case EmployeeTodayStatus.WORKING:
        return {
          statusLabel: 'emp_statusWorking',
          statusIcon: '✓',
        };
      case EmployeeTodayStatus.ABSENT:
        return {
          statusLabel: 'emp_statusAbsent',
          statusIcon: '✗',
        };
      case EmployeeTodayStatus.INACTIVE:
        return {
          statusLabel: 'emp_statusInactive',
          statusIcon: '⚠',
        };
      default:
        return {
          statusLabel: 'emp_statusWorking',
          statusIcon: '?',
        };
    }
  }
}

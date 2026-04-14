// Debug version with logging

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

export async function debugTodayStatus(
  employee: Employee,
  vacationRepo?: IVacationPersistencePort,
  scheduleRepo?: ISchedulePersistencePort,
): Promise<{ status: EmployeeTodayStatus; debug: any }> {
  const debug: any = {
    employee: employee.id,
    name: employee.fullName,
    checks: {},
  };

  if (!employee.isActive) {
    debug.checks.inactive = true;
    return { status: EmployeeTodayStatus.INACTIVE, debug };
  }

  const today = new Date();
  const dateStr = today.toISOString().split('T')[0];
  debug.today = dateStr;
  debug.checks.inactive = false;

  // Check vacations
  if (vacationRepo) {
    const vacations = await vacationRepo.findApprovedByEmployeeAndDate(
      employee.id,
      today,
    );
    debug.checks.vacations = { count: vacations?.length || 0, data: vacations };
    if (vacations && vacations.length > 0) {
      debug.result = 'ABSENT (approved vacation)';
      return { status: EmployeeTodayStatus.ABSENT, debug };
    }
  }

  // Check schedules
  if (scheduleRepo) {
    const schedule = await scheduleRepo.findByEmployeeAndDate(
      employee.id,
      today,
    );
    debug.checks.schedule = {
      found: !!schedule,
      entryTime: schedule?.entryTime || null,
    };
    if (schedule && schedule.entryTime) {
      debug.result = 'WORKING (has entry)';
      return { status: EmployeeTodayStatus.WORKING, debug };
    }
  }

  debug.result = 'ABSENT (default - no entry, no vacation)';
  return { status: EmployeeTodayStatus.ABSENT, debug };
}

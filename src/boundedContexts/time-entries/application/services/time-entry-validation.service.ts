import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../schedules/domain/ports/schedule.persistence.port';
import {
  ITimeEntryPersistencePort,
  TIME_ENTRY_PERSISTENCE_PORT,
} from '../../domain/ports/time-entry.persistence.port';

@Injectable()
export class TimeEntryValidationService {
  constructor(
    @Inject(SCHEDULE_PERSISTENCE_PORT)
    private readonly scheduleRepo: ISchedulePersistencePort,
    @Inject(TIME_ENTRY_PERSISTENCE_PORT)
    private readonly timeEntryRepo: ITimeEntryPersistencePort,
  ) {}

  /**
   * Validate that employee has a schedule for the given date
   * Returns the total worked hours from the schedule
   */
  async validateScheduleExists(
    employeeId: string,
    date: Date,
  ): Promise<number> {
    const schedule = await this.scheduleRepo.findByEmployeeAndDate(
      employeeId,
      date,
    );

    if (!schedule) {
      throw new BadRequestException(
        'Cannot log hours without a prior schedule for this day',
      );
    }

    // Calculate total worked hours from schedule (entryTime to exitTime, minus lunch break)
    if (!schedule.entryTime || !schedule.exitTime) {
      throw new BadRequestException(
        'The schedule must have entry and exit times registered',
      );
    }

    // Use the schedule's getTotalWorkedHours() method if available
    const totalWorkedHours =
      schedule.getTotalWorkedHours?.() || this.calculateHours(schedule);
    return totalWorkedHours;
  }

  /**
   * Calculate total available hours for a given employee and date
   * Returns: Total scheduled hours - Already allocated hours
   */
  async getAvailableHours(employeeId: string, date: Date): Promise<number> {
    const totalScheduled = await this.validateScheduleExists(employeeId, date);

    // Get sum of all time entries for this employee on this date
    const entries = await this.timeEntryRepo.findByEmployeeAndDate(
      employeeId,
      date,
    );
    const allocatedHours = entries.reduce((sum, e) => sum + e.hours, 0);

    const available = totalScheduled - allocatedHours;
    return Math.max(0, available); // Return 0 if negative (shouldn't happen with proper validation)
  }

  /**
   * Validate that total hours allocated don't exceed scheduled hours
   */
  async validateHoursAllocation(
    employeeId: string,
    date: Date,
    newEntryHours: number,
    excludeEntryId?: string, // ID of entry being updated, to exclude from current sum
  ): Promise<void> {
    const totalScheduled = await this.validateScheduleExists(employeeId, date);

    // Get current allocations
    const entries = await this.timeEntryRepo.findByEmployeeAndDate(
      employeeId,
      date,
    );
    let currentAllocated = entries.reduce((sum, e) => sum + e.hours, 0);

    // If updating, exclude the old entry
    if (excludeEntryId) {
      const oldEntry = entries.find((e) => e.id === excludeEntryId);
      if (oldEntry) {
        currentAllocated -= oldEntry.hours;
      }
    }

    const totalAfterNew = currentAllocated + newEntryHours;

    if (totalAfterNew > totalScheduled) {
      throw new BadRequestException(
        `Cannot allocate ${newEntryHours}h. Only ${this.getAvailableHoursSync(totalScheduled, currentAllocated)}h available.`,
      );
    }
  }

  /**
   * Helper method to calculate hours from schedule entry/exit times and lunch break
   */
  private calculateHours(schedule: any): number {
    if (!schedule.entryTime || !schedule.exitTime) return 0;

    const entry = this.timeToMinutes(schedule.entryTime);
    const exit = this.timeToMinutes(schedule.exitTime);
    let worked = exit - entry;

    // Subtract lunch break if present
    if (schedule.lunchOutTime && schedule.lunchBackTime) {
      const lunchOut = this.timeToMinutes(schedule.lunchOutTime);
      const lunchBack = this.timeToMinutes(schedule.lunchBackTime);
      worked -= lunchBack - lunchOut;
    }

    // Convert to hours and round to 2 decimals
    return Math.round((worked / 60) * 100) / 100;
  }

  /**
   * Convert HH:MM time string to minutes
   */
  private timeToMinutes(timeStr: string): number {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Synchronous helper for getting available hours (for error messages)
   */
  private getAvailableHoursSync(
    totalScheduled: number,
    currentAllocated: number,
  ): number {
    const available = totalScheduled - currentAllocated;
    return Math.max(0, available);
  }
}

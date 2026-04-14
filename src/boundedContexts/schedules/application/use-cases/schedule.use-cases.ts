import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../domain/ports/schedule.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../vacations/domain/ports/vacation.persistence.port';
import { Schedule } from '../../domain/entities/schedule.entity';
import { UpsertScheduleDto } from '../dtos/upsert-schedule.dto';

@Injectable()
export class ScheduleUseCases {
  constructor(
    @Inject(SCHEDULE_PERSISTENCE_PORT)
    private readonly scheduleRepo: ISchedulePersistencePort,
    @Inject(VACATION_PERSISTENCE_PORT)
    private readonly vacationRepo: IVacationPersistencePort,
  ) {}

  async upsert(employeeId: string, dto: UpsertScheduleDto): Promise<Schedule> {
    const date = new Date(dto.date);
    const conflicts = await this.vacationRepo.findApprovedByEmployeeAndDate(
      employeeId,
      date,
    );
    if (conflicts.length > 0) {
      throw new BadRequestException(
        'Cannot register a schedule on an approved vacation day',
      );
    }
    const existing = await this.scheduleRepo.findByEmployeeAndDate(
      employeeId,
      date,
    );

    if (existing) {
      return this.scheduleRepo.update(existing.id, {
        entryTime: dto.entryTime ?? existing.entryTime,
        lunchOutTime: dto.lunchOutTime ?? existing.lunchOutTime,
        lunchBackTime: dto.lunchBackTime ?? existing.lunchBackTime,
        exitTime: dto.exitTime ?? existing.exitTime,
        notes: dto.notes ?? existing.notes,
      });
    }

    const schedule = new Schedule();
    schedule.employeeId = employeeId;
    schedule.date = date;
    schedule.entryTime = dto.entryTime ?? null;
    schedule.lunchOutTime = dto.lunchOutTime ?? null;
    schedule.lunchBackTime = dto.lunchBackTime ?? null;
    schedule.exitTime = dto.exitTime ?? null;
    schedule.notes = dto.notes ?? null;

    return this.scheduleRepo.save(schedule);
  }

  async findByEmployeeAndDateRange(
    employeeId: string,
    startDate: string,
    endDate: string,
  ): Promise<Schedule[]> {
    return this.scheduleRepo.findByEmployeeAndDateRange(
      employeeId,
      new Date(startDate),
      new Date(endDate),
    );
  }

  async findByDateRange(
    startDate: string,
    endDate: string,
  ): Promise<Schedule[]> {
    return this.scheduleRepo.findByDateRange(
      new Date(startDate),
      new Date(endDate),
    );
  }
}

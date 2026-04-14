import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TimeEntryValidationService } from '../../../../../src/boundedContexts/time-entries/application/services/time-entry-validation.service';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/schedules/domain/ports/schedule.persistence.port';
import {
  ITimeEntryPersistencePort,
  TIME_ENTRY_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/time-entries/domain/ports/time-entry.persistence.port';
import { Schedule } from '../../../../../src/boundedContexts/schedules/domain/entities/schedule.entity';
import { TimeEntry } from '../../../../../src/boundedContexts/time-entries/domain/entities/time-entry.entity';

describe('TimeEntryValidationService', () => {
  let service: TimeEntryValidationService;
  let scheduleRepo: ISchedulePersistencePort;
  let timeEntryRepo: ITimeEntryPersistencePort;

  const timeToMinutes = (timeStr: string): number => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const createMockSchedule = (
    id: string,
    employeeId: string,
    date: Date,
    entryTime: string | null = '09:00',
    lunchOutTime: string | null = '12:00',
    lunchBackTime: string | null = '13:00',
    exitTime: string | null = '17:00',
  ): Schedule => ({
    id,
    employeeId,
    date,
    entryTime,
    lunchOutTime,
    lunchBackTime,
    exitTime,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getTotalWorkedMinutes: () => {
      if (!entryTime || !exitTime) return 0;
      const entry = timeToMinutes(entryTime);
      const exit = timeToMinutes(exitTime);
      let worked = exit - entry;
      if (lunchOutTime && lunchBackTime) {
        const lunchOut = timeToMinutes(lunchOutTime);
        const lunchBack = timeToMinutes(lunchBackTime);
        worked -= lunchBack - lunchOut;
      }
      return worked;
    },
    getTotalWorkedHours: () => {
      if (!entryTime || !exitTime) return 0;
      const minutes = (() => {
        if (!entryTime || !exitTime) return 0;
        const entry = timeToMinutes(entryTime);
        const exit = timeToMinutes(exitTime);
        let worked = exit - entry;
        if (lunchOutTime && lunchBackTime) {
          const lunchOut = timeToMinutes(lunchOutTime);
          const lunchBack = timeToMinutes(lunchBackTime);
          worked -= lunchBack - lunchOut;
        }
        return worked;
      })();
      return Math.round((minutes / 60) * 100) / 100;
    },
  });

  const createMockTimeEntry = (
    id: string,
    employeeId: string,
    projectId: string,
    date: Date,
    hours: number,
  ): TimeEntry => ({
    id,
    employeeId,
    projectId,
    date,
    hours,
    description: 'Work on project',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimeEntryValidationService,
        {
          provide: SCHEDULE_PERSISTENCE_PORT,
          useValue: {
            findByEmployeeAndDate: jest.fn(),
          },
        },
        {
          provide: TIME_ENTRY_PERSISTENCE_PORT,
          useValue: {
            findByEmployeeAndDate: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<TimeEntryValidationService>(
      TimeEntryValidationService,
    );
    scheduleRepo = module.get<ISchedulePersistencePort>(
      SCHEDULE_PERSISTENCE_PORT,
    );
    timeEntryRepo = module.get<ITimeEntryPersistencePort>(
      TIME_ENTRY_PERSISTENCE_PORT,
    );
  });

  describe('validateScheduleExists', () => {
    it('should return total worked hours when schedule exists', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);

      const hours = await service.validateScheduleExists('emp-1', date);

      // 09:00 to 17:00 minus 1 hour lunch = 7 hours
      expect(hours).toBe(7);
    });

    it('should throw error when schedule does not exist', async () => {
      const date = new Date();

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(null);

      await expect(service.validateScheduleExists('emp-1', date)).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        service.validateScheduleExists('emp-1', date),
      ).rejects.toThrow('Cannot log hours without a prior schedule for this day');
    });

    it('should throw error when schedule has no entry time', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date, null, null, null, '17:00');

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);

      await expect(service.validateScheduleExists('emp-1', date)).rejects.toThrow(
        'The schedule must have entry and exit times registered',
      );
    });

    it('should throw error when schedule has no exit time', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date, '09:00', null, null, null);

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);

      await expect(service.validateScheduleExists('emp-1', date)).rejects.toThrow(
        'The schedule must have entry and exit times registered',
      );
    });

    it('should calculate correct hours without lunch break', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date, '09:00', null, null, '17:00');

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);

      const hours = await service.validateScheduleExists('emp-1', date);

      // 09:00 to 17:00 = 8 hours
      expect(hours).toBe(8);
    });

    it('should calculate correct hours with lunch break', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date, '09:00', '12:00', '13:00', '17:00');

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);

      const hours = await service.validateScheduleExists('emp-1', date);

      // 09:00 to 17:00 minus 1 hour lunch = 7 hours
      expect(hours).toBe(7);
    });
  });

  describe('getAvailableHours', () => {
    it('should return all hours when no time entries exist', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue([]);

      const available = await service.getAvailableHours('emp-1', date);

      expect(available).toBe(7); // 09:00-17:00 minus 1 hour lunch
    });

    it('should subtract allocated hours from scheduled hours', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const entries = [
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 3),
        createMockTimeEntry('te-2', 'emp-1', 'proj-2', date, 2),
      ];

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue(entries);

      const available = await service.getAvailableHours('emp-1', date);

      expect(available).toBe(2); // 7 - 5
    });

    it('should return 0 when all hours are allocated', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const entries = [createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 7)];

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue(entries);

      const available = await service.getAvailableHours('emp-1', date);

      expect(available).toBe(0);
    });

    it('should return 0 when entries exceed scheduled hours', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const entries = [createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 10)];

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue(entries);

      const available = await service.getAvailableHours('emp-1', date);

      expect(available).toBe(0); // Should not return negative
    });

    it('should throw error when schedule does not exist', async () => {
      const date = new Date();

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(null);

      await expect(service.getAvailableHours('emp-1', date)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('validateHoursAllocation', () => {
    it('should pass when allocation is within available hours', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const entries = [createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 3)];

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue(entries);

      // Should not throw
      await expect(
        service.validateHoursAllocation('emp-1', date, 4),
      ).resolves.toBeUndefined();
    });

    it('should throw error when new entry exceeds available hours', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const entries = [createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 5)];

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue(entries);

      await expect(
        service.validateHoursAllocation('emp-1', date, 3),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.validateHoursAllocation('emp-1', date, 3),
      ).rejects.toThrow('Cannot allocate 3h');
    });

    it('should exclude old entry when updating', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const oldEntry = createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 3);
      const otherEntry = createMockTimeEntry('te-2', 'emp-1', 'proj-2', date, 2);

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest
        .spyOn(timeEntryRepo, 'findByEmployeeAndDate')
        .mockResolvedValue([oldEntry, otherEntry]);

      // 7 total hours, 2 from other entry, so 5 available
      // Adding 4 hours to update the old 3 hour entry should work (2 + 4 = 6 < 7)
      await expect(
        service.validateHoursAllocation('emp-1', date, 4, 'te-1'),
      ).resolves.toBeUndefined();
    });

    it('should throw error when updated entry exceeds limits', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const oldEntry = createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 3);
      const otherEntry = createMockTimeEntry('te-2', 'emp-1', 'proj-2', date, 4);

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest
        .spyOn(timeEntryRepo, 'findByEmployeeAndDate')
        .mockResolvedValue([oldEntry, otherEntry]);

      // 7 total, 4 from other, so 3 available
      // Updating old entry to 5 hours should fail (4 + 5 > 7)
      await expect(
        service.validateHoursAllocation('emp-1', date, 5, 'te-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw error when schedule does not exist', async () => {
      const date = new Date();

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(null);

      await expect(
        service.validateHoursAllocation('emp-1', date, 2),
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle entry not found in list gracefully', async () => {
      const date = new Date();
      const schedule = createMockSchedule('sch-1', 'emp-1', date);
      const entry = createMockTimeEntry('te-1', 'emp-1', 'proj-1', date, 3);

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(schedule);
      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDate').mockResolvedValue([entry]);

      // When excluding a non-existent entry, it should be treated as not found
      // So 3 + 4 = 7, which equals the limit, so it should pass
      await expect(
        service.validateHoursAllocation('emp-1', date, 4, 'non-existent'),
      ).resolves.toBeUndefined();
    });
  });
});

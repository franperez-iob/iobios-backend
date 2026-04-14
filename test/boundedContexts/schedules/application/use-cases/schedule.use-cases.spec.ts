import { Test, TestingModule } from '@nestjs/testing';
import { ScheduleUseCases } from '../../../../../src/boundedContexts/schedules/application/use-cases/schedule.use-cases';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/schedules/domain/ports/schedule.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/vacations/domain/ports/vacation.persistence.port';
import { Schedule } from '../../../../../src/boundedContexts/schedules/domain/entities/schedule.entity';
import { UpsertScheduleDto } from '../../../../../src/boundedContexts/schedules/application/dtos/upsert-schedule.dto';

describe('ScheduleUseCases', () => {
  let useCases: ScheduleUseCases;
  let scheduleRepo: jest.Mocked<ISchedulePersistencePort>;

  const createMockSchedule = (id: string, employeeId: string, date: Date): Schedule => ({
    id,
    employeeId,
    date,
    entryTime: '09:00',
    lunchOutTime: '12:00',
    lunchBackTime: '13:00',
    exitTime: '17:00',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getTotalWorkedMinutes: () => 480,
    getTotalWorkedHours: () => 8,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleUseCases,
        {
          provide: SCHEDULE_PERSISTENCE_PORT,
          useValue: {
            findByEmployeeAndDate: jest.fn().mockResolvedValue(null),
            findByEmployeeAndDateRange: jest.fn().mockResolvedValue([]),
            findByDateRange: jest.fn().mockResolvedValue([]),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: VACATION_PERSISTENCE_PORT,
          useValue: {
            findApprovedByEmployeeAndDate: jest.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();

    useCases = module.get<ScheduleUseCases>(ScheduleUseCases);
    scheduleRepo = module.get(SCHEDULE_PERSISTENCE_PORT);
  });

  describe('upsert', () => {
    it('should create new schedule for employee', async () => {
      const dto: UpsertScheduleDto = {
        date: '2026-04-15',
        entryTime: '09:00',
        lunchOutTime: '12:00',
        lunchBackTime: '13:00',
        exitTime: '17:00',
      };
      const schedule = createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15'));

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(null);
      jest.spyOn(scheduleRepo, 'save').mockResolvedValue(schedule);

      const result = await useCases.upsert('emp-1', dto);

      expect(result).toBeDefined();
      expect(scheduleRepo.save).toHaveBeenCalled();
    });

    it('should update existing schedule', async () => {
      const dto: UpsertScheduleDto = {
        date: '2026-04-15',
        entryTime: '10:00',
        lunchOutTime: '12:30',
        lunchBackTime: '13:30',
        exitTime: '18:00',
      };
      const existingSchedule = createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15'));
      const updatedSchedule = createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15'));

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(existingSchedule);
      jest.spyOn(scheduleRepo, 'update').mockResolvedValue(updatedSchedule);

      const result = await useCases.upsert('emp-1', dto);

      expect(result).toBeDefined();
      expect(scheduleRepo.update).toHaveBeenCalled();
    });

    it('should handle partial time updates', async () => {
      const dto: UpsertScheduleDto = {
        date: '2026-04-15',
        entryTime: '09:00',
      };
      const schedule = createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15'));

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDate').mockResolvedValue(null);
      jest.spyOn(scheduleRepo, 'save').mockResolvedValue(schedule);

      const result = await useCases.upsert('emp-1', dto);

      expect(result).toBeDefined();
    });
  });

  describe('findByEmployeeAndDateRange', () => {
    it('should return schedules for employee within date range', async () => {
      const schedules = [
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-10')),
        createMockSchedule('sch-2', 'emp-1', new Date('2026-04-11')),
      ];

      jest.spyOn(scheduleRepo, 'findByEmployeeAndDateRange').mockResolvedValue(schedules);

      const result = await useCases.findByEmployeeAndDateRange('emp-1', '2026-04-10', '2026-04-15');

      expect(result).toHaveLength(2);
      expect(scheduleRepo.findByEmployeeAndDateRange).toHaveBeenCalledWith(
        'emp-1',
        new Date('2026-04-10'),
        new Date('2026-04-15'),
      );
    });

    it('should return empty array when no schedules exist', async () => {
      jest.spyOn(scheduleRepo, 'findByEmployeeAndDateRange').mockResolvedValue([]);

      const result = await useCases.findByEmployeeAndDateRange('emp-1', '2026-04-20', '2026-04-25');

      expect(result).toEqual([]);
    });
  });

  describe('findByDateRange', () => {
    it('should return all schedules within date range', async () => {
      const schedules = [
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-10')),
        createMockSchedule('sch-2', 'emp-2', new Date('2026-04-10')),
      ];

      jest.spyOn(scheduleRepo, 'findByDateRange').mockResolvedValue(schedules);

      const result = await useCases.findByDateRange('2026-04-10', '2026-04-15');

      expect(result).toEqual(schedules);
      expect(scheduleRepo.findByDateRange).toHaveBeenCalledWith(
        new Date('2026-04-10'),
        new Date('2026-04-15'),
      );
    });

    it('should handle empty results', async () => {
      jest.spyOn(scheduleRepo, 'findByDateRange').mockResolvedValue([]);

      const result = await useCases.findByDateRange('2026-04-20', '2026-04-25');

      expect(result).toEqual([]);
    });
  });
});

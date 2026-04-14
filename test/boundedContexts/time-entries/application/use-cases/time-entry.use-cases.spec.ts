import { Test, TestingModule } from '@nestjs/testing';
import { TimeEntryUseCases } from '../../../../../src/boundedContexts/time-entries/application/use-cases/time-entry.use-cases';
import {
  ITimeEntryPersistencePort,
  TIME_ENTRY_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/time-entries/domain/ports/time-entry.persistence.port';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/schedules/domain/ports/schedule.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/vacations/domain/ports/vacation.persistence.port';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import { TimeEntry } from '../../../../../src/boundedContexts/time-entries/domain/entities/time-entry.entity';
import {
  CreateTimeEntryDto,
  UpdateTimeEntryDto,
} from '../../../../../src/boundedContexts/time-entries/application/dtos/create-time-entry.dto';
import { TimeEntryValidationService } from '../../../../../src/boundedContexts/time-entries/application/services/time-entry-validation.service';

describe('TimeEntryUseCases', () => {
  let useCases: TimeEntryUseCases;
  let timeEntryRepo: jest.Mocked<ITimeEntryPersistencePort>;
  let vacationRepo: jest.Mocked<IVacationPersistencePort>;

  const createMockTimeEntry = (id: string, employeeId: string): TimeEntry => ({
    id,
    employeeId,
    projectId: 'proj-1',
    date: new Date('2026-04-15'),
    hours: 8,
    description: 'Development work',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimeEntryUseCases,
        {
          provide: TIME_ENTRY_PERSISTENCE_PORT,
          useValue: {
            findByEmployee: jest.fn(),
            findByEmployeeAndDateRange: jest.fn(),
            findByProject: jest.fn(),
            findByDateRange: jest.fn(),
            findById: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: SCHEDULE_PERSISTENCE_PORT,
          useValue: {
            findByEmployeeAndDate: jest.fn(),
            findByEmployeeAndDateRange: jest.fn(),
            findByDateRange: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: VACATION_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findByEmployee: jest.fn(),
            findApprovedByEmployeeAndDate: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: EMPLOYEE_PERSISTENCE_PORT,
          useValue: {
            findById: jest.fn(),
            findAll: jest.fn(),
            findByEmail: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: TimeEntryValidationService,
          useValue: {
            validateScheduleExists: jest.fn().mockResolvedValue(8),
            validateHoursAllocation: jest.fn().mockResolvedValue(true),
            assertNotOnApprovedVacation: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile();

    useCases = module.get<TimeEntryUseCases>(TimeEntryUseCases);
    timeEntryRepo = module.get(TIME_ENTRY_PERSISTENCE_PORT);
    vacationRepo = module.get(VACATION_PERSISTENCE_PORT);
  });

  describe('findByEmployee', () => {
    it('should return time entries for employee', async () => {
      const entries = [
        createMockTimeEntry('te-1', 'emp-1'),
        createMockTimeEntry('te-2', 'emp-1'),
      ];

      jest.spyOn(timeEntryRepo, 'findByEmployee').mockResolvedValue(entries);

      const result = await useCases.findByEmployee('emp-1');

      expect(result).toEqual(entries);
    });

    it('should return empty array when no entries exist', async () => {
      jest.spyOn(timeEntryRepo, 'findByEmployee').mockResolvedValue([]);

      const result = await useCases.findByEmployee('emp-1');

      expect(result).toEqual([]);
    });
  });

  describe('findByEmployeeAndDateRange', () => {
    it('should return time entries within date range', async () => {
      const entries = [createMockTimeEntry('te-1', 'emp-1')];

      jest.spyOn(timeEntryRepo, 'findByEmployeeAndDateRange').mockResolvedValue(entries);

      const result = await useCases.findByEmployeeAndDateRange('emp-1', '2026-04-10', '2026-04-20');

      expect(result).toEqual(entries);
    });
  });

  describe('findByProject', () => {
    it('should return time entries for project', async () => {
      const entries = [
        createMockTimeEntry('te-1', 'emp-1'),
        createMockTimeEntry('te-2', 'emp-2'),
      ];

      jest.spyOn(timeEntryRepo, 'findByProject').mockResolvedValue(entries);

      const result = await useCases.findByProject('proj-1');

      expect(result).toEqual(entries);
    });
  });

  describe('findByDateRange', () => {
    it('should return all time entries within date range', async () => {
      const entries = [
        createMockTimeEntry('te-1', 'emp-1'),
        createMockTimeEntry('te-2', 'emp-2'),
      ];

      jest.spyOn(timeEntryRepo, 'findByDateRange').mockResolvedValue(entries);

      const result = await useCases.findByDateRange('2026-04-10', '2026-04-20');

      expect(result).toEqual(entries);
    });
  });

  describe('create', () => {
    it('should create time entry', async () => {
      const dto: CreateTimeEntryDto = {
        projectId: 'proj-1',
        date: '2026-04-15',
        hours: 4,
        description: 'Feature development',
      };
      const newEntry = createMockTimeEntry('te-new', 'emp-1');

      jest.spyOn(vacationRepo, 'findApprovedByEmployeeAndDate').mockResolvedValue([]);
      jest.spyOn(timeEntryRepo, 'save').mockResolvedValue(newEntry);

      const result = await useCases.create('emp-1', dto);

      expect(result).toBeDefined();
    });
  });

  describe('update', () => {
    it('should update time entry', async () => {
      const dto: UpdateTimeEntryDto = {
        hours: 6,
        description: 'Updated description',
      };
      const existingEntry = createMockTimeEntry('te-1', 'emp-1');
      const updatedEntry = createMockTimeEntry('te-1', 'emp-1');
      updatedEntry.hours = 6;
      updatedEntry.description = 'Updated description';

      jest.spyOn(timeEntryRepo, 'findById').mockResolvedValue(existingEntry);
      jest.spyOn(timeEntryRepo, 'update').mockResolvedValue(updatedEntry);

      const result = await useCases.update('te-1', 'emp-1', dto);

      expect(result).toBeDefined();
    });
  });

  describe('delete', () => {
    it('should delete time entry', async () => {
      const existingEntry = createMockTimeEntry('te-1', 'emp-1');

      jest.spyOn(timeEntryRepo, 'findById').mockResolvedValue(existingEntry);
      jest.spyOn(timeEntryRepo, 'delete').mockResolvedValue(undefined);

      await useCases.delete('te-1', 'emp-1');

      expect(timeEntryRepo.delete).toHaveBeenCalled();
    });
  });
});

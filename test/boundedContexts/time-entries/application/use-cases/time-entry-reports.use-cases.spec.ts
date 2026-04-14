import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TimeEntryUseCases } from '../../../../../src/boundedContexts/time-entries/application/use-cases/time-entry.use-cases';
import {
  ITimeEntryPersistencePort,
  TIME_ENTRY_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/time-entries/domain/ports/time-entry.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/vacations/domain/ports/vacation.persistence.port';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/schedules/domain/ports/schedule.persistence.port';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import { TimeEntry } from '../../../../../src/boundedContexts/time-entries/domain/entities/time-entry.entity';
import { TimeEntryValidationService } from '../../../../../src/boundedContexts/time-entries/application/services/time-entry-validation.service';
import {
  Employee,
  EmployeeRole,
} from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { Schedule } from '../../../../../src/boundedContexts/schedules/domain/entities/schedule.entity';
import {
  Vacation,
  VacationStatus,
  VacationType,
  DeletionRequestStatus,
} from '../../../../../src/boundedContexts/vacations/domain/entities/vacation.entity';

describe('TimeEntryUseCases - Reports & Edge Cases', () => {
  let useCases: TimeEntryUseCases;
  let timeEntryRepo: jest.Mocked<ITimeEntryPersistencePort>;
  let vacationRepo: jest.Mocked<IVacationPersistencePort>;
  let scheduleRepo: jest.Mocked<ISchedulePersistencePort>;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;
  let validationService: jest.Mocked<TimeEntryValidationService>;

  const createMockTimeEntry = (
    id: string,
    employeeId: string,
    projectId = 'proj-1',
    hours = 4,
    date = new Date('2026-04-15'),
  ): TimeEntry => ({
    id,
    employeeId,
    projectId,
    date,
    hours,
    description: 'Work',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const createMockEmployee = (
    id: string,
    firstName: string,
    lastName: string,
  ): Employee => ({
    id,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}@example.com`,
    password: 'hashed',
    role: EmployeeRole.EMPLOYEE,
    isManager: false,
    managerId: null,
    department: 'Engineering',
    position: 'Developer',
    isActive: true,
    vacationDaysUsed: 0,
    vacationDaysYear: 2026,
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName(): string {
      return `${this.firstName} ${this.lastName}`;
    },
  });

  const createMockSchedule = (
    id: string,
    employeeId: string,
    date: Date,
  ): Schedule => ({
    id,
    employeeId,
    date,
    entryTime: '09:00',
    lunchOutTime: '13:00',
    lunchBackTime: '14:00',
    exitTime: '17:00',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getTotalWorkedMinutes: () => 420, // 7 hours
    getTotalWorkedHours: () => 7,
  });

  const createMockVacation = (
    id: string,
    employeeId: string,
    startDate: string,
    endDate: string,
  ): Vacation => ({
    id,
    employeeId,
    startDate: new Date(startDate),
    endDate: new Date(endDate),
    status: VacationStatus.APPROVED,
    type: VacationType.HOLIDAY,
    approvedById: 'admin-1',
    notes: null,
    adminNotes: null,
    deletionRequestStatus: DeletionRequestStatus.NONE,
    deletionRequestNotes: null,
    deletionApprovedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getWorkingDays: () => 5,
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
            findByEmployeeAndDate: jest.fn(),
            findByProject: jest.fn(),
            findByProjectAndDateRange: jest.fn(),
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
            findApprovedByDateRange: jest.fn(),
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
            validateHoursAllocation: jest.fn().mockResolvedValue(undefined),
            getAvailableHours: jest.fn().mockResolvedValue(8),
          },
        },
      ],
    }).compile();

    useCases = module.get<TimeEntryUseCases>(TimeEntryUseCases);
    timeEntryRepo = module.get(TIME_ENTRY_PERSISTENCE_PORT);
    vacationRepo = module.get(VACATION_PERSISTENCE_PORT);
    scheduleRepo = module.get(SCHEDULE_PERSISTENCE_PORT);
    employeeRepo = module.get(EMPLOYEE_PERSISTENCE_PORT);
    validationService = module.get(TimeEntryValidationService);
  });

  // ─── create edge cases ─────────────────────────────────────────────

  describe('create - vacation conflict', () => {
    it('should throw BadRequestException when employee is on approved vacation', async () => {
      vacationRepo.findApprovedByEmployeeAndDate.mockResolvedValue([
        createMockVacation('vac-1', 'emp-1', '2026-04-15', '2026-04-15'),
      ]);

      await expect(
        useCases.create('emp-1', {
          projectId: 'proj-1',
          date: '2026-04-15',
          hours: 4,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should delegate hours validation to validationService', async () => {
      vacationRepo.findApprovedByEmployeeAndDate.mockResolvedValue([]);
      timeEntryRepo.save.mockResolvedValue(
        createMockTimeEntry('te-new', 'emp-1'),
      );

      await useCases.create('emp-1', {
        projectId: 'proj-1',
        date: '2026-04-15',
        hours: 4,
      });

      expect(validationService.validateHoursAllocation).toHaveBeenCalledWith(
        'emp-1',
        expect.any(Date),
        4,
      );
    });
  });

  // ─── update edge cases ─────────────────────────────────────────────

  describe('update - edge cases', () => {
    it('should throw NotFoundException when entry does not exist', async () => {
      timeEntryRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.update('nonexistent', 'emp-1', { hours: 5 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when entry belongs to different employee', async () => {
      const entry = createMockTimeEntry('te-1', 'emp-2');
      timeEntryRepo.findById.mockResolvedValue(entry);

      await expect(
        useCases.update('te-1', 'emp-1', { hours: 5 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should check vacation conflict when updating date', async () => {
      const entry = createMockTimeEntry('te-1', 'emp-1');
      timeEntryRepo.findById.mockResolvedValue(entry);
      vacationRepo.findApprovedByEmployeeAndDate.mockResolvedValue([
        createMockVacation('vac-1', 'emp-1', '2026-05-01', '2026-05-01'),
      ]);

      await expect(
        useCases.update('te-1', 'emp-1', { date: '2026-05-01' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should validate hours allocation with excludeEntryId', async () => {
      const entry = createMockTimeEntry('te-1', 'emp-1');
      const updatedEntry = { ...entry, hours: 6 };
      timeEntryRepo.findById.mockResolvedValue(entry);
      timeEntryRepo.update.mockResolvedValue(updatedEntry);

      await useCases.update('te-1', 'emp-1', { hours: 6 });

      expect(validationService.validateHoursAllocation).toHaveBeenCalledWith(
        'emp-1',
        entry.date,
        6,
        'te-1',
      );
    });

    it('should update only provided fields', async () => {
      const entry = createMockTimeEntry('te-1', 'emp-1');
      const updatedEntry = { ...entry, description: 'Updated' };
      timeEntryRepo.findById.mockResolvedValue(entry);
      timeEntryRepo.update.mockResolvedValue(updatedEntry);

      await useCases.update('te-1', 'emp-1', { description: 'Updated' });

      expect(timeEntryRepo.update).toHaveBeenCalledWith('te-1', {
        description: 'Updated',
      });
    });
  });

  // ─── delete edge cases ─────────────────────────────────────────────

  describe('delete - edge cases', () => {
    it('should throw NotFoundException when entry belongs to other employee', async () => {
      const entry = createMockTimeEntry('te-1', 'emp-2');
      timeEntryRepo.findById.mockResolvedValue(entry);

      await expect(useCases.delete('te-1', 'emp-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── getAvailableHours ─────────────────────────────────────────────

  describe('getAvailableHours', () => {
    it('should return available, scheduled, allocated, and pending hours', async () => {
      validationService.validateScheduleExists.mockResolvedValue(8);
      validationService.getAvailableHours.mockResolvedValue(5);
      timeEntryRepo.findByEmployeeAndDate.mockResolvedValue([
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 3),
      ]);

      const result = await useCases.getAvailableHours('emp-1', '2026-04-15');

      expect(result).toEqual({
        availableHours: 5,
        scheduledHours: 8,
        allocatedHours: 3,
        pendingHours: 5,
      });
    });

    it('should return zeros when no hours allocated', async () => {
      validationService.validateScheduleExists.mockResolvedValue(8);
      validationService.getAvailableHours.mockResolvedValue(8);
      timeEntryRepo.findByEmployeeAndDate.mockResolvedValue([]);

      const result = await useCases.getAvailableHours('emp-1', '2026-04-15');

      expect(result.allocatedHours).toBe(0);
      expect(result.pendingHours).toBe(8);
    });

    it('should round values to 2 decimals', async () => {
      validationService.validateScheduleExists.mockResolvedValue(7.333);
      validationService.getAvailableHours.mockResolvedValue(4.166);
      timeEntryRepo.findByEmployeeAndDate.mockResolvedValue([
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 3.167),
      ]);

      const result = await useCases.getAvailableHours('emp-1', '2026-04-15');

      expect(result.availableHours).toBe(4.17);
      expect(result.scheduledHours).toBe(7.33);
      expect(result.allocatedHours).toBe(3.17);
    });
  });

  // ─── getProjectReport ──────────────────────────────────────────────

  describe('getProjectReport', () => {
    it('should aggregate hours by project', async () => {
      const entries = [
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 3),
        createMockTimeEntry('te-2', 'emp-1', 'proj-1', 5),
        createMockTimeEntry('te-3', 'emp-2', 'proj-1', 2),
      ];
      timeEntryRepo.findByProjectAndDateRange.mockResolvedValue(entries);

      const result = await useCases.getProjectReport(
        'proj-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.entries).toHaveLength(3);
      expect(result.totalHours).toBe(10);
    });

    it('should return 0 total hours when no entries', async () => {
      timeEntryRepo.findByProjectAndDateRange.mockResolvedValue([]);

      const result = await useCases.getProjectReport(
        'proj-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.entries).toHaveLength(0);
      expect(result.totalHours).toBe(0);
    });
  });

  // ─── getEmployeeReport ─────────────────────────────────────────────

  describe('getEmployeeReport', () => {
    it('should aggregate hours by project for an employee', async () => {
      const entries = [
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 4),
        createMockTimeEntry('te-2', 'emp-1', 'proj-2', 3),
        createMockTimeEntry('te-3', 'emp-1', 'proj-1', 2),
      ];
      timeEntryRepo.findByEmployeeAndDateRange.mockResolvedValue(entries);

      const result = await useCases.getEmployeeReport(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.totalHours).toBe(9);
      expect(result.byProject).toEqual({
        'proj-1': 6,
        'proj-2': 3,
      });
    });

    it('should return empty byProject when no entries', async () => {
      timeEntryRepo.findByEmployeeAndDateRange.mockResolvedValue([]);

      const result = await useCases.getEmployeeReport(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.totalHours).toBe(0);
      expect(result.byProject).toEqual({});
    });
  });

  // ─── getHoursVarianceReport ─────────────────────────────────────────

  describe('getHoursVarianceReport', () => {
    it('should calculate MATCH status within 2h tolerance', async () => {
      const employees = [createMockEmployee('emp-1', 'Alice', 'Smith')];
      const schedules = [
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
        createMockSchedule('sch-2', 'emp-1', new Date('2026-04-16')),
      ];
      const timeEntries = [
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 8, new Date('2026-04-15')),
        createMockTimeEntry('te-2', 'emp-1', 'proj-1', 7, new Date('2026-04-16')),
      ];

      employeeRepo.findAll.mockResolvedValue(employees);
      scheduleRepo.findByDateRange.mockResolvedValue(schedules);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue(timeEntries);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.month).toBe('2026-04');
      expect(result.employees).toHaveLength(1);
      // 2 schedules * 8h = 16 available, 15 logged, diff = -1 within ±2 tolerance
      expect(result.employees[0].status).toBe('MATCH');
      expect(result.employees[0].availableHours).toBe(16);
      expect(result.employees[0].loggedHours).toBe(15);
    });

    it('should calculate EXCESS status', async () => {
      const employees = [createMockEmployee('emp-1', 'Alice', 'Smith')];
      const schedules = [
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
      ];
      const timeEntries = [
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 12, new Date('2026-04-15')),
      ];

      employeeRepo.findAll.mockResolvedValue(employees);
      scheduleRepo.findByDateRange.mockResolvedValue(schedules);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue(timeEntries);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      // 1 schedule * 8h = 8, logged 12, diff = +4 > 2 = EXCESS
      expect(result.employees[0].status).toBe('EXCESS');
    });

    it('should calculate DEFICIT status', async () => {
      const employees = [createMockEmployee('emp-1', 'Alice', 'Smith')];
      const schedules = [
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
        createMockSchedule('sch-2', 'emp-1', new Date('2026-04-16')),
        createMockSchedule('sch-3', 'emp-1', new Date('2026-04-17')),
      ];
      const timeEntries = [
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 4, new Date('2026-04-15')),
      ];

      employeeRepo.findAll.mockResolvedValue(employees);
      scheduleRepo.findByDateRange.mockResolvedValue(schedules);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue(timeEntries);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      // 3 schedules * 8h = 24, logged 4, diff = -20 < -2 = DEFICIT
      expect(result.employees[0].status).toBe('DEFICIT');
    });

    it('should calculate vacationHours (weekdays only)', async () => {
      const employees = [createMockEmployee('emp-1', 'Alice', 'Smith')];
      const schedules = [
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
      ];
      const vacations = [
        createMockVacation('vac-1', 'emp-1', '2026-04-20', '2026-04-24'), // Mon-Fri = 5 working days
      ];

      employeeRepo.findAll.mockResolvedValue(employees);
      scheduleRepo.findByDateRange.mockResolvedValue(schedules);
      vacationRepo.findApprovedByDateRange.mockResolvedValue(vacations);
      timeEntryRepo.findByDateRange.mockResolvedValue([]);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      // 5 working days * 8h = 40 vacation hours
      expect(result.employees[0].vacationHours).toBe(40);
    });

    it('should exclude employees with 0 available and 0 logged hours', async () => {
      const emp1 = createMockEmployee('emp-1', 'Alice', 'Smith');
      const emp2 = createMockEmployee('emp-2', 'Bob', 'Jones');

      employeeRepo.findAll.mockResolvedValue([emp1, emp2]);
      scheduleRepo.findByDateRange.mockResolvedValue([
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
      ]);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue([]);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      // emp-2 has neither schedules nor entries, so excluded
      expect(result.employees).toHaveLength(1);
      expect(result.employees[0].employeeId).toBe('emp-1');
    });

    it('should sort employees by name', async () => {
      const employees = [
        createMockEmployee('emp-1', 'Charlie', 'Brown'),
        createMockEmployee('emp-2', 'Alice', 'Smith'),
      ];

      employeeRepo.findAll.mockResolvedValue(employees);
      scheduleRepo.findByDateRange.mockResolvedValue([
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
        createMockSchedule('sch-2', 'emp-2', new Date('2026-04-15')),
      ]);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue([]);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.employees[0].employeeName).toBe('Alice Smith');
      expect(result.employees[1].employeeName).toBe('Charlie Brown');
    });

    it('should aggregate totals across all employees', async () => {
      const employees = [
        createMockEmployee('emp-1', 'Alice', 'Smith'),
        createMockEmployee('emp-2', 'Bob', 'Jones'),
      ];

      employeeRepo.findAll.mockResolvedValue(employees);
      scheduleRepo.findByDateRange.mockResolvedValue([
        createMockSchedule('sch-1', 'emp-1', new Date('2026-04-15')),
        createMockSchedule('sch-2', 'emp-2', new Date('2026-04-15')),
      ]);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue([
        createMockTimeEntry('te-1', 'emp-1', 'proj-1', 6, new Date('2026-04-15')),
        createMockTimeEntry('te-2', 'emp-2', 'proj-1', 7, new Date('2026-04-15')),
      ]);

      const result = await useCases.getHoursVarianceReport(
        '2026-04-01',
        '2026-04-30',
      );

      expect(result.totalAvailableHours).toBe(16); // 2 schedules * 8h
      expect(result.totalLoggedHours).toBe(13); // 6 + 7
    });

    it('should format month correctly', async () => {
      employeeRepo.findAll.mockResolvedValue([]);
      scheduleRepo.findByDateRange.mockResolvedValue([]);
      vacationRepo.findApprovedByDateRange.mockResolvedValue([]);
      timeEntryRepo.findByDateRange.mockResolvedValue([]);

      const result = await useCases.getHoursVarianceReport(
        '2026-01-01',
        '2026-01-31',
      );

      expect(result.month).toBe('2026-01');
    });
  });
});

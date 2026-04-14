import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { VacationUseCases } from '../../../../../src/boundedContexts/vacations/application/use-cases/vacation.use-cases';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/vacations/domain/ports/vacation.persistence.port';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import {
  IProjectPersistencePort,
  PROJECT_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/projects/domain/ports/project.persistence.port';
import {
  Vacation,
  VacationStatus,
  VacationType,
  DeletionRequestStatus,
} from '../../../../../src/boundedContexts/vacations/domain/entities/vacation.entity';
import {
  Employee,
  EmployeeRole,
} from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { NotificationUseCases } from '../../../../../src/boundedContexts/notifications/application/use-cases/notification.use-cases';

describe('VacationUseCases - Deletion Workflow', () => {
  let useCases: VacationUseCases;
  let vacationRepo: jest.Mocked<IVacationPersistencePort>;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;

  const createMockEmployee = (
    id: string,
    overrides: Partial<Employee> = {},
  ): Employee => ({
    id,
    firstName: 'John',
    lastName: 'Doe',
    email: `${id}@example.com`,
    password: 'hashed',
    role: EmployeeRole.EMPLOYEE,
    isManager: false,
    managerId: null,
    department: 'Engineering',
    position: 'Developer',
    isActive: true,
    vacationDaysUsed: 5,
    vacationDaysYear: new Date().getFullYear(),
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName(): string {
      return `${this.firstName} ${this.lastName}`;
    },
    ...overrides,
  });

  const createMockVacation = (
    id: string,
    employeeId: string,
    overrides: Partial<Vacation> = {},
  ): Vacation => ({
    id,
    employeeId,
    startDate: new Date('2026-08-01'),
    endDate: new Date('2026-08-15'),
    status: VacationStatus.APPROVED,
    type: VacationType.HOLIDAY,
    approvedById: 'admin-1',
    notes: 'Summer vacation',
    adminNotes: null,
    deletionRequestStatus: DeletionRequestStatus.NONE,
    deletionRequestNotes: null,
    deletionApprovedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getWorkingDays: () => 11,
    ...overrides,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VacationUseCases,
        {
          provide: VACATION_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findPending: jest.fn(),
            findByEmployee: jest.fn(),
            findByDateRange: jest.fn(),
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
            findByManager: jest.fn(),
            findAll: jest.fn(),
            findByEmail: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: PROJECT_PERSISTENCE_PORT,
          useValue: {
            findById: jest.fn(),
            findMemberIds: jest.fn(),
            findProjectIdsByEmployee: jest.fn(),
            setMembers: jest.fn(),
            findAll: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: NotificationUseCases,
          useValue: {
            create: jest.fn().mockResolvedValue({}),
            findByUser: jest.fn(),
            countUnread: jest.fn(),
            markAsRead: jest.fn(),
            markAllAsRead: jest.fn(),
          },
        },
      ],
    }).compile();

    useCases = module.get<VacationUseCases>(VacationUseCases);
    vacationRepo = module.get(VACATION_PERSISTENCE_PORT);
    employeeRepo = module.get(EMPLOYEE_PERSISTENCE_PORT);
  });

  // ─── requestDeletion ────────────────────────────────────────────────

  describe('requestDeletion', () => {
    it('should mark entire vacation for deletion when no deletionDate', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1');
      const updatedVacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
        deletionRequestNotes: 'Need to work',
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(updatedVacation);

      const result = await useCases.requestDeletion('vac-1', 'emp-1', 'Need to work');

      expect(vacationRepo.update).toHaveBeenCalledWith('vac-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
        deletionRequestNotes: 'Need to work',
      });
      expect(result.deletionRequestStatus).toBe(DeletionRequestStatus.PENDING);
    });

    it('should mark for deletion with null notes when none provided', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1');
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(vacation);

      await useCases.requestDeletion('vac-1', 'emp-1');

      expect(vacationRepo.update).toHaveBeenCalledWith('vac-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
        deletionRequestNotes: null,
      });
    });

    it('should throw NotFoundException when vacation does not exist', async () => {
      vacationRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.requestDeletion('nonexistent', 'emp-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when requester is not owner', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1');
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.requestDeletion('vac-1', 'other-emp'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when vacation is not approved', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.PENDING,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.requestDeletion('vac-1', 'emp-1'),
      ).rejects.toThrow(BadRequestException);
    });

    // ── Partial deletion (split) ──

    it('should split vacation when deleting a day in the middle', async () => {
      // Vacation: Aug 4 (Mon) - Aug 8 (Fri), delete Aug 6 (Wed)
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-08-04'),
        endDate: new Date('2026-08-08'),
        notes: 'Week off',
      });
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.save.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(createMockVacation('vac-1', 'emp-1', {
        ...vacation,
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      }));

      await useCases.requestDeletion('vac-1', 'emp-1', 'Doctor appointment', '2026-08-06');

      // Should create "before" vacation (Aug 4-5)
      expect(vacationRepo.save).toHaveBeenCalledTimes(2);
      const beforeCall = vacationRepo.save.mock.calls[0][0];
      expect(beforeCall.startDate).toEqual(vacation.startDate);
      expect(beforeCall.endDate.getDate()).toBe(5);
      expect(beforeCall.status).toBe(VacationStatus.APPROVED);

      // Should create "after" vacation (Aug 7-8)
      const afterCall = vacationRepo.save.mock.calls[1][0];
      expect(afterCall.startDate.getDate()).toBe(7);
      expect(afterCall.endDate).toEqual(vacation.endDate);

      // Should mark original for deletion
      expect(vacationRepo.update).toHaveBeenCalledWith('vac-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
        deletionRequestNotes: expect.stringContaining('2026-08-06'),
      });
    });

    it('should create only "after" segment when deleting first day', async () => {
      // Vacation: Aug 4-8, delete Aug 4
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-08-04'),
        endDate: new Date('2026-08-08'),
      });
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.save.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(vacation);

      await useCases.requestDeletion('vac-1', 'emp-1', undefined, '2026-08-04');

      // Only "after" vacation (Aug 5-8) should be created
      expect(vacationRepo.save).toHaveBeenCalledTimes(1);
      const afterCall = vacationRepo.save.mock.calls[0][0];
      expect(afterCall.startDate.getDate()).toBe(5);
    });

    it('should create only "before" segment when deleting last day', async () => {
      // Vacation: Aug 4-8, delete Aug 8
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-08-04'),
        endDate: new Date('2026-08-08'),
      });
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.save.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(vacation);

      await useCases.requestDeletion('vac-1', 'emp-1', undefined, '2026-08-08');

      // Only "before" vacation (Aug 4-7) should be created
      expect(vacationRepo.save).toHaveBeenCalledTimes(1);
      const beforeCall = vacationRepo.save.mock.calls[0][0];
      expect(beforeCall.endDate.getDate()).toBe(7);
    });

    it('should handle single-day vacation deletion (no segments)', async () => {
      // Vacation: single day Aug 6
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-08-06'),
        endDate: new Date('2026-08-06'),
      });
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(vacation);

      await useCases.requestDeletion('vac-1', 'emp-1', undefined, '2026-08-06');

      // No segments should be created since it's a single day
      expect(vacationRepo.save).not.toHaveBeenCalled();
      // Original marked for deletion
      expect(vacationRepo.update).toHaveBeenCalled();
    });

    it('should fall back to full deletion when deletionDate is outside range', async () => {
      // Vacation: Aug 4-8, delete Aug 20 (outside)
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-08-04'),
        endDate: new Date('2026-08-08'),
      });
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(vacation);

      await useCases.requestDeletion('vac-1', 'emp-1', undefined, '2026-08-20');

      // Full deletion (no split)
      expect(vacationRepo.save).not.toHaveBeenCalled();
      expect(vacationRepo.update).toHaveBeenCalledWith('vac-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
        deletionRequestNotes: null,
      });
    });
  });

  // ─── approveDeletion ────────────────────────────────────────────────

  describe('approveDeletion', () => {
    it('should decrement vacationDaysUsed and delete vacation (admin)', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-05-04'), // Mon
        endDate: new Date('2026-05-08'), // Fri = 5 working days
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const employee = createMockEmployee('emp-1', { vacationDaysUsed: 10 });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockResolvedValue(employee);
      employeeRepo.update.mockResolvedValue(employee);
      vacationRepo.delete.mockResolvedValue(undefined);

      await useCases.approveDeletion('vac-1', 'admin-1', EmployeeRole.ADMIN);

      // Should decrement vacation days (10 - 5 = 5)
      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: 5,
      }));
      expect(vacationRepo.delete).toHaveBeenCalledWith('vac-1');
    });

    it('should not set vacationDaysUsed below zero', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        startDate: new Date('2026-05-04'),
        endDate: new Date('2026-05-08'), // 5 working days
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const employee = createMockEmployee('emp-1', { vacationDaysUsed: 2 });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockResolvedValue(employee);
      employeeRepo.update.mockResolvedValue(employee);
      vacationRepo.delete.mockResolvedValue(undefined);

      await useCases.approveDeletion('vac-1', 'admin-1', EmployeeRole.ADMIN);

      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: 0, // Math.max(0, 2-5) = 0
      }));
    });

    it('should throw NotFoundException when vacation not found', async () => {
      vacationRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.approveDeletion('nonexistent', 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when no pending deletion request', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.NONE,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.approveDeletion('vac-1', 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow manager to approve deletion for direct report', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
        startDate: new Date('2026-05-04'),
        endDate: new Date('2026-05-04'), // 1 working day
      });
      const manager = createMockEmployee('manager-1', { isManager: true });
      const employee = createMockEmployee('emp-1', {
        managerId: 'manager-1',
        vacationDaysUsed: 3,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockImplementation(async (id: string) => {
        if (id === 'manager-1') return manager;
        if (id === 'emp-1') return employee;
        return null;
      });
      employeeRepo.update.mockResolvedValue(employee);
      vacationRepo.delete.mockResolvedValue(undefined);

      await useCases.approveDeletion('vac-1', 'manager-1', EmployeeRole.EMPLOYEE);

      expect(vacationRepo.delete).toHaveBeenCalledWith('vac-1');
    });

    it('should throw ForbiddenException when non-manager tries to approve', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const regularEmp = createMockEmployee('emp-2', { isManager: false });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockResolvedValue(regularEmp);

      await expect(
        useCases.approveDeletion('vac-1', 'emp-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when manager is not the direct manager', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const otherManager = createMockEmployee('manager-2', { isManager: true });
      const employee = createMockEmployee('emp-1', { managerId: 'manager-1' });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockImplementation(async (id: string) => {
        if (id === 'manager-2') return otherManager;
        if (id === 'emp-1') return employee;
        return null;
      });

      await expect(
        useCases.approveDeletion('vac-1', 'manager-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── rejectDeletion ─────────────────────────────────────────────────

  describe('rejectDeletion', () => {
    it('should set deletionRequestStatus to REJECTED (admin)', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const rejectedVacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.REJECTED,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(rejectedVacation);

      const result = await useCases.rejectDeletion('vac-1', 'admin-1', EmployeeRole.ADMIN);

      expect(vacationRepo.update).toHaveBeenCalledWith('vac-1', {
        deletionRequestStatus: DeletionRequestStatus.REJECTED,
      });
      expect(result.deletionRequestStatus).toBe(DeletionRequestStatus.REJECTED);
    });

    it('should throw NotFoundException when vacation not found', async () => {
      vacationRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.rejectDeletion('nonexistent', 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when no pending deletion', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.NONE,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.rejectDeletion('vac-1', 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException when non-manager rejects', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const regularEmp = createMockEmployee('emp-2', { isManager: false });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockResolvedValue(regularEmp);

      await expect(
        useCases.rejectDeletion('vac-1', 'emp-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when manager is not direct manager', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const otherManager = createMockEmployee('manager-2', { isManager: true });
      const employee = createMockEmployee('emp-1', { managerId: 'manager-1' });

      vacationRepo.findById.mockResolvedValue(vacation);
      employeeRepo.findById.mockImplementation(async (id: string) => {
        if (id === 'manager-2') return otherManager;
        if (id === 'emp-1') return employee;
        return null;
      });

      await expect(
        useCases.rejectDeletion('vac-1', 'manager-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── cancelRequest ──────────────────────────────────────────────────

  describe('cancelRequest', () => {
    it('should delete a PENDING vacation request', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.PENDING,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.delete.mockResolvedValue(undefined);

      await useCases.cancelRequest('vac-1', 'emp-1');

      expect(vacationRepo.delete).toHaveBeenCalledWith('vac-1');
      expect(vacationRepo.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when vacation not found', async () => {
      vacationRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.cancelRequest('nonexistent', 'emp-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.PENDING,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.cancelRequest('vac-1', 'other-emp'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when vacation is not PENDING', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.APPROVED,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.cancelRequest('vac-1', 'emp-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── cancelDeletionRequest ──────────────────────────────────────────

  describe('cancelDeletionRequest', () => {
    it('should reset deletionRequestStatus to NONE', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      const resetVacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.NONE,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(resetVacation);

      const result = await useCases.cancelDeletionRequest('vac-1', 'emp-1');

      expect(vacationRepo.update).toHaveBeenCalledWith('vac-1', {
        deletionRequestStatus: DeletionRequestStatus.NONE,
      });
      expect(result.deletionRequestStatus).toBe(DeletionRequestStatus.NONE);
    });

    it('should throw NotFoundException when vacation not found', async () => {
      vacationRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.cancelDeletionRequest('nonexistent', 'emp-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.PENDING,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.cancelDeletionRequest('vac-1', 'other-emp'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when deletion is not PENDING', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        deletionRequestStatus: DeletionRequestStatus.REJECTED,
      });
      vacationRepo.findById.mockResolvedValue(vacation);

      await expect(
        useCases.cancelDeletionRequest('vac-1', 'emp-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── getQuotaInfo ───────────────────────────────────────────────────

  describe('getQuotaInfo', () => {
    it('should return quota with correct remaining calculation', async () => {
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 10,
        vacationDaysYear: new Date().getFullYear(),
      });

      employeeRepo.findById.mockResolvedValue(employee);

      const result = await useCases.getQuotaInfo('emp-1');

      expect(result).toEqual({
        used: 10,
        remaining: 15, // 25 - 10
        max: 25,
      });
    });

    it('should reset quota when year has changed', async () => {
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 10,
        vacationDaysYear: 2020, // old year
      });

      employeeRepo.findById.mockResolvedValue(employee);
      employeeRepo.update.mockResolvedValue(employee);

      const result = await useCases.getQuotaInfo('emp-1');

      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: 0,
        vacationDaysYear: new Date().getFullYear(),
      }));
      expect(result).toEqual({
        used: 0,
        remaining: 25, // 25 - 0
        max: 25,
      });
    });

    it('should throw NotFoundException when employee not found', async () => {
      employeeRepo.findById.mockResolvedValue(null);

      await expect(useCases.getQuotaInfo('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should not return negative remaining', async () => {
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 30, // exceeds max
        vacationDaysYear: new Date().getFullYear(),
      });

      employeeRepo.findById.mockResolvedValue(employee);

      const result = await useCases.getQuotaInfo('emp-1');

      expect(result.remaining).toBe(0); // Math.max(0, 25-30)
    });
  });

  // ─── syncAllEmployeeQuotas ──────────────────────────────────────────

  describe('syncAllEmployeeQuotas', () => {
    it('should recalculate vacation days for all employees', async () => {
      const currentYear = new Date().getFullYear();
      const startDate = new Date(`${currentYear}-06-01`);
      const endDate = new Date(`${currentYear}-06-30`);
      // Calculate expected working days dynamically
      let expectedDays = 0;
      const d = new Date(startDate);
      while (d <= endDate) {
        if (d.getDay() !== 0 && d.getDay() !== 6) expectedDays++;
        d.setDate(d.getDate() + 1);
      }
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 0,
        vacationDaysYear: currentYear,
      });
      const vacations = [
        createMockVacation('vac-1', 'emp-1', {
          status: VacationStatus.APPROVED,
          startDate,
          endDate,
          deletionRequestStatus: DeletionRequestStatus.NONE,
        }),
      ];

      employeeRepo.findAll.mockResolvedValue([employee]);
      vacationRepo.findByEmployee.mockResolvedValue(vacations);
      employeeRepo.update.mockResolvedValue(employee);

      const result = await useCases.syncAllEmployeeQuotas();

      expect(result.synced).toBe(1);
      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: expectedDays,
        vacationDaysYear: currentYear,
      }));
    });

    it('should skip non-approved vacations', async () => {
      const currentYear = new Date().getFullYear();
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 0,
        vacationDaysYear: currentYear,
      });
      const vacations = [
        createMockVacation('vac-1', 'emp-1', {
          status: VacationStatus.PENDING, // not approved
          startDate: new Date(`${currentYear}-05-05`),
          endDate: new Date(`${currentYear}-05-09`),
        }),
        createMockVacation('vac-2', 'emp-1', {
          status: VacationStatus.REJECTED, // not approved
          startDate: new Date(`${currentYear}-06-02`),
          endDate: new Date(`${currentYear}-06-06`),
        }),
      ];

      employeeRepo.findAll.mockResolvedValue([employee]);
      vacationRepo.findByEmployee.mockResolvedValue(vacations);

      const result = await useCases.syncAllEmployeeQuotas();

      // No update needed since employee already has 0 days and year is correct
      expect(result.synced).toBe(0);
    });

    it('should skip vacations with approved deletion', async () => {
      const currentYear = new Date().getFullYear();
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 5,
        vacationDaysYear: currentYear,
      });
      const vacations = [
        createMockVacation('vac-1', 'emp-1', {
          status: VacationStatus.APPROVED,
          deletionRequestStatus: DeletionRequestStatus.APPROVED, // deleted
          startDate: new Date(`${currentYear}-05-05`),
          endDate: new Date(`${currentYear}-05-09`),
        }),
      ];

      employeeRepo.findAll.mockResolvedValue([employee]);
      vacationRepo.findByEmployee.mockResolvedValue(vacations);
      employeeRepo.update.mockResolvedValue(employee);

      const result = await useCases.syncAllEmployeeQuotas();

      // Should sync because employee has 5 days used but should now be 0
      expect(result.synced).toBe(1);
      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: 0,
      }));
    });

    it('should skip vacations from other years', async () => {
      const currentYear = new Date().getFullYear();
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 0,
        vacationDaysYear: currentYear,
      });
      const vacations = [
        createMockVacation('vac-1', 'emp-1', {
          status: VacationStatus.APPROVED,
          startDate: new Date('2020-05-05'),
          endDate: new Date('2020-05-09'),
        }),
      ];

      employeeRepo.findAll.mockResolvedValue([employee]);
      vacationRepo.findByEmployee.mockResolvedValue(vacations);

      const result = await useCases.syncAllEmployeeQuotas();

      // No change needed
      expect(result.synced).toBe(0);
    });

    it('should return synced count of 0 when no employees', async () => {
      employeeRepo.findAll.mockResolvedValue([]);

      const result = await useCases.syncAllEmployeeQuotas();

      expect(result.synced).toBe(0);
    });
  });

  // ─── review (approval day-counting edge cases) ─────────────────────

  describe('review - vacation days counting', () => {
    it('should increment vacationDaysUsed when approving', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.PENDING,
        startDate: new Date('2026-05-04'), // Mon
        endDate: new Date('2026-05-08'), // Fri = 5 working days
      });
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 3,
        vacationDaysYear: 2026,
      });
      const approved = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.APPROVED,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(approved);
      employeeRepo.findById.mockResolvedValue(employee);
      employeeRepo.update.mockResolvedValue(employee);

      await useCases.review('vac-1', 'admin-1', EmployeeRole.ADMIN, {
        status: VacationStatus.APPROVED,
      });

      // 3 existing + 5 new = 8
      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: 8,
      }));
    });

    it('should reset year and set days when vacation year differs', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.PENDING,
        startDate: new Date('2027-01-04'), // Mon
        endDate: new Date('2027-01-08'), // Fri = 5 working days
      });
      const employee = createMockEmployee('emp-1', {
        vacationDaysUsed: 10, // from previous year
        vacationDaysYear: 2026,
      });
      const approved = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.APPROVED,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(approved);
      employeeRepo.findById.mockResolvedValue(employee);
      employeeRepo.update.mockResolvedValue(employee);

      await useCases.review('vac-1', 'admin-1', EmployeeRole.ADMIN, {
        status: VacationStatus.APPROVED,
      });

      // Reset to new year, set to 5
      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', expect.objectContaining({
        vacationDaysUsed: 5,
        vacationDaysYear: 2027,
      }));
    });

    it('should not update vacationDaysUsed when rejecting', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.PENDING,
      });
      const rejected = createMockVacation('vac-1', 'emp-1', {
        status: VacationStatus.REJECTED,
      });

      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.update.mockResolvedValue(rejected);

      await useCases.review('vac-1', 'admin-1', EmployeeRole.ADMIN, {
        status: VacationStatus.REJECTED,
      });

      expect(employeeRepo.update).not.toHaveBeenCalled();
    });
  });

  // ─── create validation edge cases ──────────────────────────────────

  describe('create - validation', () => {
    it('should throw NotFoundException when employee not found', async () => {
      employeeRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.create('nonexistent', {
          startDate: '2026-05-01',
          endDate: '2026-05-05',
          type: VacationType.HOLIDAY,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when employee has no manager', async () => {
      const employee = createMockEmployee('emp-1', { managerId: null });
      employeeRepo.findById.mockResolvedValue(employee);

      await expect(
        useCases.create('emp-1', {
          startDate: '2026-05-01',
          endDate: '2026-05-05',
          type: VacationType.HOLIDAY,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should set type to provided value', async () => {
      const employee = createMockEmployee('emp-1', { managerId: 'manager-1' });
      employeeRepo.findById.mockResolvedValue(employee);
      vacationRepo.save.mockImplementation(async (v) => v);

      await useCases.create('emp-1', {
        startDate: '2026-05-01',
        endDate: '2026-05-05',
        type: VacationType.LEAVE,
      });

      const saved = vacationRepo.save.mock.calls[0][0];
      expect(saved.type).toBe(VacationType.LEAVE);
      expect(saved.status).toBe(VacationStatus.PENDING);
    });
  });

  // ─── delete ─────────────────────────────────────────────────────────

  describe('delete', () => {
    it('should delete vacation by id', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1');
      vacationRepo.findById.mockResolvedValue(vacation);
      vacationRepo.delete.mockResolvedValue(undefined);

      await useCases.delete('vac-1');

      expect(vacationRepo.delete).toHaveBeenCalledWith('vac-1');
    });

    it('should throw NotFoundException when not found', async () => {
      vacationRepo.findById.mockResolvedValue(null);

      await expect(useCases.delete('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── findByEmployeeWithPermission edge cases ───────────────────────

  describe('findByEmployeeWithPermission - edge cases', () => {
    it('should allow employee to see their manager vacations', async () => {
      const requester = createMockEmployee('emp-1', { managerId: 'manager-1' });
      const vacations = [createMockVacation('vac-1', 'manager-1')];

      employeeRepo.findById.mockResolvedValue(requester);
      vacationRepo.findByEmployee.mockResolvedValue(vacations);

      const result = await useCases.findByEmployeeWithPermission(
        'manager-1',
        'emp-1',
        EmployeeRole.EMPLOYEE,
      );

      expect(result).toEqual(vacations);
    });

    it('should throw ForbiddenException when no permission', async () => {
      const requester = createMockEmployee('emp-1', { managerId: null, isManager: false });

      employeeRepo.findById.mockResolvedValue(requester);
      (employeeRepo.findById as jest.Mock).mockResolvedValue(requester);

      // Mock project sharing - no shared projects
      const projectRepo = (useCases as any).projectRepo;
      projectRepo.findProjectIdsByEmployee.mockResolvedValue([]);

      await expect(
        useCases.findByEmployeeWithPermission('emp-2', 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow when employees share a project', async () => {
      const requester = createMockEmployee('emp-1', { managerId: null, isManager: false });
      const vacations = [createMockVacation('vac-1', 'emp-2')];

      employeeRepo.findById.mockResolvedValue(requester);
      vacationRepo.findByEmployee.mockResolvedValue(vacations);

      const projectRepo = (useCases as any).projectRepo;
      projectRepo.findProjectIdsByEmployee.mockImplementation(async (id: string) => {
        return ['proj-1']; // both share proj-1
      });

      const result = await useCases.findByEmployeeWithPermission(
        'emp-2',
        'emp-1',
        EmployeeRole.EMPLOYEE,
      );

      expect(result).toEqual(vacations);
    });

    it('should throw ForbiddenException when requester not found', async () => {
      employeeRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.findByEmployeeWithPermission('emp-2', 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});

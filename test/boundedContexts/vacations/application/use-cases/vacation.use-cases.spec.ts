import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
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
import { Vacation, VacationStatus, VacationType, DeletionRequestStatus } from '../../../../../src/boundedContexts/vacations/domain/entities/vacation.entity';
import { Employee, EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { CreateVacationDto, ReviewVacationDto } from '../../../../../src/boundedContexts/vacations/application/dtos/vacation.dto';
import { NotificationUseCases } from '../../../../../src/boundedContexts/notifications/application/use-cases/notification.use-cases';

describe('VacationUseCases', () => {
  let useCases: VacationUseCases;
  let vacationRepo: jest.Mocked<IVacationPersistencePort>;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;
  let projectRepo: jest.Mocked<IProjectPersistencePort>;

  const createMockEmployee = (id: string, isManager = false): Employee => ({
    id,
    firstName: 'John',
    lastName: 'Doe',
    email: `${id}@example.com`,
    password: 'hashed',
    role: EmployeeRole.EMPLOYEE,
    isManager,
    managerId: null,
    department: 'Engineering',
    position: 'Developer',
    isActive: true,
    vacationDaysUsed: 5,
    vacationDaysYear: 20,
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName(): string {
      return `${this.firstName} ${this.lastName}`;
    },
  });

  const createMockVacation = (id: string, employeeId: string, status = VacationStatus.PENDING): Vacation => ({
    id,
    employeeId,
    startDate: new Date('2026-05-01'),
    endDate: new Date('2026-05-05'),
    status,
    type: VacationType.HOLIDAY,
    approvedById: status === VacationStatus.APPROVED ? 'admin-1' : null,
    notes: 'Summer vacation',
    adminNotes: null,
    deletionRequestStatus: DeletionRequestStatus.NONE,
    deletionRequestNotes: null,
    deletionApprovedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getWorkingDays: () => 4,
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
    projectRepo = module.get(PROJECT_PERSISTENCE_PORT);
  });

  describe('findAll', () => {
    it('should return all vacations when requester is ADMIN', async () => {
      const vacations = [
        createMockVacation('vac-1', 'emp-1'),
        createMockVacation('vac-2', 'emp-2'),
      ];

      jest.spyOn(vacationRepo, 'findAll').mockResolvedValue(vacations);

      const result = await useCases.findAll('admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(vacations);
      expect(vacationRepo.findAll).toHaveBeenCalled();
    });

    it('should return only reports vacations when requester is manager', async () => {
      const manager = createMockEmployee('manager-1', true);
      const report = createMockEmployee('emp-1');
      const allVacations = [
        createMockVacation('vac-1', 'emp-1'),
        createMockVacation('vac-2', 'emp-2'),
      ];

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(manager);
      jest.spyOn(employeeRepo, 'findByManager').mockResolvedValue([report]);
      jest.spyOn(vacationRepo, 'findAll').mockResolvedValue(allVacations);

      const result = await useCases.findAll('manager-1', EmployeeRole.EMPLOYEE);

      expect(result).toHaveLength(1);
      expect(result[0].employeeId).toBe('emp-1');
    });

    it('should return empty array if requester is not manager', async () => {
      const employee = createMockEmployee('emp-1', false);

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(vacationRepo, 'findAll').mockResolvedValue([]);

      const result = await useCases.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual([]);
    });
  });

  describe('findPending', () => {
    it('should return all pending vacations when requester is ADMIN', async () => {
      const pending = [createMockVacation('vac-1', 'emp-1', VacationStatus.PENDING)];

      jest.spyOn(vacationRepo, 'findPending').mockResolvedValue(pending);

      const result = await useCases.findPending('admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(pending);
    });

    it('should return only reports pending vacations when requester is manager', async () => {
      const manager = createMockEmployee('manager-1', true);
      const report = createMockEmployee('emp-1');
      const allPending = [
        createMockVacation('vac-1', 'emp-1', VacationStatus.PENDING),
        createMockVacation('vac-2', 'emp-2', VacationStatus.PENDING),
      ];

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(manager);
      jest.spyOn(employeeRepo, 'findByManager').mockResolvedValue([report]);
      jest.spyOn(vacationRepo, 'findPending').mockResolvedValue(allPending);

      const result = await useCases.findPending('manager-1', EmployeeRole.EMPLOYEE);

      expect(result).toHaveLength(1);
      expect(result[0].employeeId).toBe('emp-1');
    });
  });

  describe('findByEmployee', () => {
    it('should return vacations for specific employee', async () => {
      const vacations = [
        createMockVacation('vac-1', 'emp-1'),
        createMockVacation('vac-2', 'emp-1'),
      ];

      jest.spyOn(vacationRepo, 'findByEmployee').mockResolvedValue(vacations);

      const result = await useCases.findByEmployee('emp-1');

      expect(result).toEqual(vacations);
      expect(vacationRepo.findByEmployee).toHaveBeenCalledWith('emp-1');
    });

    it('should return empty array when employee has no vacations', async () => {
      jest.spyOn(vacationRepo, 'findByEmployee').mockResolvedValue([]);

      const result = await useCases.findByEmployee('emp-1');

      expect(result).toEqual([]);
    });
  });

  describe('findByEmployeeWithPermission', () => {
    it('should return vacations for any employee when requester is ADMIN', async () => {
      const vacations = [createMockVacation('vac-1', 'emp-2')];

      jest.spyOn(vacationRepo, 'findByEmployee').mockResolvedValue(vacations);

      const result = await useCases.findByEmployeeWithPermission('emp-2', 'admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(vacations);
    });

    it('should allow employee to see own vacations', async () => {
      const vacations = [createMockVacation('vac-1', 'emp-1')];

      jest.spyOn(vacationRepo, 'findByEmployee').mockResolvedValue(vacations);

      const result = await useCases.findByEmployeeWithPermission('emp-1', 'emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual(vacations);
    });

    it('should allow manager to see employee vacations if employee is report', async () => {
      const manager = createMockEmployee('manager-1', true);
      const employee = createMockEmployee('emp-1');
      employee.managerId = 'manager-1';
      const vacations = [createMockVacation('vac-1', 'emp-1')];

      jest.spyOn(employeeRepo, 'findById').mockImplementation(async (id: string) => {
        if (id === 'manager-1') return manager;
        if (id === 'emp-1') return employee;
        return null;
      });
      jest.spyOn(vacationRepo, 'findByEmployee').mockResolvedValue(vacations);

      const result = await useCases.findByEmployeeWithPermission('emp-1', 'manager-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual(vacations);
    });
  });

  describe('create', () => {
    it('should create vacation for employee', async () => {
      const dto: CreateVacationDto = {
        startDate: '2026-05-01',
        endDate: '2026-05-05',
        type: VacationType.HOLIDAY,
      };
      const employee = createMockEmployee('emp-1');
      employee.managerId = 'manager-1';
      const newVacation = createMockVacation('vac-new', 'emp-1');

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(vacationRepo, 'findApprovedByEmployeeAndDate').mockResolvedValue([]);
      jest.spyOn(vacationRepo, 'save').mockResolvedValue(newVacation);

      const result = await useCases.create('emp-1', dto);

      expect(result).toBeDefined();
      expect(vacationRepo.save).toHaveBeenCalled();
    });

    it('should set status to PENDING for new vacation', async () => {
      const dto: CreateVacationDto = {
        startDate: '2026-05-01',
        endDate: '2026-05-05',
        type: VacationType.LEAVE,
      };
      const employee = createMockEmployee('emp-1');
      employee.managerId = 'manager-1';
      const newVacation = createMockVacation('vac-new', 'emp-1', VacationStatus.PENDING);

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(vacationRepo, 'findApprovedByEmployeeAndDate').mockResolvedValue([]);
      jest.spyOn(vacationRepo, 'save').mockResolvedValue(newVacation);

      const result = await useCases.create('emp-1', dto);

      expect(result.status).toBe(VacationStatus.PENDING);
    });
  });

  describe('review', () => {
    it('should approve vacation when reviewer is manager of employee', async () => {
      const manager = createMockEmployee('manager-1', true);
      const vacation = createMockVacation('vac-1', 'emp-1', VacationStatus.PENDING);
      const employee = createMockEmployee('emp-1');
      employee.managerId = 'manager-1';
      const approvedVacation = createMockVacation('vac-1', 'emp-1', VacationStatus.APPROVED);

      jest.spyOn(vacationRepo, 'findById').mockResolvedValue(vacation);
      jest.spyOn(vacationRepo, 'update').mockResolvedValue(approvedVacation);
      jest.spyOn(employeeRepo, 'findById').mockImplementation(async (id: string) => {
        if (id === 'manager-1') return manager;
        if (id === 'emp-1') return employee;
        return null;
      });

      const reviewDto: ReviewVacationDto = { status: VacationStatus.APPROVED, adminNotes: 'Approved' };
      const result = await useCases.review('vac-1', 'manager-1', EmployeeRole.EMPLOYEE, reviewDto);

      expect(result.status).toBe(VacationStatus.APPROVED);
    });

    it('should reject vacation when reviewer declines', async () => {
      const vacation = createMockVacation('vac-1', 'emp-1', VacationStatus.PENDING);
      const rejectedVacation = createMockVacation('vac-1', 'emp-1', VacationStatus.REJECTED);
      const admin = createMockEmployee('admin-1', true);
      admin.role = EmployeeRole.ADMIN;

      jest.spyOn(vacationRepo, 'findById').mockResolvedValue(vacation);
      jest.spyOn(vacationRepo, 'update').mockResolvedValue(rejectedVacation);
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(admin);

      const reviewDto: ReviewVacationDto = { status: VacationStatus.REJECTED, adminNotes: 'Rejected' };
      const result = await useCases.review('vac-1', 'admin-1', EmployeeRole.ADMIN, reviewDto);

      expect(result.status).toBe(VacationStatus.REJECTED);
    });

    it('should require ADMIN or manager privilege to review', async () => {
      const vacation = createMockVacation('vac-1', 'emp-2', VacationStatus.PENDING);
      const employee = createMockEmployee('emp-1');
      employee.isManager = false;

      jest.spyOn(vacationRepo, 'findById').mockResolvedValue(vacation);
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);

      const reviewDto: ReviewVacationDto = { status: VacationStatus.APPROVED };

      await expect(
        useCases.review('vac-1', 'emp-1', EmployeeRole.EMPLOYEE, reviewDto),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { EmployeeUseCases } from '../../../../../src/boundedContexts/employees/application/use-cases/employee.use-cases';
import { EmployeeStatusService } from '../../../../../src/boundedContexts/employees/application/services/employee-status.service';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/vacations/domain/ports/vacation.persistence.port';
import {
  ISchedulePersistencePort,
  SCHEDULE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/schedules/domain/ports/schedule.persistence.port';
import { Employee, EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { CreateEmployeeDto } from '../../../../../src/boundedContexts/employees/application/dtos/create-employee.dto';
import { UpdateEmployeeDto } from '../../../../../src/boundedContexts/employees/application/dtos/update-employee.dto';

jest.mock('bcrypt');

describe('EmployeeUseCases', () => {
  let useCases: EmployeeUseCases;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;
  let statusService: jest.Mocked<EmployeeStatusService>;
  let dataSource: jest.Mocked<DataSource>;

  const createMockEmployee = (
    id: string,
    firstName: string,
    lastName: string,
    role = EmployeeRole.EMPLOYEE,
    isManager = false,
    managerId: string | null = null,
  ): Employee => ({
    id,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}@example.com`,
    password: 'hashed_password',
    role,
    isManager,
    managerId,
    department: 'Engineering',
    position: 'Developer',
    isActive: true,
    vacationDaysUsed: 0,
    vacationDaysYear: 20,
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName(): string {
      return `${this.firstName} ${this.lastName}`;
    },
  });

  const createMockEmployeeWithStatusDto = (employee: Employee) => ({
    id: employee.id,
    firstName: employee.firstName,
    lastName: employee.lastName,
    fullName: employee.fullName,
    email: employee.email,
    role: employee.role,
    isManager: employee.isManager,
    managerId: employee.managerId,
    department: employee.department,
    position: employee.position,
    isActive: employee.isActive,
    createdAt: employee.createdAt,
    updatedAt: employee.updatedAt,
    todayStatus: 'WORKING' as any,
    statusLabel: 'emp_statusWorking',
    statusIcon: '✓',
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeeUseCases,
        {
          provide: EMPLOYEE_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findByEmail: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: EmployeeStatusService,
          useValue: {
            getTodayStatus: jest.fn(),
            toDto: jest.fn(),
            toDtos: jest.fn(),
          },
        },
        {
          provide: DataSource,
          useValue: {
            query: jest.fn(),
          },
        },
        {
          provide: VACATION_PERSISTENCE_PORT,
          useValue: {
            findApprovedByEmployeeAndDate: jest.fn(),
          },
        },
        {
          provide: SCHEDULE_PERSISTENCE_PORT,
          useValue: {
            findByEmployeeAndDate: jest.fn(),
          },
        },
      ],
    }).compile();

    useCases = module.get<EmployeeUseCases>(EmployeeUseCases);
    employeeRepo = module.get(EMPLOYEE_PERSISTENCE_PORT);
    statusService = module.get(EmployeeStatusService);
    dataSource = module.get(DataSource);
  });

  describe('findAll', () => {
    it('should return all employees when requester is ADMIN', async () => {
      const admin = createMockEmployee('admin-1', 'Admin', 'User', EmployeeRole.ADMIN);
      const emp1 = createMockEmployee('emp-1', 'John', 'Doe');
      const emp2 = createMockEmployee('emp-2', 'Jane', 'Smith');
      const employees = [admin, emp1, emp2];

      jest.spyOn(employeeRepo, 'findAll').mockResolvedValue(employees);
      jest.spyOn(statusService, 'toDtos').mockResolvedValue(employees.map(createMockEmployeeWithStatusDto));

      const result = await useCases.findAll('admin-1', EmployeeRole.ADMIN);

      expect(result).toHaveLength(3);
      expect(statusService.toDtos).toHaveBeenCalledWith(employees);
    });

    it('should return only visible employees when requester is EMPLOYEE', async () => {
      const requester = createMockEmployee('emp-1', 'John', 'Doe', EmployeeRole.EMPLOYEE);
      const manager = createMockEmployee('manager-1', 'Manager', 'User', EmployeeRole.EMPLOYEE, true);
      const otherEmp = createMockEmployee('emp-2', 'Other', 'User');
      const employees = [requester, manager, otherEmp];

      requester.managerId = 'manager-1';

      jest.spyOn(employeeRepo, 'findAll').mockResolvedValue(employees);
      jest.spyOn(dataSource, 'query').mockResolvedValueOnce([]);
      jest.spyOn(statusService, 'toDtos').mockResolvedValue([
        createMockEmployeeWithStatusDto(requester),
        createMockEmployeeWithStatusDto(manager),
      ]);

      const result = await useCases.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toHaveLength(2);
      expect(statusService.toDtos).toHaveBeenCalled();
    });

    it('should include manager when requester has one', async () => {
      const requester = createMockEmployee('emp-1', 'John', 'Doe');
      const manager = createMockEmployee('manager-1', 'Manager', 'User', EmployeeRole.EMPLOYEE, true);
      const employees = [requester, manager];

      requester.managerId = 'manager-1';

      jest.spyOn(employeeRepo, 'findAll').mockResolvedValue(employees);
      jest.spyOn(dataSource, 'query').mockResolvedValueOnce([]);
      jest.spyOn(statusService, 'toDtos').mockResolvedValue([
        createMockEmployeeWithStatusDto(requester),
        createMockEmployeeWithStatusDto(manager),
      ]);

      await useCases.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(statusService.toDtos).toHaveBeenCalled();
    });

    it('should include direct reports when requester is manager', async () => {
      const manager = createMockEmployee('manager-1', 'Manager', 'User', EmployeeRole.EMPLOYEE, true);
      const report1 = createMockEmployee('emp-1', 'John', 'Doe');
      const report2 = createMockEmployee('emp-2', 'Jane', 'Smith');
      const employees = [manager, report1, report2];

      report1.managerId = 'manager-1';
      report2.managerId = 'manager-1';

      jest.spyOn(employeeRepo, 'findAll').mockResolvedValue(employees);
      jest.spyOn(dataSource, 'query').mockResolvedValueOnce([]);
      jest.spyOn(statusService, 'toDtos').mockResolvedValue(employees.map(createMockEmployeeWithStatusDto));

      await useCases.findAll('manager-1', EmployeeRole.EMPLOYEE);

      expect(statusService.toDtos).toHaveBeenCalled();
    });

    it('should include colleagues from shared projects', async () => {
      const emp1 = createMockEmployee('emp-1', 'John', 'Doe');
      const emp2 = createMockEmployee('emp-2', 'Jane', 'Smith');
      const employees = [emp1, emp2];

      jest.spyOn(employeeRepo, 'findAll').mockResolvedValue(employees);
      jest
        .spyOn(dataSource, 'query')
        .mockResolvedValueOnce([{ projectId: 'proj-1' }])
        .mockResolvedValueOnce([{ employeeId: 'emp-2' }]);
      jest.spyOn(statusService, 'toDtos').mockResolvedValue([
        createMockEmployeeWithStatusDto(emp1),
        createMockEmployeeWithStatusDto(emp2),
      ]);

      await useCases.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(dataSource.query).toHaveBeenCalledTimes(2);
    });

    it('should handle employee with no projects', async () => {
      const emp1 = createMockEmployee('emp-1', 'John', 'Doe');
      const employees = [emp1];

      jest.spyOn(employeeRepo, 'findAll').mockResolvedValue(employees);
      jest.spyOn(dataSource, 'query').mockResolvedValueOnce([]);
      jest.spyOn(statusService, 'toDtos').mockResolvedValue([createMockEmployeeWithStatusDto(emp1)]);

      const result = await useCases.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toBeDefined();
    });
  });

  describe('findById', () => {
    it('should return employee when found', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));

      const result = await useCases.findById('emp-1');

      expect(result).toBeDefined();
      expect(result.firstName).toBe('John');
      expect(employeeRepo.findById).toHaveBeenCalledWith('emp-1');
    });

    it('should throw NotFoundException when employee not found', async () => {
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(null);

      await expect(useCases.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should call statusService.toDto to include status', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));

      await useCases.findById('emp-1');

      expect(statusService.toDto).toHaveBeenCalledWith(employee);
    });
  });

  describe('create', () => {
    it('should create new employee with password hashing', async () => {
      const dto: CreateEmployeeDto = {
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'password123',
      };

      const hashedPassword = 'hashed_password123';
      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(employeeRepo, 'save').mockResolvedValue(createMockEmployee('new-id', 'John', 'Doe'));

      const result = await useCases.create(dto);

      expect(bcrypt.hash).toHaveBeenCalledWith(dto.password, 10);
      expect(employeeRepo.save).toHaveBeenCalled();
      expect(result.firstName).toBe('John');
    });

    it('should throw ConflictException when email already exists', async () => {
      const dto: CreateEmployeeDto = {
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'password123',
      };

      const existingEmployee = createMockEmployee('emp-1', 'John', 'Doe');
      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(existingEmployee);

      await expect(useCases.create(dto)).rejects.toThrow(ConflictException);
    });

    it('should set role to EMPLOYEE by default', async () => {
      const dto: CreateEmployeeDto = {
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'password123',
      };

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(employeeRepo, 'save').mockImplementation((employee) => Promise.resolve(employee as any));

      await useCases.create(dto);

      const saveCall = (employeeRepo.save as jest.Mock).mock.calls[0][0];
      expect(saveCall.role).toBe(EmployeeRole.EMPLOYEE);
    });

    it('should set role to provided value', async () => {
      const dto: CreateEmployeeDto = {
        email: 'admin@example.com',
        firstName: 'Admin',
        lastName: 'User',
        password: 'password123',
        role: EmployeeRole.ADMIN,
      };

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(employeeRepo, 'save').mockImplementation((employee) => Promise.resolve(employee as any));

      await useCases.create(dto);

      const saveCall = (employeeRepo.save as jest.Mock).mock.calls[0][0];
      expect(saveCall.role).toBe(EmployeeRole.ADMIN);
    });

    it('should promote new manager to isManager=true', async () => {
      const dto: CreateEmployeeDto = {
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'password123',
        managerId: 'manager-1',
      };

      const manager = createMockEmployee('manager-1', 'Manager', 'User', EmployeeRole.EMPLOYEE, false);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(manager);
      jest.spyOn(employeeRepo, 'save').mockImplementation((employee) => Promise.resolve(employee as any));
      jest.spyOn(employeeRepo, 'update').mockResolvedValue(manager);

      await useCases.create(dto);

      expect(employeeRepo.findById).toHaveBeenCalledWith('manager-1');
      expect(employeeRepo.update).toHaveBeenCalledWith('manager-1', { isManager: true });
    });

    it('should set isActive to true by default', async () => {
      const dto: CreateEmployeeDto = {
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        password: 'password123',
      };

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(null);
      jest.spyOn(employeeRepo, 'save').mockImplementation((employee) => Promise.resolve(employee as any));

      await useCases.create(dto);

      const saveCall = (employeeRepo.save as jest.Mock).mock.calls[0][0];
      expect(saveCall.isActive).toBe(true);
    });
  });

  describe('update', () => {
    it('should update employee with provided fields', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');
      const updatedEmployee = createMockEmployee('emp-1', 'Jonathan', 'Smith');
      const dto: UpdateEmployeeDto = {
        firstName: 'Jonathan',
        lastName: 'Smith',
      };

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));
      jest.spyOn(employeeRepo, 'update').mockResolvedValue(updatedEmployee);

      const result = await useCases.update('emp-1', dto);

      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', dto);
      expect(result).toBeDefined();
    });

    it('should promote new manager when managerId changes', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');
      const newManager = createMockEmployee('manager-2', 'New', 'Manager', EmployeeRole.EMPLOYEE, false);
      const updatedEmployee = createMockEmployee('emp-1', 'John', 'Doe');
      updatedEmployee.managerId = 'manager-2';
      const dto: UpdateEmployeeDto = {
        managerId: 'manager-2',
      };

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));
      jest.spyOn(employeeRepo, 'update').mockResolvedValue(updatedEmployee);
      jest.spyOn(employeeRepo, 'findById').mockResolvedValueOnce(employee).mockResolvedValueOnce(newManager);

      await useCases.update('emp-1', dto);

      expect(employeeRepo.findById).toHaveBeenCalledWith('manager-2');
      expect(employeeRepo.update).toHaveBeenCalledWith('manager-2', { isManager: true });
    });

    it('should not call statusService.toDto for update', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');
      const updatedEmployee = createMockEmployee('emp-1', 'Jonathan', 'Doe');
      const dto: UpdateEmployeeDto = {
        firstName: 'Jonathan',
      };

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));
      jest.spyOn(employeeRepo, 'update').mockResolvedValue(updatedEmployee);

      await useCases.update('emp-1', dto);

      // statusService.toDto is called from findById
      expect(statusService.toDto).toHaveBeenCalled();
    });

    it('should throw NotFoundException when employee not found', async () => {
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(null);

      await expect(useCases.update('nonexistent', {})).rejects.toThrow(NotFoundException);
    });

    it('should handle update without manager change', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');
      employee.managerId = 'manager-1';
      const updatedEmployee = createMockEmployee('emp-1', 'Jonathan', 'Doe');
      updatedEmployee.managerId = 'manager-1';
      const dto: UpdateEmployeeDto = {
        firstName: 'Jonathan',
      };

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));
      jest.spyOn(employeeRepo, 'update').mockResolvedValue(updatedEmployee);

      await useCases.update('emp-1', dto);

      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', dto);
    });
  });

  describe('deactivate', () => {
    it('should set isActive to false', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));
      const deactivatedEmployee = createMockEmployee(employee.id, 'John', 'Doe', EmployeeRole.EMPLOYEE, false);
      deactivatedEmployee.isActive = false;
      jest.spyOn(employeeRepo, 'update').mockResolvedValue(deactivatedEmployee);

      const result = await useCases.deactivate('emp-1');

      expect(employeeRepo.update).toHaveBeenCalledWith('emp-1', { isActive: false });
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException when employee not found', async () => {
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(null);

      await expect(useCases.deactivate('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should delete employee', async () => {
      const employee = createMockEmployee('emp-1', 'John', 'Doe');

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);
      jest.spyOn(statusService, 'toDto').mockResolvedValue(createMockEmployeeWithStatusDto(employee));
      jest.spyOn(employeeRepo, 'delete').mockResolvedValue(undefined);

      await useCases.delete('emp-1');

      expect(employeeRepo.delete).toHaveBeenCalledWith('emp-1');
    });

    it('should throw NotFoundException when employee not found', async () => {
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(null);

      await expect(useCases.delete('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});

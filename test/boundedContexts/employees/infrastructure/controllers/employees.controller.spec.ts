import { Test, TestingModule } from '@nestjs/testing';
import { EmployeesController } from '../../../../../src/boundedContexts/employees/infrastructure/controllers/employees.controller';
import { EmployeeUseCases } from '../../../../../src/boundedContexts/employees/application/use-cases/employee.use-cases';
import {
  EmployeeWithStatusDto,
  EmployeeTodayStatus,
} from '../../../../../src/boundedContexts/employees/application/dtos/employee-with-status.dto';
import { EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { NotFoundException } from '@nestjs/common';

describe('EmployeesController', () => {
  let controller: EmployeesController;
  let useCases: jest.Mocked<EmployeeUseCases>;

  const mockEmployeeWithStatus: EmployeeWithStatusDto = {
    id: 'emp-1',
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    role: EmployeeRole.EMPLOYEE,
    isManager: false,
    department: 'Engineering',
    position: 'Developer',
    managerId: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    fullName: 'John Doe',
    todayStatus: EmployeeTodayStatus.WORKING,
    statusLabel: 'emp_working',
    statusIcon: '✓',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EmployeesController],
      providers: [
        {
          provide: EmployeeUseCases,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<EmployeesController>(EmployeesController);
    useCases = module.get(EmployeeUseCases);
  });

  describe('findAll', () => {
    it('should return all visible employees with status', async () => {
      const employees: EmployeeWithStatusDto[] = [mockEmployeeWithStatus];
      jest.spyOn(useCases, 'findAll').mockResolvedValue(employees);

      const result = await controller.findAll('emp-1', EmployeeRole.ADMIN);

      expect(result).toEqual(employees);
      expect(useCases.findAll).toHaveBeenCalledWith(
        'emp-1',
        EmployeeRole.ADMIN,
      );
    });

    it('should respect role-based visibility', async () => {
      const employees: EmployeeWithStatusDto[] = [];
      jest.spyOn(useCases, 'findAll').mockResolvedValue(employees);

      await controller.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(useCases.findAll).toHaveBeenCalledWith(
        'emp-1',
        EmployeeRole.EMPLOYEE,
      );
    });
  });

  describe('findOne', () => {
    it('should return employee by ID with status', async () => {
      jest.spyOn(useCases, 'findById').mockResolvedValue(mockEmployeeWithStatus);

      const result = await controller.findOne('emp-1');

      expect(result).toEqual(mockEmployeeWithStatus);
      expect(useCases.findById).toHaveBeenCalledWith('emp-1');
    });

    it('should throw NotFoundException for non-existent employee', async () => {
      jest
        .spyOn(useCases, 'findById')
        .mockRejectedValue(
          new NotFoundException('Employee not found'),
        );

      await expect(controller.findOne('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create new employee', async () => {
      const createDto = {
        firstName: 'Jane',
        lastName: 'Smith',
        email: 'jane@example.com',
        password: 'password123',
        role: EmployeeRole.EMPLOYEE,
        isManager: false,
        department: 'HR',
        position: 'Recruiter',
      };

      const created = { id: 'emp-2', ...createDto, isActive: true, createdAt: new Date(), updatedAt: new Date(), managerId: null, vacationDaysUsed: 0, vacationDaysYear: 20 };
      jest.spyOn(useCases, 'create').mockResolvedValue(created as any);

      const result = await controller.create(createDto);

      expect(result).toEqual(created);
      expect(useCases.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('update', () => {
    it('should update employee', async () => {
      const updateDto = { firstName: 'Johnny' };
      const updated = { ...mockEmployeeWithStatus, firstName: 'Johnny' };

      jest.spyOn(useCases, 'update').mockResolvedValue(updated as any);

      const result = await controller.update('emp-1', updateDto);

      expect(result).toEqual(updated);
      expect(useCases.update).toHaveBeenCalledWith('emp-1', updateDto);
    });

    it('should throw NotFoundException for non-existent employee', async () => {
      jest
        .spyOn(useCases, 'update')
        .mockRejectedValue(
          new NotFoundException('Employee not found'),
        );

      await expect(
        controller.update('invalid-id', { firstName: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete employee', async () => {
      jest.spyOn(useCases, 'delete').mockResolvedValue(undefined);

      await controller.remove('emp-1');

      expect(useCases.delete).toHaveBeenCalledWith('emp-1');
    });

    it('should throw NotFoundException for non-existent employee', async () => {
      jest
        .spyOn(useCases, 'delete')
        .mockRejectedValue(
          new NotFoundException('Employee not found'),
        );

      await expect(controller.remove('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

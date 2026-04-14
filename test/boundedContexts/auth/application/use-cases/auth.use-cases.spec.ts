import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthUseCases } from '../../../../../src/boundedContexts/auth/application/use-cases/auth.use-cases';
import { PasswordAuthStrategy } from '../../../../../src/boundedContexts/auth/infrastructure/adapters/password-auth.strategy';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import { IAuthenticationStrategy, AUTHENTICATION_STRATEGY } from '../../../../../src/boundedContexts/auth/domain/ports/authentication-strategy.port';
import { Employee, EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { LoginDto } from '../../../../../src/boundedContexts/auth/application/dtos/auth.dto';

jest.mock('bcrypt');

describe('AuthUseCases', () => {
  let useCases: AuthUseCases;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;

  const createMockEmployee = (id: string = 'emp-1', email: string = 'john@example.com'): Employee => ({
    id,
    firstName: 'John',
    lastName: 'Doe',
    email,
    password: 'hashed_password',
    role: EmployeeRole.EMPLOYEE,
    isManager: false,
    managerId: null,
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

  beforeEach(async () => {
    const mockJwtService = {
      sign: jest.fn((payload) => `token_${payload.sub}`),
      verify: jest.fn(),
      decode: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthUseCases,
        PasswordAuthStrategy,
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: AUTHENTICATION_STRATEGY,
          useFactory: (passwordStrategy: PasswordAuthStrategy) => [passwordStrategy],
          inject: [PasswordAuthStrategy],
        },
        {
          provide: EMPLOYEE_PERSISTENCE_PORT,
          useValue: {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            findAll: jest.fn(),
            findByManager: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    useCases = module.get<AuthUseCases>(AuthUseCases);
    employeeRepo = module.get(EMPLOYEE_PERSISTENCE_PORT);
  });

  describe('login', () => {
    it('should authenticate user with valid credentials', async () => {
      const dto: LoginDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      const employee = createMockEmployee('emp-1', 'john@example.com');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(employee);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await useCases.login(dto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('employee');
      expect(result.employee.id).toBe('emp-1');
    });

    it('should throw UnauthorizedException when email not found', async () => {
      const dto: LoginDto = {
        email: 'nonexistent@example.com',
        password: 'password123',
      };

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(null);

      await expect(useCases.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when password is incorrect', async () => {
      const dto: LoginDto = {
        email: 'john@example.com',
        password: 'wrongpassword',
      };
      const employee = createMockEmployee('emp-1', 'john@example.com');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(employee);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(useCases.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('should not authenticate inactive employees', async () => {
      const dto: LoginDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      const inactiveEmployee = createMockEmployee('emp-1', 'john@example.com');
      inactiveEmployee.isActive = false;

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(inactiveEmployee);

      await expect(useCases.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('should include employee data in response', async () => {
      const dto: LoginDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      const employee = createMockEmployee('emp-1', 'john@example.com');
      const { password, ...expectedEmployee } = employee;

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(employee);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await useCases.login(dto);

      expect(result.employee).toEqual(expectedEmployee);
    });
  });

  describe('getProfile', () => {
    it('should return employee profile', async () => {
      const employee = createMockEmployee('emp-1');
      const { password, ...expectedProfile } = employee;

      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(employee);

      const result = await useCases.getProfile('emp-1');

      expect(result).toEqual(expectedProfile);
    });

    it('should throw NotFoundException if employee not found', async () => {
      jest.spyOn(employeeRepo, 'findById').mockResolvedValue(null);

      await expect(useCases.getProfile('nonexistent')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('authenticate', () => {
    it('should support password strategy', async () => {
      const credentials = {
        email: 'john@example.com',
        password: 'password123',
      };
      const employee = createMockEmployee('emp-1', 'john@example.com');

      jest.spyOn(employeeRepo, 'findByEmail').mockResolvedValue(employee);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await useCases.authenticate('password', credentials);

      expect(result).toHaveProperty('accessToken');
    });
  });
});


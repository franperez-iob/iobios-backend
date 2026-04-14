import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../../../../../src/boundedContexts/auth/infrastructure/controllers/auth.controller';
import { AuthUseCases } from '../../../../../src/boundedContexts/auth/application/use-cases/auth.use-cases';
import { AuthStrategyType } from '../../../../../src/boundedContexts/auth/domain/ports/authentication-strategy.port';
import {
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';

describe('AuthController', () => {
  let controller: AuthController;
  let useCases: jest.Mocked<AuthUseCases>;

  const mockEmployee = {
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
    vacationDaysUsed: 0,
    vacationDaysYear: 20,
    password: 'hashed_password',
    fullName: 'John Doe',
  };

  const mockAuthResponse = {
    accessToken: 'jwt_token_here',
    employee: mockEmployee,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthUseCases,
          useValue: {
            authenticate: jest.fn(),
            getProfile: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    useCases = module.get(AuthUseCases);
  });

  describe('login', () => {
    it('should authenticate user with valid credentials', async () => {
      const loginDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      jest
        .spyOn(useCases, 'authenticate')
        .mockResolvedValue(mockAuthResponse);

      const result = await controller.login(loginDto);

      expect(result).toEqual(mockAuthResponse);
      expect(useCases.authenticate).toHaveBeenCalledWith(
        AuthStrategyType.PASSWORD,
        loginDto,
      );
    });

    it('should support strategy parameter', async () => {
      const loginDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      jest
        .spyOn(useCases, 'authenticate')
        .mockResolvedValue(mockAuthResponse);

      const result = await controller.login(
        loginDto,
        AuthStrategyType.PASSWORD,
      );

      expect(result).toEqual(mockAuthResponse);
      expect(useCases.authenticate).toHaveBeenCalledWith(
        AuthStrategyType.PASSWORD,
        loginDto,
      );
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      const loginDto = {
        email: 'john@example.com',
        password: 'wrongpassword',
      };

      jest
        .spyOn(useCases, 'authenticate')
        .mockRejectedValue(
          new UnauthorizedException('Invalid credentials'),
        );

      await expect(controller.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for non-existent user', async () => {
      const loginDto = {
        email: 'nonexistent@example.com',
        password: 'password123',
      };

      jest
        .spyOn(useCases, 'authenticate')
        .mockRejectedValue(
          new UnauthorizedException('User not found'),
        );

      await expect(controller.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for inactive user', async () => {
      const loginDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      jest
        .spyOn(useCases, 'authenticate')
        .mockRejectedValue(
          new UnauthorizedException('User account is inactive'),
        );

      await expect(controller.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should require email and password', async () => {
      const invalidDto = { email: 'john@example.com' };

      jest
        .spyOn(useCases, 'authenticate')
        .mockRejectedValue(
          new BadRequestException('Email and password are required'),
        );

      await expect(
        controller.login(invalidDto as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getProfile', () => {
    it('should return authenticated user profile', async () => {
      jest
        .spyOn(useCases, 'getProfile')
        .mockResolvedValue(mockEmployee);

      const result = await controller.getProfile('emp-1');

      expect(result).toEqual(mockEmployee);
      expect(useCases.getProfile).toHaveBeenCalledWith('emp-1');
    });

    it('should include employee data in response', async () => {
      const profileResponse = {
        ...mockEmployee,
        email: 'john@example.com',
        role: EmployeeRole.EMPLOYEE,
      };

      jest.spyOn(useCases, 'getProfile').mockResolvedValue(profileResponse);

      const result = await controller.getProfile('emp-1');

      expect(result.email).toBe('john@example.com');
      expect(result.role).toBe(EmployeeRole.EMPLOYEE);
      expect(result.firstName).toBe('John');
    });

    it('should throw NotFoundException if user not found', async () => {
      jest
        .spyOn(useCases, 'getProfile')
        .mockRejectedValue(new NotFoundException('User not found'));

      await expect(controller.getProfile('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should work with valid JWT token', async () => {
      jest
        .spyOn(useCases, 'getProfile')
        .mockResolvedValue(mockEmployee);

      const result = await controller.getProfile('emp-1');

      expect(result).toBeDefined();
      expect(result.id).toBe('emp-1');
    });
  });
});

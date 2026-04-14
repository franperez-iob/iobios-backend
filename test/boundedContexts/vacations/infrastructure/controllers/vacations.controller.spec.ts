import { Test, TestingModule } from '@nestjs/testing';
import { VacationsController } from '../../../../../src/boundedContexts/vacations/infrastructure/controllers/vacations.controller';
import { VacationUseCases } from '../../../../../src/boundedContexts/vacations/application/use-cases/vacation.use-cases';
import {
  VacationStatus,
  VacationType,
} from '../../../../../src/boundedContexts/vacations/domain/entities/vacation.entity';
import { EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('VacationsController', () => {
  let controller: VacationsController;
  let useCases: jest.Mocked<VacationUseCases>;

  const mockVacation = {
    id: 'vac-1',
    employeeId: 'emp-1',
    startDate: new Date('2026-04-10'),
    endDate: new Date('2026-04-15'),
    status: VacationStatus.PENDING,
    type: VacationType.HOLIDAY,
    approvedById: null,
    notes: null,
    adminNotes: null,
    deletionRequestStatus: 'NONE' as const,
    deletionRequestNotes: null,
    deletionApprovedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getWorkingDays: () => 4,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VacationsController],
      providers: [
        {
          provide: VacationUseCases,
          useValue: {
            findByEmployee: jest.fn(),
            getQuotaInfo: jest.fn(),
            findByEmployeeWithPermission: jest.fn(),
            create: jest.fn(),
            findAll: jest.fn(),
            findPending: jest.fn(),
            review: jest.fn(),
            requestDeletion: jest.fn(),
            approveDeletion: jest.fn(),
            rejectDeletion: jest.fn(),
            cancelRequest: jest.fn(),
            cancelDeletionRequest: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<VacationsController>(VacationsController);
    useCases = module.get(VacationUseCases);
  });

  describe('getMyVacations', () => {
    it('should return user vacations', async () => {
      const vacations = [mockVacation];
      jest
        .spyOn(useCases, 'findByEmployee')
        .mockResolvedValue(vacations as any);

      const result = await controller.getMyVacations('emp-1');

      expect(result).toEqual(vacations);
      expect(useCases.findByEmployee).toHaveBeenCalledWith('emp-1');
    });
  });

  describe('getMyQuota', () => {
    it('should return vacation quota info', async () => {
      const quota = { used: 5, remaining: 20, max: 25 };
      jest.spyOn(useCases, 'getQuotaInfo').mockResolvedValue(quota);

      const result = await controller.getMyQuota('emp-1');

      expect(result).toEqual(quota);
      expect(useCases.getQuotaInfo).toHaveBeenCalledWith('emp-1');
    });
  });

  describe('getByEmployee', () => {
    it('should return employee vacations with permission check', async () => {
      const vacations = [mockVacation];
      jest
        .spyOn(useCases, 'findByEmployeeWithPermission')
        .mockResolvedValue(vacations as any);

      const result = await controller.getByEmployee(
        'emp-1',
        'emp-2',
        EmployeeRole.ADMIN,
      );

      expect(result).toEqual(vacations);
      expect(useCases.findByEmployeeWithPermission).toHaveBeenCalledWith(
        'emp-1',
        'emp-2',
        EmployeeRole.ADMIN,
      );
    });
  });

  describe('create', () => {
    it('should create vacation request', async () => {
      const createDto = {
        startDate: '2026-04-10',
        endDate: '2026-04-15',
        type: VacationType.HOLIDAY,
        notes: 'Summer vacation',
      };

      jest
        .spyOn(useCases, 'create')
        .mockResolvedValue(mockVacation as any);

      const result = await controller.create('emp-1', createDto);

      expect(result).toEqual(mockVacation);
      expect(useCases.create).toHaveBeenCalledWith('emp-1', createDto);
    });

    it('should reject if no quota available', async () => {
      const createDto = {
        startDate: '2026-04-10',
        endDate: '2026-04-15',
        type: VacationType.LEAVE,
      };

      jest
        .spyOn(useCases, 'create')
        .mockRejectedValue(
          new BadRequestException('Insufficient vacation days'),
        );

      await expect(controller.create('emp-1', createDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAll', () => {
    it('should return all vacations for admin', async () => {
      const vacations = [mockVacation];
      jest.spyOn(useCases, 'findAll').mockResolvedValue(vacations as any);

      const result = await controller.findAll('emp-1', EmployeeRole.ADMIN);

      expect(result).toEqual(vacations);
      expect(useCases.findAll).toHaveBeenCalledWith(
        'emp-1',
        EmployeeRole.ADMIN,
      );
    });
  });

  describe('findPending', () => {
    it('should return pending vacations for manager', async () => {
      const pending = [{ ...mockVacation, status: VacationStatus.PENDING }];
      jest.spyOn(useCases, 'findPending').mockResolvedValue(pending as any);

      const result = await controller.findPending(
        'emp-1',
        EmployeeRole.EMPLOYEE,
      );

      expect(result).toEqual(pending);
      expect(useCases.findPending).toHaveBeenCalledWith(
        'emp-1',
        EmployeeRole.EMPLOYEE,
      );
    });
  });

  describe('review', () => {
    it('should approve vacation request', async () => {
      const reviewDto = {
        status: VacationStatus.APPROVED as VacationStatus.APPROVED | VacationStatus.REJECTED,
        adminNotes: 'Approved',
      };

      const approved = { ...mockVacation, status: VacationStatus.APPROVED };
      jest.spyOn(useCases, 'review').mockResolvedValue(approved as any);

      const result = await controller.review(
        'vac-1',
        'emp-2',
        EmployeeRole.ADMIN,
        reviewDto as any,
      );

      expect(result).toEqual(approved);
      expect(useCases.review).toHaveBeenCalledWith(
        'vac-1',
        'emp-2',
        EmployeeRole.ADMIN,
        reviewDto,
      );
    });

    it('should reject vacation request', async () => {
      const reviewDto = {
        status: VacationStatus.REJECTED as VacationStatus.APPROVED | VacationStatus.REJECTED,
        adminNotes: 'Rejected',
      };

      const rejected = { ...mockVacation, status: VacationStatus.REJECTED };
      jest.spyOn(useCases, 'review').mockResolvedValue(rejected as any);

      const result = await controller.review(
        'vac-1',
        'emp-2',
        EmployeeRole.ADMIN,
        reviewDto as any,
      );

      expect(result).toEqual(rejected);
    });
  });

  describe('requestDeletion', () => {
    it('should request vacation deletion', async () => {
      const dto = {
        deletionRequestNotes: 'No longer needed',
        deletionDate: '2026-04-15',
      };

      const updated = { ...mockVacation, deletionRequestStatus: 'PENDING' };
      jest
        .spyOn(useCases, 'requestDeletion')
        .mockResolvedValue(updated as any);

      const result = await controller.requestDeletion('vac-1', 'emp-1', dto);

      expect(result).toEqual(updated);
      expect(useCases.requestDeletion).toHaveBeenCalledWith(
        'vac-1',
        'emp-1',
        dto.deletionRequestNotes,
        dto.deletionDate,
      );
    });

    it('should throw if vacation not found', async () => {
      jest
        .spyOn(useCases, 'requestDeletion')
        .mockRejectedValue(new NotFoundException('Vacation not found'));

      await expect(
        controller.requestDeletion('invalid-id', 'emp-1', {
          deletionRequestNotes: 'Test',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('approveDeletion', () => {
    it('should approve deletion request', async () => {
      const updated = { ...mockVacation, deletionRequestStatus: 'APPROVED' };
      jest
        .spyOn(useCases, 'approveDeletion')
        .mockResolvedValue(updated as any);

      const result = await controller.approveDeletion(
        'vac-1',
        'emp-2',
        EmployeeRole.ADMIN,
      );

      expect(result).toEqual(updated);
      expect(useCases.approveDeletion).toHaveBeenCalledWith(
        'vac-1',
        'emp-2',
        EmployeeRole.ADMIN,
      );
    });
  });

  describe('rejectDeletion', () => {
    it('should reject deletion request', async () => {
      const updated = { ...mockVacation, deletionRequestStatus: 'REJECTED' };
      jest
        .spyOn(useCases, 'rejectDeletion')
        .mockResolvedValue(updated as any);

      const result = await controller.rejectDeletion(
        'vac-1',
        'emp-2',
        EmployeeRole.ADMIN,
      );

      expect(result).toEqual(updated);
    });
  });

  describe('cancelRequest', () => {
    it('should delete vacation request', async () => {
      jest
        .spyOn(useCases, 'cancelRequest')
        .mockResolvedValue(undefined as any);

      const result = await controller.cancelRequest('vac-1', 'emp-1');

      expect(result).toBeUndefined();
      expect(useCases.cancelRequest).toHaveBeenCalledWith('vac-1', 'emp-1');
    });
  });

  describe('cancelDeletionRequest', () => {
    it('should cancel deletion request', async () => {
      const updated = { ...mockVacation, deletionRequestStatus: 'NONE' };
      jest
        .spyOn(useCases, 'cancelDeletionRequest')
        .mockResolvedValue(updated as any);

      const result = await controller.cancelDeletionRequest('vac-1', 'emp-1');

      expect(result).toEqual(updated);
    });
  });

  describe('remove', () => {
    it('should delete vacation record', async () => {
      jest.spyOn(useCases, 'delete').mockResolvedValue(undefined);

      await controller.remove('vac-1');

      expect(useCases.delete).toHaveBeenCalledWith('vac-1');
    });
  });
});

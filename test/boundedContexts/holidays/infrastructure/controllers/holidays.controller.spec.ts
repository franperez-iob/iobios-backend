import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { HolidaysController } from '../../../../../src/boundedContexts/holidays/infrastructure/controllers/holidays.controller';
import { HolidayUseCases } from '../../../../../src/boundedContexts/holidays/application/use-cases/holiday.use-cases';
import {
  PublicHoliday,
  HolidaySwapRequest,
  SwapRequestStatus,
} from '../../../../../src/boundedContexts/holidays/domain/entities/holiday.entity';
import { EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';

describe('HolidaysController', () => {
  let controller: HolidaysController;
  let useCases: jest.Mocked<HolidayUseCases>;

  const mockHoliday: PublicHoliday = (() => {
    const h = new PublicHoliday();
    h.id = 'holiday-1';
    h.name = 'Año Nuevo';
    h.date = new Date('2026-01-01');
    h.year = 2026;
    h.description = null;
    h.createdById = 'admin-1';
    h.createdAt = new Date();
    h.updatedAt = new Date();
    return h;
  })();

  const mockSwap: HolidaySwapRequest = (() => {
    const r = new HolidaySwapRequest();
    r.id = 'swap-1';
    r.employeeId = 'emp-1';
    r.publicHolidayId = 'holiday-1';
    r.replacementDate = new Date('2026-01-02');
    r.reason = null;
    r.status = SwapRequestStatus.PENDING;
    r.reviewedById = null;
    r.reviewNotes = null;
    r.createdAt = new Date();
    r.updatedAt = new Date();
    return r;
  })();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HolidaysController],
      providers: [
        {
          provide: HolidayUseCases,
          useValue: {
            findAllHolidays: jest.fn(),
            findHolidaysByYear: jest.fn(),
            getEffectiveHolidaysForEmployee: jest.fn(),
            createHoliday: jest.fn(),
            updateHoliday: jest.fn(),
            deleteHoliday: jest.fn(),
            findSwapRequests: jest.fn(),
            findMySwapRequests: jest.fn(),
            findPendingSwapRequests: jest.fn(),
            createSwapRequest: jest.fn(),
            reviewSwapRequest: jest.fn(),
            cancelSwapRequest: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<HolidaysController>(HolidaysController);
    useCases = module.get(HolidayUseCases);
  });

  // ─── Public Holidays ────────────────────────────────────────────────────────

  describe('getAllHolidays', () => {
    it('should return all holidays', async () => {
      const holidays = [mockHoliday];
      useCases.findAllHolidays.mockResolvedValue(holidays);

      const result = await controller.getAllHolidays();

      expect(result).toEqual(holidays);
      expect(useCases.findAllHolidays).toHaveBeenCalled();
    });
  });

  describe('getHolidaysByYear', () => {
    it('should return holidays for given year', async () => {
      const holidays = [mockHoliday];
      useCases.findHolidaysByYear.mockResolvedValue(holidays);

      const result = await controller.getHolidaysByYear('2026');

      expect(result).toEqual(holidays);
      expect(useCases.findHolidaysByYear).toHaveBeenCalledWith(2026);
    });
  });

  describe('getMyEffectiveHolidays', () => {
    it('should return effective holidays for the authenticated user', async () => {
      const effective = [{ holiday: mockHoliday, effectiveDate: new Date('2026-01-01'), swapped: false }];
      useCases.getEffectiveHolidaysForEmployee.mockResolvedValue(effective);

      const result = await controller.getMyEffectiveHolidays('emp-1', '2026');

      expect(result).toEqual(effective);
      expect(useCases.getEffectiveHolidaysForEmployee).toHaveBeenCalledWith('emp-1', 2026);
    });

    it('should default to current year when no year param provided', async () => {
      useCases.getEffectiveHolidaysForEmployee.mockResolvedValue([]);

      await controller.getMyEffectiveHolidays('emp-1', undefined);

      expect(useCases.getEffectiveHolidaysForEmployee).toHaveBeenCalledWith(
        'emp-1',
        new Date().getFullYear(),
      );
    });
  });

  describe('createHoliday', () => {
    it('should create a new holiday', async () => {
      const dto = { name: 'Año Nuevo', date: '2026-01-01' };
      useCases.createHoliday.mockResolvedValue(mockHoliday);

      const result = await controller.createHoliday(dto, 'admin-1');

      expect(result).toEqual(mockHoliday);
      expect(useCases.createHoliday).toHaveBeenCalledWith(dto, 'admin-1');
    });

    it('should throw BadRequestException for duplicate date', async () => {
      const dto = { name: 'Duplicado', date: '2026-01-01' };
      useCases.createHoliday.mockRejectedValue(new BadRequestException('Fecha duplicada'));

      await expect(controller.createHoliday(dto, 'admin-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateHoliday', () => {
    it('should update a holiday', async () => {
      const updated = { ...mockHoliday, name: 'Año Nuevo Editado' };
      useCases.updateHoliday.mockResolvedValue(updated);

      const result = await controller.updateHoliday(
        'holiday-1',
        { name: 'Año Nuevo Editado' },
        'admin-1',
        EmployeeRole.ADMIN,
      );

      expect(result.name).toBe('Año Nuevo Editado');
    });

    it('should throw ForbiddenException when non-admin tries to update', async () => {
      useCases.updateHoliday.mockRejectedValue(new ForbiddenException('Solo admins'));

      await expect(
        controller.updateHoliday('holiday-1', { name: 'x' }, 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when holiday not found', async () => {
      useCases.updateHoliday.mockRejectedValue(new NotFoundException('Festivo no encontrado'));

      await expect(
        controller.updateHoliday('x', {}, 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteHoliday', () => {
    it('should delete a holiday', async () => {
      useCases.deleteHoliday.mockResolvedValue(undefined);

      await controller.deleteHoliday('holiday-1', EmployeeRole.ADMIN);

      expect(useCases.deleteHoliday).toHaveBeenCalledWith('holiday-1', EmployeeRole.ADMIN);
    });

    it('should throw ForbiddenException when non-admin tries to delete', async () => {
      useCases.deleteHoliday.mockRejectedValue(new ForbiddenException('Solo admins'));

      await expect(
        controller.deleteHoliday('holiday-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── Swap Requests ──────────────────────────────────────────────────────────

  describe('getMySwapRequests', () => {
    it('should return own swap requests', async () => {
      const swaps = [mockSwap];
      useCases.findMySwapRequests.mockResolvedValue(swaps);

      const result = await controller.getMySwapRequests('emp-1');

      expect(result).toEqual(swaps);
      expect(useCases.findMySwapRequests).toHaveBeenCalledWith('emp-1');
    });
  });

  describe('getAllSwapRequests', () => {
    it('should return all swap requests scoped by role', async () => {
      const swaps = [mockSwap];
      useCases.findSwapRequests.mockResolvedValue(swaps);

      const result = await controller.getAllSwapRequests('admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(swaps);
      expect(useCases.findSwapRequests).toHaveBeenCalledWith('admin-1', EmployeeRole.ADMIN);
    });
  });

  describe('getPendingSwapRequests', () => {
    it('should return pending swap requests', async () => {
      const pending = [mockSwap];
      useCases.findPendingSwapRequests.mockResolvedValue(pending);

      const result = await controller.getPendingSwapRequests('manager-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual(pending);
      expect(useCases.findPendingSwapRequests).toHaveBeenCalledWith('manager-1', EmployeeRole.EMPLOYEE);
    });
  });

  describe('createSwapRequest', () => {
    it('should create a swap request', async () => {
      const dto = { publicHolidayId: 'holiday-1', replacementDate: '2026-01-02' };
      useCases.createSwapRequest.mockResolvedValue(mockSwap);

      const result = await controller.createSwapRequest(dto, 'emp-1');

      expect(result).toEqual(mockSwap);
      expect(useCases.createSwapRequest).toHaveBeenCalledWith(dto, 'emp-1');
    });

    it('should propagate BadRequestException on invalid data', async () => {
      useCases.createSwapRequest.mockRejectedValue(
        new BadRequestException('Fecha en fin de semana'),
      );

      await expect(
        controller.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-03' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('reviewSwapRequest', () => {
    it('should approve a swap request', async () => {
      const approved = { ...mockSwap, status: SwapRequestStatus.APPROVED };
      useCases.reviewSwapRequest.mockResolvedValue(approved);

      const result = await controller.reviewSwapRequest(
        'swap-1',
        { status: 'APPROVED' },
        'admin-1',
        EmployeeRole.ADMIN,
      );

      expect(result.status).toBe(SwapRequestStatus.APPROVED);
      expect(useCases.reviewSwapRequest).toHaveBeenCalledWith(
        'swap-1',
        { status: 'APPROVED' },
        'admin-1',
        EmployeeRole.ADMIN,
      );
    });

    it('should throw ForbiddenException when non-authorized user reviews', async () => {
      useCases.reviewSwapRequest.mockRejectedValue(
        new ForbiddenException('Sin permiso'),
      );

      await expect(
        controller.reviewSwapRequest('swap-1', { status: 'APPROVED' }, 'emp-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('cancelSwapRequest', () => {
    it('should cancel own pending swap request', async () => {
      useCases.cancelSwapRequest.mockResolvedValue(undefined);

      await controller.cancelSwapRequest('swap-1', 'emp-1', EmployeeRole.EMPLOYEE);

      expect(useCases.cancelSwapRequest).toHaveBeenCalledWith('swap-1', 'emp-1', EmployeeRole.EMPLOYEE);
    });

    it('should throw ForbiddenException when cancelling another employee\'s swap', async () => {
      useCases.cancelSwapRequest.mockRejectedValue(new ForbiddenException('Sin permiso'));

      await expect(
        controller.cancelSwapRequest('swap-1', 'emp-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when swap is not PENDING', async () => {
      useCases.cancelSwapRequest.mockRejectedValue(
        new BadRequestException('Solo pendientes'),
      );

      await expect(
        controller.cancelSwapRequest('swap-1', 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

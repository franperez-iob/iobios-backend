import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { HolidayUseCases } from '../../../../../src/boundedContexts/holidays/application/use-cases/holiday.use-cases';
import {
  IPublicHolidayPersistencePort,
  PUBLIC_HOLIDAY_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/holidays/domain/ports/public-holiday.persistence.port';
import {
  IHolidaySwapPersistencePort,
  HOLIDAY_SWAP_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/holidays/domain/ports/holiday-swap.persistence.port';
import {
  PublicHoliday,
  HolidaySwapRequest,
  SwapRequestStatus,
} from '../../../../../src/boundedContexts/holidays/domain/entities/holiday.entity';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import {
  Employee,
  EmployeeRole,
} from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { NotificationUseCases } from '../../../../../src/boundedContexts/notifications/application/use-cases/notification.use-cases';

describe('HolidayUseCases', () => {
  let useCases: HolidayUseCases;
  let holidayRepo: jest.Mocked<IPublicHolidayPersistencePort>;
  let swapRepo: jest.Mocked<IHolidaySwapPersistencePort>;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;

  // ─── Helpers ────────────────────────────────────────────────────────────────

  const makeEmployee = (
    id: string,
    overrides: Partial<Employee> = {},
  ): Employee => ({
    id,
    firstName: 'John',
    lastName: 'Doe',
    email: `${id}@test.com`,
    password: 'hashed',
    role: EmployeeRole.EMPLOYEE,
    isManager: false,
    managerId: null,
    department: 'Engineering',
    position: 'Dev',
    isActive: true,
    vacationDaysUsed: 0,
    vacationDaysYear: 2026,
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName() {
      return `${this.firstName} ${this.lastName}`;
    },
    ...overrides,
  });

  const makeHoliday = (overrides: Partial<PublicHoliday> = {}): PublicHoliday => {
    const h = new PublicHoliday();
    h.id = 'holiday-1';
    h.name = 'Año Nuevo';
    h.date = new Date('2026-01-01');
    h.year = 2026;
    h.description = null;
    h.createdById = 'admin-1';
    h.createdAt = new Date();
    h.updatedAt = new Date();
    Object.assign(h, overrides);
    return h;
  };

  const makeSwap = (
    overrides: Partial<HolidaySwapRequest> = {},
  ): HolidaySwapRequest => {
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
    Object.assign(r, overrides);
    return r;
  };

  // ─── Setup ──────────────────────────────────────────────────────────────────

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HolidayUseCases,
        {
          provide: PUBLIC_HOLIDAY_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findByYear: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: HOLIDAY_SWAP_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findByEmployee: jest.fn(),
            findPending: jest.fn(),
            findByEmployeeAndHoliday: jest.fn(),
            findApprovedByEmployeeAndYear: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: EMPLOYEE_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findByEmail: jest.fn(),
            findByManager: jest.fn(),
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

    useCases = module.get<HolidayUseCases>(HolidayUseCases);
    holidayRepo = module.get(PUBLIC_HOLIDAY_PERSISTENCE_PORT);
    swapRepo = module.get(HOLIDAY_SWAP_PERSISTENCE_PORT);
    employeeRepo = module.get(EMPLOYEE_PERSISTENCE_PORT);
  });

  // ─── findAllHolidays ────────────────────────────────────────────────────────

  describe('findAllHolidays', () => {
    it('should return all holidays', async () => {
      const holidays = [makeHoliday(), makeHoliday({ id: 'holiday-2', name: 'Fiesta' })];
      holidayRepo.findAll.mockResolvedValue(holidays);

      const result = await useCases.findAllHolidays();

      expect(result).toEqual(holidays);
      expect(holidayRepo.findAll).toHaveBeenCalled();
    });
  });

  // ─── findHolidaysByYear ─────────────────────────────────────────────────────

  describe('findHolidaysByYear', () => {
    it('should return holidays for a given year', async () => {
      const holidays = [makeHoliday()];
      holidayRepo.findByYear.mockResolvedValue(holidays);

      const result = await useCases.findHolidaysByYear(2026);

      expect(result).toEqual(holidays);
      expect(holidayRepo.findByYear).toHaveBeenCalledWith(2026);
    });
  });

  // ─── createHoliday ──────────────────────────────────────────────────────────

  describe('createHoliday', () => {
    it('should create a new holiday', async () => {
      const dto = { name: 'Año Nuevo', date: '2026-01-01' };
      const saved = makeHoliday();

      holidayRepo.findByYear.mockResolvedValue([]);
      holidayRepo.save.mockResolvedValue(saved);

      const result = await useCases.createHoliday(dto, 'admin-1');

      expect(result).toEqual(saved);
      expect(holidayRepo.save).toHaveBeenCalled();
    });

    it('should throw BadRequestException if date already has a holiday', async () => {
      const dto = { name: 'Duplicado', date: '2026-01-01' };
      const existing = makeHoliday({ date: new Date('2026-01-01') });
      holidayRepo.findByYear.mockResolvedValue([existing]);

      await expect(useCases.createHoliday(dto, 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(holidayRepo.save).not.toHaveBeenCalled();
    });

    it('should extract year from date', async () => {
      const dto = { name: 'Fiesta', date: '2027-05-01' };
      holidayRepo.findByYear.mockResolvedValue([]);
      holidayRepo.save.mockImplementation(async (h) => ({ ...h, id: 'new-1' } as PublicHoliday));

      await useCases.createHoliday(dto, 'admin-1');

      const saveCall = holidayRepo.save.mock.calls[0]![0];
      expect(saveCall.year).toBe(2027);
    });
  });

  // ─── updateHoliday ──────────────────────────────────────────────────────────

  describe('updateHoliday', () => {
    it('should update the holiday name', async () => {
      const existing = makeHoliday();
      const updated = makeHoliday({ name: 'Año Nuevo (modificado)' });

      holidayRepo.findById.mockResolvedValue(existing);
      holidayRepo.update.mockResolvedValue(updated);

      const result = await useCases.updateHoliday(
        'holiday-1',
        { name: 'Año Nuevo (modificado)' },
        'admin-1',
        EmployeeRole.ADMIN,
      );

      expect(result.name).toBe('Año Nuevo (modificado)');
    });

    it('should throw ForbiddenException if requester is not ADMIN', async () => {
      await expect(
        useCases.updateHoliday('holiday-1', { name: 'x' }, 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if holiday does not exist', async () => {
      holidayRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.updateHoliday('unknown', { name: 'x' }, 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── deleteHoliday ──────────────────────────────────────────────────────────

  describe('deleteHoliday', () => {
    it('should delete a holiday as ADMIN', async () => {
      holidayRepo.findById.mockResolvedValue(makeHoliday());

      await useCases.deleteHoliday('holiday-1', EmployeeRole.ADMIN);

      expect(holidayRepo.delete).toHaveBeenCalledWith('holiday-1');
    });

    it('should throw ForbiddenException if not ADMIN', async () => {
      await expect(
        useCases.deleteHoliday('holiday-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if holiday does not exist', async () => {
      holidayRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.deleteHoliday('unknown', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findSwapRequests ───────────────────────────────────────────────────────

  describe('findSwapRequests', () => {
    it('should return all swaps when requester is ADMIN', async () => {
      const swaps = [makeSwap(), makeSwap({ id: 'swap-2', employeeId: 'emp-2' })];
      swapRepo.findAll.mockResolvedValue(swaps);

      const result = await useCases.findSwapRequests('admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(swaps);
    });

    it('should return only own swaps when requester is regular employee', async () => {
      const emp = makeEmployee('emp-1');
      const swaps = [makeSwap({ employeeId: 'emp-1' }), makeSwap({ id: 'swap-2', employeeId: 'emp-2' })];
      swapRepo.findAll.mockResolvedValue(swaps);
      employeeRepo.findById.mockResolvedValue(emp);

      const result = await useCases.findSwapRequests('emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toHaveLength(1);
      expect(result[0].employeeId).toBe('emp-1');
    });

    it('should return own + reports swaps for manager', async () => {
      const manager = makeEmployee('manager-1', { isManager: true });
      const report = makeEmployee('emp-1');
      const swaps = [
        makeSwap({ employeeId: 'emp-1' }),
        makeSwap({ id: 'swap-2', employeeId: 'emp-2' }),
        makeSwap({ id: 'swap-3', employeeId: 'manager-1' }),
      ];
      swapRepo.findAll.mockResolvedValue(swaps);
      employeeRepo.findById.mockResolvedValue(manager);
      employeeRepo.findByManager.mockResolvedValue([report]);

      const result = await useCases.findSwapRequests('manager-1', EmployeeRole.EMPLOYEE);

      const ids = result.map((r) => r.employeeId);
      expect(ids).toContain('emp-1');
      expect(ids).toContain('manager-1');
      expect(ids).not.toContain('emp-2');
    });
  });

  // ─── findPendingSwapRequests ─────────────────────────────────────────────────

  describe('findPendingSwapRequests', () => {
    it('should return all pending for ADMIN', async () => {
      const pending = [makeSwap(), makeSwap({ id: 'swap-2', employeeId: 'emp-2' })];
      swapRepo.findPending.mockResolvedValue(pending);

      const result = await useCases.findPendingSwapRequests('admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(pending);
    });

    it('should return only reports pending for manager', async () => {
      const manager = makeEmployee('manager-1', { isManager: true });
      const report = makeEmployee('emp-1');
      const pending = [
        makeSwap({ employeeId: 'emp-1' }),
        makeSwap({ id: 'swap-2', employeeId: 'emp-2' }),
      ];
      swapRepo.findPending.mockResolvedValue(pending);
      employeeRepo.findById.mockResolvedValue(manager);
      employeeRepo.findByManager.mockResolvedValue([report]);

      const result = await useCases.findPendingSwapRequests('manager-1', EmployeeRole.EMPLOYEE);

      expect(result).toHaveLength(1);
      expect(result[0].employeeId).toBe('emp-1');
    });

    it('should return empty for non-manager employee', async () => {
      const emp = makeEmployee('emp-1');
      swapRepo.findPending.mockResolvedValue([makeSwap()]);
      employeeRepo.findById.mockResolvedValue(emp);

      const result = await useCases.findPendingSwapRequests('emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual([]);
    });
  });

  // ─── createSwapRequest ───────────────────────────────────────────────────────

  describe('createSwapRequest', () => {
    it('should create a swap request for valid data', async () => {
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      const holiday = makeHoliday();
      const saved = makeSwap();
      const dto = { publicHolidayId: 'holiday-1', replacementDate: '2026-01-02' };

      holidayRepo.findById.mockResolvedValue(holiday);
      employeeRepo.findById.mockResolvedValue(employee);
      swapRepo.findByEmployeeAndHoliday.mockResolvedValue(null);
      holidayRepo.findByYear.mockResolvedValue([holiday]);
      swapRepo.save.mockResolvedValue(saved);

      const result = await useCases.createSwapRequest(dto, 'emp-1');

      expect(result).toEqual(saved);
      expect(swapRepo.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when holiday not found', async () => {
      holidayRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'unknown', replacementDate: '2026-01-02' },
          'emp-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when employee not found', async () => {
      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-02' },
          'emp-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if employee has no manager', async () => {
      const employee = makeEmployee('emp-1', { managerId: null });
      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(employee);

      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-02' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if already has pending swap for same holiday', async () => {
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      const existing = makeSwap({ status: SwapRequestStatus.PENDING });

      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(employee);
      swapRepo.findByEmployeeAndHoliday.mockResolvedValue(existing);

      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-02' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if already has approved swap for same holiday', async () => {
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      const existing = makeSwap({ status: SwapRequestStatus.APPROVED });

      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(employee);
      swapRepo.findByEmployeeAndHoliday.mockResolvedValue(existing);

      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-02' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if replacement is on a weekend (Saturday)', async () => {
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(employee);
      swapRepo.findByEmployeeAndHoliday.mockResolvedValue(null);

      // 2026-01-03 is a Saturday
      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-03' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if replacement is on a weekend (Sunday)', async () => {
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(employee);
      swapRepo.findByEmployeeAndHoliday.mockResolvedValue(null);

      // 2026-01-04 is a Sunday
      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-04' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if replacement date is itself a public holiday', async () => {
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      const anotherHoliday = makeHoliday({ id: 'holiday-2', date: new Date('2026-01-06'), name: 'Reyes' });

      holidayRepo.findById.mockResolvedValue(makeHoliday());
      employeeRepo.findById.mockResolvedValue(employee);
      swapRepo.findByEmployeeAndHoliday.mockResolvedValue(null);
      // '2026-01-06' is Tuesday (not weekend), but it is another holiday
      holidayRepo.findByYear.mockResolvedValue([makeHoliday(), anotherHoliday]);

      await expect(
        useCases.createSwapRequest(
          { publicHolidayId: 'holiday-1', replacementDate: '2026-01-06' },
          'emp-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── reviewSwapRequest ───────────────────────────────────────────────────────

  describe('reviewSwapRequest', () => {
    it('should approve a pending swap request as ADMIN', async () => {
      const swap = makeSwap();
      const updated = makeSwap({ status: SwapRequestStatus.APPROVED, reviewedById: 'admin-1' });

      swapRepo.findById.mockResolvedValue(swap);
      swapRepo.update.mockResolvedValue(updated);
      holidayRepo.findById.mockResolvedValue(makeHoliday());

      const result = await useCases.reviewSwapRequest(
        'swap-1',
        { status: 'APPROVED' },
        'admin-1',
        EmployeeRole.ADMIN,
      );

      expect(result.status).toBe(SwapRequestStatus.APPROVED);
      expect(swapRepo.update).toHaveBeenCalledWith('swap-1', expect.objectContaining({
        status: SwapRequestStatus.APPROVED,
        reviewedById: 'admin-1',
      }));
    });

    it('should reject a pending swap request', async () => {
      const swap = makeSwap();
      const updated = makeSwap({ status: SwapRequestStatus.REJECTED, reviewedById: 'admin-1' });

      swapRepo.findById.mockResolvedValue(swap);
      swapRepo.update.mockResolvedValue(updated);
      holidayRepo.findById.mockResolvedValue(makeHoliday());

      const result = await useCases.reviewSwapRequest(
        'swap-1',
        { status: 'REJECTED', reviewNotes: 'No procede' },
        'admin-1',
        EmployeeRole.ADMIN,
      );

      expect(result.status).toBe(SwapRequestStatus.REJECTED);
    });

    it('should throw NotFoundException when swap not found', async () => {
      swapRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.reviewSwapRequest('unknown', { status: 'APPROVED' }, 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if swap is already reviewed', async () => {
      const swap = makeSwap({ status: SwapRequestStatus.APPROVED });
      swapRepo.findById.mockResolvedValue(swap);

      await expect(
        useCases.reviewSwapRequest('swap-1', { status: 'APPROVED' }, 'admin-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if employee tries to review someone else\'s swap', async () => {
      const swap = makeSwap({ employeeId: 'emp-1' });
      const reviewer = makeEmployee('emp-2', { isManager: false });
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });

      swapRepo.findById.mockResolvedValue(swap);
      employeeRepo.findById
        .mockResolvedValueOnce(employee)
        .mockResolvedValueOnce(reviewer);

      await expect(
        useCases.reviewSwapRequest('swap-1', { status: 'APPROVED' }, 'emp-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow direct manager to review', async () => {
      const swap = makeSwap({ employeeId: 'emp-1' });
      const manager = makeEmployee('manager-1', { isManager: true });
      const employee = makeEmployee('emp-1', { managerId: 'manager-1' });
      const updated = makeSwap({ status: SwapRequestStatus.APPROVED, reviewedById: 'manager-1' });

      swapRepo.findById.mockResolvedValue(swap);
      employeeRepo.findById
        .mockResolvedValueOnce(employee)   // findById(swap.employeeId)
        .mockResolvedValueOnce(manager);   // findById(reviewerId)
      swapRepo.update.mockResolvedValue(updated);
      holidayRepo.findById.mockResolvedValue(makeHoliday());

      const result = await useCases.reviewSwapRequest(
        'swap-1',
        { status: 'APPROVED' },
        'manager-1',
        EmployeeRole.EMPLOYEE,
      );

      expect(result.status).toBe(SwapRequestStatus.APPROVED);
    });
  });

  // ─── cancelSwapRequest ───────────────────────────────────────────────────────

  describe('cancelSwapRequest', () => {
    it('should cancel own pending swap request', async () => {
      swapRepo.findById.mockResolvedValue(makeSwap({ employeeId: 'emp-1' }));

      await useCases.cancelSwapRequest('swap-1', 'emp-1', EmployeeRole.EMPLOYEE);

      expect(swapRepo.delete).toHaveBeenCalledWith('swap-1');
    });

    it('should allow admin to cancel any swap', async () => {
      swapRepo.findById.mockResolvedValue(makeSwap({ employeeId: 'emp-1' }));

      await useCases.cancelSwapRequest('swap-1', 'admin-1', EmployeeRole.ADMIN);

      expect(swapRepo.delete).toHaveBeenCalledWith('swap-1');
    });

    it('should throw ForbiddenException if employee tries to cancel someone else\'s swap', async () => {
      swapRepo.findById.mockResolvedValue(makeSwap({ employeeId: 'emp-1' }));

      await expect(
        useCases.cancelSwapRequest('swap-1', 'emp-2', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if swap is not pending', async () => {
      swapRepo.findById.mockResolvedValue(
        makeSwap({ employeeId: 'emp-1', status: SwapRequestStatus.APPROVED }),
      );

      await expect(
        useCases.cancelSwapRequest('swap-1', 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if swap not found', async () => {
      swapRepo.findById.mockResolvedValue(null);

      await expect(
        useCases.cancelSwapRequest('swap-1', 'emp-1', EmployeeRole.EMPLOYEE),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── getEffectiveHolidaysForEmployee ─────────────────────────────────────────

  describe('getEffectiveHolidaysForEmployee', () => {
    it('should return official date when no swap approved', async () => {
      const holiday = makeHoliday();
      holidayRepo.findByYear.mockResolvedValue([holiday]);
      swapRepo.findApprovedByEmployeeAndYear.mockResolvedValue([]);

      const result = await useCases.getEffectiveHolidaysForEmployee('emp-1', 2026);

      expect(result).toHaveLength(1);
      expect(result[0].swapped).toBe(false);
      expect(result[0].effectiveDate).toEqual(holiday.date);
    });

    it('should return replacement date when swap is approved', async () => {
      const holiday = makeHoliday();
      const replacementDate = new Date('2026-01-02');
      const swap = makeSwap({
        status: SwapRequestStatus.APPROVED,
        replacementDate,
      });

      holidayRepo.findByYear.mockResolvedValue([holiday]);
      swapRepo.findApprovedByEmployeeAndYear.mockResolvedValue([swap]);

      const result = await useCases.getEffectiveHolidaysForEmployee('emp-1', 2026);

      expect(result[0].swapped).toBe(true);
      expect(result[0].effectiveDate).toEqual(replacementDate);
    });

    it('should handle multiple holidays with partial swaps', async () => {
      const h1 = makeHoliday({ id: 'h1' });
      const h2 = makeHoliday({ id: 'h2', name: 'Reyes', date: new Date('2026-01-06') });
      const swap = makeSwap({ publicHolidayId: 'h1', replacementDate: new Date('2026-01-02') });

      holidayRepo.findByYear.mockResolvedValue([h1, h2]);
      swapRepo.findApprovedByEmployeeAndYear.mockResolvedValue([swap]);

      const result = await useCases.getEffectiveHolidaysForEmployee('emp-1', 2026);

      const r1 = result.find((r) => r.holiday.id === 'h1');
      const r2 = result.find((r) => r.holiday.id === 'h2');

      expect(r1?.swapped).toBe(true);
      expect(r2?.swapped).toBe(false);
    });
  });
});

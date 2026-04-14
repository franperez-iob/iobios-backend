import { Test, TestingModule } from '@nestjs/testing';
import { TimeEntriesController } from '../../../../../src/boundedContexts/time-entries/infrastructure/controllers/time-entries.controller';
import { TimeEntryUseCases } from '../../../../../src/boundedContexts/time-entries/application/use-cases/time-entry.use-cases';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

describe('TimeEntriesController', () => {
  let controller: TimeEntriesController;
  let useCases: jest.Mocked<TimeEntryUseCases>;

  const mockTimeEntry = {
    id: 'te-1',
    employeeId: 'emp-1',
    projectId: 'proj-1',
    date: new Date('2026-04-12'),
    hours: 8,
    description: 'Development work',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimeEntriesController],
      providers: [
        {
          provide: TimeEntryUseCases,
          useValue: {
            findByEmployee: jest.fn(),
            findByEmployeeAndDateRange: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            getAvailableHours: jest.fn(),
            getProjectReport: jest.fn(),
            getEmployeeReport: jest.fn(),
            findByDateRange: jest.fn(),
            getHoursVarianceReport: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<TimeEntriesController>(TimeEntriesController);
    useCases = module.get(TimeEntryUseCases);
  });

  describe('getMyEntries', () => {
    it('should return my time entries', async () => {
      const entries = [mockTimeEntry];
      jest
        .spyOn(useCases, 'findByEmployee')
        .mockResolvedValue(entries as any);

      const result = await controller.getMyEntries('emp-1');

      expect(result).toEqual(entries);
      expect(useCases.findByEmployee).toHaveBeenCalledWith('emp-1');
    });

    it('should return empty array if no entries', async () => {
      jest.spyOn(useCases, 'findByEmployee').mockResolvedValue([]);

      const result = await controller.getMyEntries('emp-1');

      expect(result).toEqual([]);
    });
  });

  describe('getMyEntriesByRange', () => {
    it('should return entries for date range', async () => {
      const entries = [mockTimeEntry];
      jest
        .spyOn(useCases, 'findByEmployeeAndDateRange')
        .mockResolvedValue(entries as any);

      const result = await controller.getMyEntriesByRange(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(entries);
      expect(useCases.findByEmployeeAndDateRange).toHaveBeenCalledWith(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );
    });
  });

  describe('create', () => {
    it('should create time entry', async () => {
      const createDto = {
        projectId: 'proj-1',
        date: '2026-04-12',
        hours: 8,
        description: 'Development',
      };

      jest.spyOn(useCases, 'create').mockResolvedValue(mockTimeEntry as any);

      const result = await controller.create('emp-1', createDto);

      expect(result).toEqual(mockTimeEntry);
      expect(useCases.create).toHaveBeenCalledWith('emp-1', createDto);
    });

    it('should reject if employee not assigned to project', async () => {
      const createDto = {
        projectId: 'proj-999',
        date: '2026-04-12',
        hours: 8,
      };

      jest
        .spyOn(useCases, 'create')
        .mockRejectedValue(
          new BadRequestException('Employee not assigned to project'),
        );

      await expect(
        controller.create('emp-1', createDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if scheduled on vacation day', async () => {
      const createDto = {
        projectId: 'proj-1',
        date: '2026-04-15',
        hours: 8,
      };

      jest
        .spyOn(useCases, 'create')
        .mockRejectedValue(
          new ConflictException(
            'Cannot log hours on approved vacation day',
          ),
        );

      await expect(
        controller.create('emp-1', createDto),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject if hours exceed daily limit', async () => {
      const createDto = {
        projectId: 'proj-1',
        date: '2026-04-12',
        hours: 25,
      };

      jest
        .spyOn(useCases, 'create')
        .mockRejectedValue(
          new BadRequestException('Hours exceed daily limit'),
        );

      await expect(
        controller.create('emp-1', createDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update time entry', async () => {
      const updateDto = { hours: 7 };
      const updated = { ...mockTimeEntry, hours: 7 };

      jest.spyOn(useCases, 'update').mockResolvedValue(updated as any);

      const result = await controller.update('te-1', 'emp-1', updateDto);

      expect(result).toEqual(updated);
      expect(useCases.update).toHaveBeenCalledWith('te-1', 'emp-1', updateDto);
    });

    it('should throw if entry not found', async () => {
      jest
        .spyOn(useCases, 'update')
        .mockRejectedValue(new NotFoundException('Time entry not found'));

      await expect(
        controller.update('invalid-id', 'emp-1', { hours: 8 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete time entry', async () => {
      jest.spyOn(useCases, 'delete').mockResolvedValue(undefined);

      await controller.remove('te-1', 'emp-1');

      expect(useCases.delete).toHaveBeenCalledWith('te-1', 'emp-1');
    });

    it('should throw if entry not found', async () => {
      jest
        .spyOn(useCases, 'delete')
        .mockRejectedValue(new NotFoundException('Time entry not found'));

      await expect(controller.remove('invalid-id', 'emp-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getAvailableHours', () => {
    it('should return available hours for date', async () => {
      const availability = {
        availableHours: 5,
        scheduledHours: 3,
        allocatedHours: 0,
        pendingHours: 0,
      };

      jest
        .spyOn(useCases, 'getAvailableHours')
        .mockResolvedValue(availability);

      const result = await controller.getAvailableHours('emp-1', '2026-04-12');

      expect(result).toEqual(availability);
      expect(useCases.getAvailableHours).toHaveBeenCalledWith(
        'emp-1',
        '2026-04-12',
      );
    });
  });

  describe('getProjectReport', () => {
    it('should return project time report', async () => {
      const report = {
        projectId: 'proj-1',
        totalHours: 40,
        entries: [mockTimeEntry],
      };

      jest.spyOn(useCases, 'getProjectReport').mockResolvedValue(report as any);

      const result = await controller.getProjectReport(
        'proj-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(report);
      expect(useCases.getProjectReport).toHaveBeenCalledWith(
        'proj-1',
        '2026-04-01',
        '2026-04-30',
      );
    });
  });

  describe('getEmployeeReport', () => {
    it('should return employee time report', async () => {
      const report = {
        employeeId: 'emp-1',
        totalHours: 160,
        entries: [mockTimeEntry],
      };

      jest
        .spyOn(useCases, 'getEmployeeReport')
        .mockResolvedValue(report as any);

      const result = await controller.getEmployeeReport(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(report);
      expect(useCases.getEmployeeReport).toHaveBeenCalledWith(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );
    });
  });

  describe('getAllEntries', () => {
    it('should return all time entries for date range (admin only)', async () => {
      const entries = [mockTimeEntry];
      jest.spyOn(useCases, 'findByDateRange').mockResolvedValue(entries as any);

      const result = await controller.getAllEntries(
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(entries);
      expect(useCases.findByDateRange).toHaveBeenCalledWith(
        '2026-04-01',
        '2026-04-30',
      );
    });
  });

  describe('getHoursVariance', () => {
    it('should return hours variance report', async () => {
      const variance = {
        month: '2026-04',
        totalAvailableHours: 160,
        totalVacationHours: 8,
        totalLoggedHours: 155,
        employees: [],
      };

      jest
        .spyOn(useCases, 'getHoursVarianceReport')
        .mockResolvedValue(variance as any);

      const result = await controller.getHoursVariance(
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(variance);
      expect(useCases.getHoursVarianceReport).toHaveBeenCalledWith(
        '2026-04-01',
        '2026-04-30',
      );
    });
  });
});

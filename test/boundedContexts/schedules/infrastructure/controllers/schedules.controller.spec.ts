import { Test, TestingModule } from '@nestjs/testing';
import { SchedulesController } from '../../../../../src/boundedContexts/schedules/infrastructure/controllers/schedules.controller';
import { ScheduleUseCases } from '../../../../../src/boundedContexts/schedules/application/use-cases/schedule.use-cases';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('SchedulesController', () => {
  let controller: SchedulesController;
  let useCases: jest.Mocked<ScheduleUseCases>;

  const mockSchedule = {
    id: 'sch-1',
    employeeId: 'emp-1',
    date: new Date('2026-04-12'),
    entryTime: '09:00',
    exitTime: '17:00',
    lunchOutTime: '12:00',
    lunchBackTime: '13:00',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    getTotalWorkedMinutes: () => 480,
    getTotalWorkedHours: () => 8,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SchedulesController],
      providers: [
        {
          provide: ScheduleUseCases,
          useValue: {
            upsert: jest.fn(),
            findByEmployeeAndDateRange: jest.fn(),
            findByDateRange: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<SchedulesController>(SchedulesController);
    useCases = module.get(ScheduleUseCases);
  });

  describe('upsertMySchedule', () => {
    it('should create or update my schedule', async () => {
      const upsertDto = {
        date: '2026-04-12',
        entryTime: '09:00',
        exitTime: '17:00',
        lunchOutTime: '12:00',
        lunchBackTime: '13:00',
      };

      jest.spyOn(useCases, 'upsert').mockResolvedValue(mockSchedule as any);

      const result = await controller.upsertMySchedule('emp-1', upsertDto);

      expect(result).toEqual(mockSchedule);
      expect(useCases.upsert).toHaveBeenCalledWith('emp-1', upsertDto);
    });

    it('should reject schedule on vacation day', async () => {
      const upsertDto = {
        date: '2026-04-15',
        entryTime: '09:00',
        exitTime: '17:00',
      };

      jest
        .spyOn(useCases, 'upsert')
        .mockRejectedValue(
          new BadRequestException('Cannot schedule on vacation day'),
        );

      await expect(
        controller.upsertMySchedule('emp-1', upsertDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('upsertEmployeeSchedule', () => {
    it('should create schedule for employee (admin only)', async () => {
      const upsertDto = {
        date: '2026-04-12',
        entryTime: '09:30',
        exitTime: '17:30',
      };

      jest.spyOn(useCases, 'upsert').mockResolvedValue(mockSchedule as any);

      const result = await controller.upsertEmployeeSchedule(
        'emp-1',
        upsertDto,
      );

      expect(result).toEqual(mockSchedule);
      expect(useCases.upsert).toHaveBeenCalledWith('emp-1', upsertDto);
    });
  });

  describe('getMySchedules', () => {
    it('should return my schedules for date range', async () => {
      const schedules = [mockSchedule];
      jest
        .spyOn(useCases, 'findByEmployeeAndDateRange')
        .mockResolvedValue(schedules as any);

      const result = await controller.getMySchedules(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(schedules);
      expect(useCases.findByEmployeeAndDateRange).toHaveBeenCalledWith(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );
    });

    it('should return empty array if no schedules', async () => {
      jest
        .spyOn(useCases, 'findByEmployeeAndDateRange')
        .mockResolvedValue([]);

      const result = await controller.getMySchedules(
        'emp-1',
        '2026-05-01',
        '2026-05-31',
      );

      expect(result).toEqual([]);
    });
  });

  describe('getEmployeeSchedules', () => {
    it('should return employee schedules (admin/manager only)', async () => {
      const schedules = [mockSchedule];
      jest
        .spyOn(useCases, 'findByEmployeeAndDateRange')
        .mockResolvedValue(schedules as any);

      const result = await controller.getEmployeeSchedules(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(schedules);
      expect(useCases.findByEmployeeAndDateRange).toHaveBeenCalledWith(
        'emp-1',
        '2026-04-01',
        '2026-04-30',
      );
    });

    it('should throw if employee not found', async () => {
      jest
        .spyOn(useCases, 'findByEmployeeAndDateRange')
        .mockRejectedValue(new NotFoundException('Employee not found'));

      await expect(
        controller.getEmployeeSchedules(
          'invalid-id',
          '2026-04-01',
          '2026-04-30',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getAllSchedules', () => {
    it('should return all schedules for date range (admin only)', async () => {
      const schedules = [mockSchedule];
      jest
        .spyOn(useCases, 'findByDateRange')
        .mockResolvedValue(schedules as any);

      const result = await controller.getAllSchedules(
        '2026-04-01',
        '2026-04-30',
      );

      expect(result).toEqual(schedules);
      expect(useCases.findByDateRange).toHaveBeenCalledWith(
        '2026-04-01',
        '2026-04-30',
      );
    });

    it('should return empty array if no schedules', async () => {
      jest.spyOn(useCases, 'findByDateRange').mockResolvedValue([]);

      const result = await controller.getAllSchedules(
        '2026-05-01',
        '2026-05-31',
      );

      expect(result).toEqual([]);
    });
  });
});

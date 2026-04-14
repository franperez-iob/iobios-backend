import { Schedule } from '../../../../../src/boundedContexts/schedules/domain/entities/schedule.entity';

describe('Schedule Entity', () => {
  const createSchedule = (
    overrides: Partial<Schedule> = {},
  ): Schedule => {
    const schedule = new Schedule();
    schedule.id = 'sch-1';
    schedule.employeeId = 'emp-1';
    schedule.date = new Date('2026-04-13');
    schedule.entryTime = '09:00';
    schedule.lunchOutTime = '13:00';
    schedule.lunchBackTime = '14:00';
    schedule.exitTime = '18:00';
    schedule.notes = null;
    schedule.createdAt = new Date();
    schedule.updatedAt = new Date();
    Object.assign(schedule, overrides);
    return schedule;
  };

  describe('getTotalWorkedMinutes', () => {
    it('should calculate full workday with lunch break', () => {
      const schedule = createSchedule();
      // 09:00-18:00 = 540min, lunch 13:00-14:00 = 60min => 480min
      expect(schedule.getTotalWorkedMinutes()).toBe(480);
    });

    it('should calculate workday without lunch break', () => {
      const schedule = createSchedule({
        lunchOutTime: null,
        lunchBackTime: null,
      });
      // 09:00-18:00 = 540min
      expect(schedule.getTotalWorkedMinutes()).toBe(540);
    });

    it('should return 0 when entryTime is null', () => {
      const schedule = createSchedule({ entryTime: null });
      expect(schedule.getTotalWorkedMinutes()).toBe(0);
    });

    it('should return 0 when exitTime is null', () => {
      const schedule = createSchedule({ exitTime: null });
      expect(schedule.getTotalWorkedMinutes()).toBe(0);
    });

    it('should return 0 when both entry and exit are null', () => {
      const schedule = createSchedule({ entryTime: null, exitTime: null });
      expect(schedule.getTotalWorkedMinutes()).toBe(0);
    });

    it('should handle half-day schedule', () => {
      const schedule = createSchedule({
        entryTime: '09:00',
        exitTime: '13:00',
        lunchOutTime: null,
        lunchBackTime: null,
      });
      expect(schedule.getTotalWorkedMinutes()).toBe(240);
    });

    it('should handle short lunch break', () => {
      const schedule = createSchedule({
        lunchOutTime: '13:00',
        lunchBackTime: '13:30',
      });
      // 540 - 30 = 510
      expect(schedule.getTotalWorkedMinutes()).toBe(510);
    });

    it('should handle non-standard hours like 07:30 to 15:45', () => {
      const schedule = createSchedule({
        entryTime: '07:30',
        exitTime: '15:45',
        lunchOutTime: '12:00',
        lunchBackTime: '12:30',
      });
      // 07:30 to 15:45 = 495min, lunch 12:00-12:30 = 30min => 465min
      expect(schedule.getTotalWorkedMinutes()).toBe(465);
    });

    it('should clamp negative result to 0', () => {
      // Edge case: exit before entry (data error)
      const schedule = createSchedule({
        entryTime: '18:00',
        exitTime: '09:00',
        lunchOutTime: null,
        lunchBackTime: null,
      });
      expect(schedule.getTotalWorkedMinutes()).toBe(0);
    });

    it('should handle lunchOutTime set but lunchBackTime null', () => {
      const schedule = createSchedule({
        lunchOutTime: '13:00',
        lunchBackTime: null,
      });
      // Lunch not deducted if incomplete
      expect(schedule.getTotalWorkedMinutes()).toBe(540);
    });

    it('should handle lunchBackTime set but lunchOutTime null', () => {
      const schedule = createSchedule({
        lunchOutTime: null,
        lunchBackTime: '14:00',
      });
      expect(schedule.getTotalWorkedMinutes()).toBe(540);
    });

    it('should handle midnight boundary (entry and exit same time)', () => {
      const schedule = createSchedule({
        entryTime: '09:00',
        exitTime: '09:00',
        lunchOutTime: null,
        lunchBackTime: null,
      });
      expect(schedule.getTotalWorkedMinutes()).toBe(0);
    });
  });

  describe('getTotalWorkedHours', () => {
    it('should convert minutes to rounded hours', () => {
      const schedule = createSchedule();
      // 480 min = 8.00 hours
      expect(schedule.getTotalWorkedHours()).toBe(8);
    });

    it('should round to 2 decimal places', () => {
      const schedule = createSchedule({
        entryTime: '09:00',
        exitTime: '16:20',
        lunchOutTime: null,
        lunchBackTime: null,
      });
      // 440min / 60 = 7.333... => rounded to 7.33
      expect(schedule.getTotalWorkedHours()).toBe(7.33);
    });

    it('should return 0 when no times are set', () => {
      const schedule = createSchedule({ entryTime: null, exitTime: null });
      expect(schedule.getTotalWorkedHours()).toBe(0);
    });

    it('should handle 30 minute intervals correctly', () => {
      const schedule = createSchedule({
        entryTime: '08:00',
        exitTime: '12:30',
        lunchOutTime: null,
        lunchBackTime: null,
      });
      // 270min / 60 = 4.5
      expect(schedule.getTotalWorkedHours()).toBe(4.5);
    });
  });
});

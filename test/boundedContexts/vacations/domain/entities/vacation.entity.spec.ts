import {
  Vacation,
  VacationStatus,
  VacationType,
  DeletionRequestStatus,
} from '../../../../../src/boundedContexts/vacations/domain/entities/vacation.entity';

describe('Vacation Entity', () => {
  const createVacation = (
    overrides: Partial<Vacation> = {},
  ): Vacation => {
    const vacation = new Vacation();
    vacation.id = 'vac-1';
    vacation.employeeId = 'emp-1';
    vacation.startDate = new Date('2026-05-04'); // Monday
    vacation.endDate = new Date('2026-05-08'); // Friday
    vacation.status = VacationStatus.PENDING;
    vacation.type = VacationType.HOLIDAY;
    vacation.approvedById = null;
    vacation.notes = null;
    vacation.adminNotes = null;
    vacation.deletionRequestStatus = DeletionRequestStatus.NONE;
    vacation.deletionRequestNotes = null;
    vacation.deletionApprovedById = null;
    vacation.createdAt = new Date();
    vacation.updatedAt = new Date();
    Object.assign(vacation, overrides);
    return vacation;
  };

  describe('getWorkingDays', () => {
    it('should count weekdays in a Mon-Fri range', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-04'), // Monday
        endDate: new Date('2026-05-08'), // Friday
      });
      expect(vacation.getWorkingDays()).toBe(5);
    });

    it('should exclude weekends', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-04'), // Monday
        endDate: new Date('2026-05-10'), // Sunday
      });
      // Mon-Fri = 5 working days, Sat+Sun = 0
      expect(vacation.getWorkingDays()).toBe(5);
    });

    it('should return 0 for weekend-only vacation', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-09'), // Saturday
        endDate: new Date('2026-05-10'), // Sunday
      });
      expect(vacation.getWorkingDays()).toBe(0);
    });

    it('should count single day (weekday)', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-04'), // Monday
        endDate: new Date('2026-05-04'), // Same day
      });
      expect(vacation.getWorkingDays()).toBe(1);
    });

    it('should return 0 for single day (Saturday)', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-09'), // Saturday
        endDate: new Date('2026-05-09'),
      });
      expect(vacation.getWorkingDays()).toBe(0);
    });

    it('should return 0 for single day (Sunday)', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-10'), // Sunday
        endDate: new Date('2026-05-10'),
      });
      expect(vacation.getWorkingDays()).toBe(0);
    });

    it('should handle two-week vacation correctly', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-04'), // Monday
        endDate: new Date('2026-05-15'), // Friday (next week)
      });
      // 10 weekdays
      expect(vacation.getWorkingDays()).toBe(10);
    });

    it('should handle vacation starting on Saturday', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-09'), // Saturday
        endDate: new Date('2026-05-13'), // Wednesday
      });
      // Sat, Sun = 0; Mon, Tue, Wed = 3
      expect(vacation.getWorkingDays()).toBe(3);
    });

    it('should handle vacation ending on Saturday', () => {
      const vacation = createVacation({
        startDate: new Date('2026-05-07'), // Thursday
        endDate: new Date('2026-05-09'), // Saturday
      });
      // Thu, Fri = 2; Sat = 0
      expect(vacation.getWorkingDays()).toBe(2);
    });

    it('should handle month boundary', () => {
      const vacation = createVacation({
        startDate: new Date('2026-04-30'), // Thursday
        endDate: new Date('2026-05-01'), // Friday
      });
      expect(vacation.getWorkingDays()).toBe(2);
    });
  });

  describe('DeletionRequestStatus default', () => {
    it('should default to NONE', () => {
      const vacation = new Vacation();
      expect(vacation.deletionRequestStatus).toBe(DeletionRequestStatus.NONE);
    });
  });

  describe('enums', () => {
    it('VacationStatus should have correct values', () => {
      expect(VacationStatus.PENDING).toBe('PENDING');
      expect(VacationStatus.APPROVED).toBe('APPROVED');
      expect(VacationStatus.REJECTED).toBe('REJECTED');
    });

    it('VacationType should have correct values', () => {
      expect(VacationType.HOLIDAY).toBe('HOLIDAY');
      expect(VacationType.LEAVE).toBe('LEAVE');
    });

    it('DeletionRequestStatus should have correct values', () => {
      expect(DeletionRequestStatus.NONE).toBe('NONE');
      expect(DeletionRequestStatus.PENDING).toBe('PENDING');
      expect(DeletionRequestStatus.APPROVED).toBe('APPROVED');
      expect(DeletionRequestStatus.REJECTED).toBe('REJECTED');
    });
  });
});

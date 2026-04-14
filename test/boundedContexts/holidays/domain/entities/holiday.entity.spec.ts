import {
  PublicHoliday,
  HolidaySwapRequest,
  SwapRequestStatus,
} from '../../../../../src/boundedContexts/holidays/domain/entities/holiday.entity';

describe('PublicHoliday Entity', () => {
  const createHoliday = (overrides: Partial<PublicHoliday> = {}): PublicHoliday => {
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

  it('should create a valid PublicHoliday instance', () => {
    const h = createHoliday();
    expect(h.id).toBe('holiday-1');
    expect(h.name).toBe('Año Nuevo');
    expect(h.year).toBe(2026);
    expect(h.description).toBeNull();
  });

  it('should hold optional description', () => {
    const h = createHoliday({ description: 'Primer día del año' });
    expect(h.description).toBe('Primer día del año');
  });

  it('should store date as a Date object', () => {
    const h = createHoliday({ date: new Date('2026-05-01') });
    expect(h.date).toBeInstanceOf(Date);
    expect(h.date.toISOString().startsWith('2026-05-01')).toBe(true);
  });

  it('should keep year property consistent with date', () => {
    const h = createHoliday({ date: new Date('2026-10-12'), year: 2026 });
    expect(h.year).toBe(h.date.getFullYear());
  });
});

describe('HolidaySwapRequest Entity', () => {
  const createSwap = (overrides: Partial<HolidaySwapRequest> = {}): HolidaySwapRequest => {
    const r = new HolidaySwapRequest();
    r.id = 'swap-1';
    r.employeeId = 'emp-1';
    r.publicHolidayId = 'holiday-1';
    r.replacementDate = new Date('2026-01-02');
    r.reason = 'Viaje';
    r.status = SwapRequestStatus.PENDING;
    r.reviewedById = null;
    r.reviewNotes = null;
    r.createdAt = new Date();
    r.updatedAt = new Date();
    Object.assign(r, overrides);
    return r;
  };

  it('should create a valid HolidaySwapRequest in PENDING status', () => {
    const r = createSwap();
    expect(r.status).toBe(SwapRequestStatus.PENDING);
    expect(r.reviewedById).toBeNull();
    expect(r.reviewNotes).toBeNull();
  });

  it('should support APPROVED status', () => {
    const r = createSwap({
      status: SwapRequestStatus.APPROVED,
      reviewedById: 'manager-1',
      reviewNotes: 'OK',
    });
    expect(r.status).toBe(SwapRequestStatus.APPROVED);
    expect(r.reviewedById).toBe('manager-1');
  });

  it('should support REJECTED status', () => {
    const r = createSwap({
      status: SwapRequestStatus.REJECTED,
      reviewedById: 'manager-1',
      reviewNotes: 'No disponible',
    });
    expect(r.status).toBe(SwapRequestStatus.REJECTED);
    expect(r.reviewNotes).toBe('No disponible');
  });

  it('should hold optional reason', () => {
    const r = createSwap({ reason: null });
    expect(r.reason).toBeNull();
  });

  it('should store replacementDate as a Date object', () => {
    const r = createSwap({ replacementDate: new Date('2026-03-15') });
    expect(r.replacementDate).toBeInstanceOf(Date);
  });
});

describe('SwapRequestStatus enum', () => {
  it('should have PENDING, APPROVED, REJECTED values', () => {
    expect(SwapRequestStatus.PENDING).toBe('PENDING');
    expect(SwapRequestStatus.APPROVED).toBe('APPROVED');
    expect(SwapRequestStatus.REJECTED).toBe('REJECTED');
  });
});

export class PublicHoliday {
  id: string;
  name: string;
  date: Date;
  year: number;
  description: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export enum SwapRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class HolidaySwapRequest {
  id: string;
  employeeId: string;
  publicHolidayId: string;
  /** The day that replaces the official holiday for this employee */
  replacementDate: Date;
  reason: string | null;
  status: SwapRequestStatus;
  reviewedById: string | null;
  reviewNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

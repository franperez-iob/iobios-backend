export enum VacationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum VacationType {
  HOLIDAY = 'HOLIDAY',
  LEAVE = 'LEAVE',
}

export enum DeletionRequestStatus {
  NONE = 'NONE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class Vacation {
  id: string;
  employeeId: string;
  startDate: Date;
  endDate: Date;
  status: VacationStatus;
  type: VacationType;
  approvedById: string | null;
  notes: string | null;
  adminNotes: string | null;
  deletionRequestStatus: DeletionRequestStatus = DeletionRequestStatus.NONE;
  deletionRequestNotes: string | null;
  deletionApprovedById: string | null;
  createdAt: Date;
  updatedAt: Date;

  getWorkingDays(): number {
    let count = 0;
    const current = new Date(this.startDate);
    while (current <= this.endDate) {
      const day = current.getDay();
      if (day !== 0 && day !== 6) count++;
      current.setDate(current.getDate() + 1);
    }
    return count;
  }
}

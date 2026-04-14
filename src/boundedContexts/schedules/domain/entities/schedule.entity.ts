export class Schedule {
  id: string;
  employeeId: string;
  date: Date;
  entryTime: string | null;
  lunchOutTime: string | null;
  lunchBackTime: string | null;
  exitTime: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;

  getTotalWorkedMinutes(): number {
    if (!this.entryTime || !this.exitTime) return 0;
    const [eH, eM] = this.entryTime.split(':').map(Number);
    const [xH, xM] = this.exitTime.split(':').map(Number);
    let total = xH * 60 + xM - (eH * 60 + eM);
    if (this.lunchOutTime && this.lunchBackTime) {
      const [loH, loM] = this.lunchOutTime.split(':').map(Number);
      const [lbH, lbM] = this.lunchBackTime.split(':').map(Number);
      total -= lbH * 60 + lbM - (loH * 60 + loM);
    }
    return Math.max(0, total);
  }

  getTotalWorkedHours(): number {
    return Math.round((this.getTotalWorkedMinutes() / 60) * 100) / 100;
  }
}

export class HoursVarianceDto {
  employeeId: string;
  employeeName: string;
  month: string; // yyyy-MM format
  availableHours: number; // Total working hours based on schedule
  vacationHours: number; // Hours lost to approved vacations
  loggedHours: number; // Actual hours worked
  status: 'MATCH' | 'EXCESS' | 'DEFICIT'; // Status indicator
}

export class HoursVarianceReportDto {
  month: string;
  totalAvailableHours: number;
  totalVacationHours: number;
  totalLoggedHours: number;
  employees: HoursVarianceDto[];
}

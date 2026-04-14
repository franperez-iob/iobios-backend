export class TimeEntry {
  id: string;
  employeeId: string;
  projectId: string;
  date: Date;
  hours: number;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

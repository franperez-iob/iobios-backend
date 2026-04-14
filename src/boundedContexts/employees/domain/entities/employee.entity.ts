export enum EmployeeRole {
  ADMIN = 'ADMIN',
  EMPLOYEE = 'EMPLOYEE',
}

export class Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string | null;
  role: EmployeeRole;
  isManager: boolean;
  department: string;
  position: string;
  managerId: string | null;
  isActive: boolean;
  vacationDaysUsed: number;
  vacationDaysYear: number;
  createdAt: Date;
  updatedAt: Date;

  get fullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }
}

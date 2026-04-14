import { ApiProperty } from '@nestjs/swagger';
import { EmployeeRole } from '../../domain/entities/employee.entity';

export enum EmployeeTodayStatus {
  WORKING = 'WORKING',
  ABSENT = 'ABSENT',
  INACTIVE = 'INACTIVE',
}

export class EmployeeWithStatusDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  email: string;

  @ApiProperty({ enum: EmployeeRole })
  role: EmployeeRole;

  @ApiProperty()
  isManager: boolean;

  @ApiProperty()
  department: string | null;

  @ApiProperty()
  position: string | null;

  @ApiProperty()
  managerId: string | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  fullName: string;

  @ApiProperty({ enum: EmployeeTodayStatus })
  todayStatus: EmployeeTodayStatus;

  @ApiProperty({ description: 'Display label for today status' })
  statusLabel: string;

  @ApiProperty({
    description: 'Icon representation of status (emoji or icon name)',
  })
  statusIcon: string;
}

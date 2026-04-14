import { SetMetadata } from '@nestjs/common';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';
import { ROLES_KEY, ALLOW_MANAGER_KEY } from './roles.guard';

export const Roles = (...roles: EmployeeRole[]) =>
  SetMetadata(ROLES_KEY, roles);
export const AllowManager = () => SetMetadata(ALLOW_MANAGER_KEY, true);

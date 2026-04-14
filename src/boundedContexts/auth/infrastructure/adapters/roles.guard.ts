import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

export const ROLES_KEY = 'roles';
export const ALLOW_MANAGER_KEY = 'allowManager';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<EmployeeRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    const allowManager = this.reflector.getAllAndOverride<boolean>(
      ALLOW_MANAGER_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles && !allowManager) return true;
    const { user } = context.switchToHttp().getRequest();
    const roleAllowed = requiredRoles && requiredRoles.includes(user.role);
    const managerAllowed = allowManager && user.isManager;
    return roleAllowed || managerAllowed;
  }
}

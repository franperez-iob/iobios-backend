import { Injectable } from '@nestjs/common';
import { Employee } from '../entities/employee.entity';
import { EmployeeRole as EmployeeRoleEnum } from '../entities/employee.entity';

/**
 * Employee Visibility Service
 * Domain Service: Encapsulates complex business logic for employee visibility.
 * This logic belongs to the domain, not to the application/use-case layer.
 * 
 * Rules:
 * - ADMIN: can view all employees
 * - MANAGER: can view self, direct reports, manager, project colleagues
 * - EMPLOYEE: can view self, manager, project colleagues only
 */
@Injectable()
export class EmployeeVisibilityService {
  /**
   * Determine which employees an employee can view based on their role and relationships
   */
  getVisibleEmployees(
    requester: Employee,
    allEmployees: Employee[],
    colleagues: Employee[] = [],
  ): Employee[] {
    const visibleIds = new Set<string>();

    // Rule 1: Always see self
    visibleIds.add(requester.id);

    // Rule 2: Admin sees everyone
    if (requester.role === EmployeeRoleEnum.ADMIN) {
      return allEmployees;
    }

    // Rule 3: See your manager
    if (requester.managerId) {
      visibleIds.add(requester.managerId);
    }

    // Rule 4: If you're a manager, see your direct reports
    if (requester.isManager) {
      const directReports = allEmployees.filter(e => e.managerId === requester.id);
      directReports.forEach(r => visibleIds.add(r.id));
    }

    // Rule 5: See project colleagues
    colleagues.forEach(c => visibleIds.add(c.id));

    return allEmployees.filter(e => visibleIds.has(e.id));
  }

  /**
   * Determine if requester can view a specific employee
   */
  canViewEmployee(
    requester: Employee,
    target: Employee,
    colleagues: Employee[] = [],
  ): boolean {
    const visible = this.getVisibleEmployees(requester, [target], colleagues);
    return visible.some(e => e.id === target.id);
  }

  /**
   * Determine if requester can manage (edit/delete) an employee
   * Only admins and the employee's own manager can manage
   */
  canManageEmployee(requester: Employee, target: Employee): boolean {
    if (requester.role === EmployeeRoleEnum.ADMIN) {
      return true;
    }
    return requester.isManager && target.managerId === requester.id;
  }

  /**
   * Validate if an employee can be assigned a specific role
   */
  canAssignRole(requester: Employee, targetRole: EmployeeRoleEnum): boolean {
    // Only admins can assign roles, and they can't assign admin role to just anyone
    if (requester.role !== EmployeeRoleEnum.ADMIN) {
      return false;
    }
    // Could add more rules here, e.g., admin role requires special approval
    return true;
  }
}

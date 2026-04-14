import { EmployeeVisibilityService } from '../../../../../src/boundedContexts/employees/domain/services/employee-visibility.service';
import { Employee, EmployeeRole as EmployeeRoleEnum } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';

describe('EmployeeVisibilityService', () => {
  let service: EmployeeVisibilityService;

  const createMockEmployee = (
    id: string,
    name: string,
    role: EmployeeRoleEnum = EmployeeRoleEnum.EMPLOYEE,
    isManager = false,
    managerId: string | null = null,
  ): Employee => ({
    id,
    firstName: name.split(' ')[0],
    lastName: name.split(' ')[1] || 'Test',
    email: `${name.replace(' ', '.').toLowerCase()}@example.com`,
    password: 'hashed',
    role,
    isManager,
    managerId,
    department: 'Engineering',
    position: 'Developer',
    isActive: true,
    vacationDaysUsed: 0,
    vacationDaysYear: 20,
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName(): string {
      return `${this.firstName} ${this.lastName}`;
    },
  });

  beforeEach(() => {
    service = new EmployeeVisibilityService();
  });

  describe('getVisibleEmployees', () => {
    it('should always include the requester in visible employees', () => {
      const admin = createMockEmployee('admin-1', 'Admin User', EmployeeRoleEnum.ADMIN);
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const employee2 = createMockEmployee('emp-2', 'Employee Two');

      const visible = service.getVisibleEmployees(employee1, [admin, employee1, employee2]);

      expect(visible.some(e => e.id === 'emp-1')).toBe(true);
    });

    it('should return all employees when requester is admin', () => {
      const admin = createMockEmployee('admin-1', 'Admin User', EmployeeRoleEnum.ADMIN);
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const employee2 = createMockEmployee('emp-2', 'Employee Two');

      const visible = service.getVisibleEmployees(admin, [admin, employee1, employee2]);

      expect(visible).toHaveLength(3);
      expect(visible).toEqual([admin, employee1, employee2]);
    });

    it('should include employee manager in visible list', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const employee = createMockEmployee('emp-1', 'Employee One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');

      const visible = service.getVisibleEmployees(employee, [manager, employee]);

      expect(visible.map(e => e.id)).toContain('manager-1');
    });

    it('should include manager direct reports when requester is manager', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const report1 = createMockEmployee('emp-1', 'Report One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');
      const report2 = createMockEmployee('emp-2', 'Report Two', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');
      const other = createMockEmployee('emp-3', 'Other Employee');

      const visible = service.getVisibleEmployees(manager, [manager, report1, report2, other]);

      expect(visible.map(e => e.id)).toContain('emp-1');
      expect(visible.map(e => e.id)).toContain('emp-2');
      expect(visible.map(e => e.id)).not.toContain('emp-3');
    });

    it('should include colleagues when provided', () => {
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const employee2 = createMockEmployee('emp-2', 'Employee Two');
      const colleague = createMockEmployee('emp-3', 'Colleague');

      const visible = service.getVisibleEmployees(employee1, [employee1, employee2, colleague], [colleague]);

      expect(visible.map(e => e.id)).toContain('emp-3');
    });

    it('should not include unrelated employees for regular employee', () => {
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const employee2 = createMockEmployee('emp-2', 'Employee Two');
      const employee3 = createMockEmployee('emp-3', 'Employee Three');

      const visible = service.getVisibleEmployees(employee1, [employee1, employee2, employee3]);

      expect(visible).toHaveLength(1);
      expect(visible[0].id).toBe('emp-1');
    });

    it('should handle empty colleagues array gracefully', () => {
      const employee = createMockEmployee('emp-1', 'Employee One');

      const visible = service.getVisibleEmployees(employee, [employee], []);

      expect(visible).toHaveLength(1);
      expect(visible[0].id).toBe('emp-1');
    });

    it('should combine manager, direct reports and colleagues correctly', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const report = createMockEmployee('emp-1', 'Report One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');
      const colleague = createMockEmployee('emp-2', 'Colleague');

      const visible = service.getVisibleEmployees(manager, [manager, report, colleague], [colleague]);

      const visibleIds = visible.map(e => e.id);
      expect(visibleIds).toContain('manager-1');
      expect(visibleIds).toContain('emp-1');
      expect(visibleIds).toContain('emp-2');
    });
  });

  describe('canViewEmployee', () => {
    it('admin can view any employee', () => {
      const admin = createMockEmployee('admin-1', 'Admin User', EmployeeRoleEnum.ADMIN);
      const target = createMockEmployee('emp-1', 'Employee One');

      expect(service.canViewEmployee(admin, target)).toBe(true);
    });

    it('employee can view themselves', () => {
      const employee = createMockEmployee('emp-1', 'Employee One');

      expect(service.canViewEmployee(employee, employee)).toBe(true);
    });

    it('employee can view their manager', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const employee = createMockEmployee('emp-1', 'Employee One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');

      expect(service.canViewEmployee(employee, manager)).toBe(true);
    });

    it('manager can view their direct reports', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const report = createMockEmployee('emp-1', 'Report One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');

      expect(service.canViewEmployee(manager, report)).toBe(true);
    });

    it('employee cannot view unrelated employees', () => {
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const employee2 = createMockEmployee('emp-2', 'Employee Two');

      expect(service.canViewEmployee(employee1, employee2)).toBe(false);
    });

    it('employee can view colleagues', () => {
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const colleague = createMockEmployee('emp-2', 'Colleague');

      expect(service.canViewEmployee(employee1, colleague, [colleague])).toBe(true);
    });
  });

  describe('canManageEmployee', () => {
    it('admin can manage any employee', () => {
      const admin = createMockEmployee('admin-1', 'Admin User', EmployeeRoleEnum.ADMIN);
      const target = createMockEmployee('emp-1', 'Employee One');

      expect(service.canManageEmployee(admin, target)).toBe(true);
    });

    it('manager can manage their direct reports', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const report = createMockEmployee('emp-1', 'Report One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-1');

      expect(service.canManageEmployee(manager, report)).toBe(true);
    });

    it('manager cannot manage employees of other managers', () => {
      const manager1 = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);
      const report2 = createMockEmployee('emp-1', 'Report One', EmployeeRoleEnum.EMPLOYEE, false, 'manager-2');

      expect(service.canManageEmployee(manager1, report2)).toBe(false);
    });

    it('employee cannot manage other employees', () => {
      const employee1 = createMockEmployee('emp-1', 'Employee One');
      const employee2 = createMockEmployee('emp-2', 'Employee Two');

      expect(service.canManageEmployee(employee1, employee2)).toBe(false);
    });

    it('manager cannot manage themselves unless explicitly set', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);

      expect(service.canManageEmployee(manager, manager)).toBe(false);
    });
  });

  describe('canAssignRole', () => {
    it('admin can assign roles', () => {
      const admin = createMockEmployee('admin-1', 'Admin User', EmployeeRoleEnum.ADMIN);

      expect(service.canAssignRole(admin, EmployeeRoleEnum.EMPLOYEE)).toBe(true);
      expect(service.canAssignRole(admin, EmployeeRoleEnum.ADMIN)).toBe(true);
    });

    it('manager cannot assign roles', () => {
      const manager = createMockEmployee('manager-1', 'Manager One', EmployeeRoleEnum.EMPLOYEE, true);

      expect(service.canAssignRole(manager, EmployeeRoleEnum.EMPLOYEE)).toBe(false);
      expect(service.canAssignRole(manager, EmployeeRoleEnum.ADMIN)).toBe(false);
    });

    it('employee cannot assign roles', () => {
      const employee = createMockEmployee('emp-1', 'Employee One');

      expect(service.canAssignRole(employee, EmployeeRoleEnum.EMPLOYEE)).toBe(false);
    });
  });
});

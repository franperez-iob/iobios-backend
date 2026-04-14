import { EmployeeRole, RoleType } from '../../../../../src/boundedContexts/employees/domain/value-objects/employee-role.vo';

describe('EmployeeRole Value Object', () => {
  describe('create', () => {
    it('should create role with valid string types', () => {
      const adminRole = EmployeeRole.create('ADMIN');
      const managerRole = EmployeeRole.create('MANAGER');
      const employeeRole = EmployeeRole.create('EMPLOYEE');

      expect(adminRole).toBeDefined();
      expect(managerRole).toBeDefined();
      expect(employeeRole).toBeDefined();
    });

    it('should throw error for invalid role', () => {
      expect(() => EmployeeRole.create('INVALID_ROLE')).toThrow(
        'Invalid role: INVALID_ROLE',
      );
    });

    it('should throw error for null or undefined', () => {
      expect(() => EmployeeRole.create(null as any)).toThrow();
      expect(() => EmployeeRole.create(undefined as any)).toThrow();
    });

    it('should throw error for empty string', () => {
      expect(() => EmployeeRole.create('')).toThrow();
    });
  });

  describe('factory methods', () => {
    it('should create admin role with static method', () => {
      const role = EmployeeRole.admin();
      expect(role.isAdmin()).toBe(true);
      expect(role.isManager()).toBe(false);
      expect(role.isEmployee()).toBe(false);
    });

    it('should create manager role with static method', () => {
      const role = EmployeeRole.manager();
      expect(role.isManager()).toBe(true);
      expect(role.isAdmin()).toBe(false);
      expect(role.isEmployee()).toBe(false);
    });

    it('should create employee role with static method', () => {
      const role = EmployeeRole.employee();
      expect(role.isEmployee()).toBe(true);
      expect(role.isAdmin()).toBe(false);
      expect(role.isManager()).toBe(false);
    });
  });

  describe('role type checks', () => {
    it('isAdmin should return true only for admin role', () => {
      expect(EmployeeRole.admin().isAdmin()).toBe(true);
      expect(EmployeeRole.manager().isAdmin()).toBe(false);
      expect(EmployeeRole.employee().isAdmin()).toBe(false);
    });

    it('isManager should return true only for manager role', () => {
      expect(EmployeeRole.manager().isManager()).toBe(true);
      expect(EmployeeRole.admin().isManager()).toBe(false);
      expect(EmployeeRole.employee().isManager()).toBe(false);
    });

    it('isEmployee should return true only for employee role', () => {
      expect(EmployeeRole.employee().isEmployee()).toBe(true);
      expect(EmployeeRole.admin().isEmployee()).toBe(false);
      expect(EmployeeRole.manager().isEmployee()).toBe(false);
    });
  });

  describe('hasPrivileges', () => {
    it('should return true when admin checks against employee', () => {
      const adminRole = EmployeeRole.admin();
      const employeeRole = EmployeeRole.employee();
      expect(adminRole.hasPrivileges(employeeRole)).toBe(true);
    });

    it('should return true when admin checks against manager', () => {
      const adminRole = EmployeeRole.admin();
      const managerRole = EmployeeRole.manager();
      expect(adminRole.hasPrivileges(managerRole)).toBe(true);
    });

    it('should return true when admin checks against admin (equal)', () => {
      const adminRole = EmployeeRole.admin();
      const otherAdmin = EmployeeRole.admin();
      expect(adminRole.hasPrivileges(otherAdmin)).toBe(true);
    });

    it('should return false when manager checks against admin', () => {
      const managerRole = EmployeeRole.manager();
      const adminRole = EmployeeRole.admin();
      expect(managerRole.hasPrivileges(adminRole)).toBe(false);
    });

    it('should return true when manager checks against employee', () => {
      const managerRole = EmployeeRole.manager();
      const employeeRole = EmployeeRole.employee();
      expect(managerRole.hasPrivileges(employeeRole)).toBe(true);
    });

    it('should return true when manager checks against manager (equal)', () => {
      const manager1 = EmployeeRole.manager();
      const manager2 = EmployeeRole.manager();
      expect(manager1.hasPrivileges(manager2)).toBe(true);
    });

    it('should return false when employee checks against manager', () => {
      const employeeRole = EmployeeRole.employee();
      const managerRole = EmployeeRole.manager();
      expect(employeeRole.hasPrivileges(managerRole)).toBe(false);
    });

    it('should return false when employee checks against admin', () => {
      const employeeRole = EmployeeRole.employee();
      const adminRole = EmployeeRole.admin();
      expect(employeeRole.hasPrivileges(adminRole)).toBe(false);
    });

    it('should return true when employee checks against employee (equal)', () => {
      const emp1 = EmployeeRole.employee();
      const emp2 = EmployeeRole.employee();
      expect(emp1.hasPrivileges(emp2)).toBe(true);
    });
  });

  describe('equals', () => {
    it('should return true for equal roles', () => {
      const role1 = EmployeeRole.admin();
      const role2 = EmployeeRole.create('ADMIN');
      expect(role1.equals(role2)).toBe(true);
    });

    it('should return false for different roles', () => {
      const adminRole = EmployeeRole.admin();
      const employeeRole = EmployeeRole.employee();
      expect(adminRole.equals(employeeRole)).toBe(false);
    });

    it('should return true for manager roles', () => {
      const manager1 = EmployeeRole.manager();
      const manager2 = EmployeeRole.create('MANAGER');
      expect(manager1.equals(manager2)).toBe(true);
    });
  });

  describe('get', () => {
    it('should return the role type value', () => {
      expect(EmployeeRole.admin().get()).toBe(RoleType.ADMIN);
      expect(EmployeeRole.manager().get()).toBe(RoleType.MANAGER);
      expect(EmployeeRole.employee().get()).toBe(RoleType.EMPLOYEE);
    });
  });

  describe('toString', () => {
    it('should return string representation of role', () => {
      expect(EmployeeRole.admin().toString()).toBe('ADMIN');
      expect(EmployeeRole.manager().toString()).toBe('MANAGER');
      expect(EmployeeRole.employee().toString()).toBe('EMPLOYEE');
    });
  });
});

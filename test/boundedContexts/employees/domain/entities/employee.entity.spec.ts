import { Employee, EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';

describe('Employee Entity', () => {
  const createEmployee = (overrides: Partial<Employee> = {}): Employee => {
    const emp = new Employee();
    emp.id = 'emp-1';
    emp.firstName = 'John';
    emp.lastName = 'Doe';
    emp.email = 'john@example.com';
    emp.password = 'hashed';
    emp.role = EmployeeRole.EMPLOYEE;
    emp.isManager = false;
    emp.managerId = null;
    emp.department = 'Engineering';
    emp.position = 'Developer';
    emp.isActive = true;
    emp.vacationDaysUsed = 0;
    emp.vacationDaysYear = 2026;
    emp.createdAt = new Date();
    emp.updatedAt = new Date();
    Object.assign(emp, overrides);
    return emp;
  };

  describe('fullName', () => {
    it('should concatenate firstName and lastName', () => {
      const emp = createEmployee({ firstName: 'Jane', lastName: 'Smith' });
      expect(emp.fullName).toBe('Jane Smith');
    });

    it('should handle single-word names', () => {
      const emp = createEmployee({ firstName: 'A', lastName: 'B' });
      expect(emp.fullName).toBe('A B');
    });

    it('should handle special characters', () => {
      const emp = createEmployee({ firstName: "María", lastName: "García-López" });
      expect(emp.fullName).toBe("María García-López");
    });
  });

  describe('EmployeeRole enum', () => {
    it('should have ADMIN value', () => {
      expect(EmployeeRole.ADMIN).toBe('ADMIN');
    });

    it('should have EMPLOYEE value', () => {
      expect(EmployeeRole.EMPLOYEE).toBe('EMPLOYEE');
    });
  });
});

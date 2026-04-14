/**
 * EmployeeRole Value Object
 * Encapsulates valid employee roles and role hierarchy.
 * Implements comparison and validation logic.
 */
export enum RoleType {
  EMPLOYEE = 'EMPLOYEE',
  MANAGER = 'MANAGER',
  ADMIN = 'ADMIN',
}

export class EmployeeRole {
  private readonly value: RoleType;

  private constructor(value: RoleType) {
    this.value = value;
  }

  static create(value: string): EmployeeRole {
    if (!Object.values(RoleType).includes(value as RoleType)) {
      throw new Error(`Invalid role: ${value}`);
    }
    return new EmployeeRole(value as RoleType);
  }

  static employee(): EmployeeRole {
    return new EmployeeRole(RoleType.EMPLOYEE);
  }

  static manager(): EmployeeRole {
    return new EmployeeRole(RoleType.MANAGER);
  }

  static admin(): EmployeeRole {
    return new EmployeeRole(RoleType.ADMIN);
  }

  isAdmin(): boolean {
    return this.value === RoleType.ADMIN;
  }

  isManager(): boolean {
    return this.value === RoleType.MANAGER;
  }

  isEmployee(): boolean {
    return this.value === RoleType.EMPLOYEE;
  }

  /**
   * Check if this role has higher or equal privileges than another role
   */
  hasPrivileges(other: EmployeeRole): boolean {
    const roleHierarchy = {
      [RoleType.ADMIN]: 3,
      [RoleType.MANAGER]: 2,
      [RoleType.EMPLOYEE]: 1,
    };
    return roleHierarchy[this.value] >= roleHierarchy[other.value];
  }

  equals(other: EmployeeRole): boolean {
    return this.value === other.value;
  }

  get(): RoleType {
    return this.value;
  }

  toString(): string {
    return this.value;
  }
}

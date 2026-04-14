import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { IAuthenticationStrategy, AuthStrategyType } from '../../domain/ports/authentication-strategy.port';
import { Employee } from '../../../employees/domain/entities/employee.entity';
import { LoginDto } from '../../application/dtos/auth.dto';
import { IEmployeePersistencePort, EMPLOYEE_PERSISTENCE_PORT } from '../../../employees/domain/ports/employee.persistence.port';

/**
 * Password Authentication Strategy Adapter
 * Implements traditional email/password authentication.
 * Validates credentials against bcrypt-hashed password in database.
 */
@Injectable()
export class PasswordAuthStrategy implements IAuthenticationStrategy {
  constructor(
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
  ) {}

  async authenticate(loginDto: LoginDto): Promise<Employee> {
    const { email, password } = loginDto;

    const employee = await this.employeeRepo.findByEmail(email);
    
    if (!employee || !employee.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!employee.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, employee.password);
    
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return employee;
  }

  supports(type: AuthStrategyType | string): boolean {
    return type === AuthStrategyType.PASSWORD || type === 'password';
  }

  getName(): string {
    return 'Password Authentication';
  }
}

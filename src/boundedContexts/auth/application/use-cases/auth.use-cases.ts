import { Inject, Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IEmployeePersistencePort, EMPLOYEE_PERSISTENCE_PORT } from '../../../employees/domain/ports/employee.persistence.port';
import { IAuthenticationStrategy, AuthStrategyType, AUTHENTICATION_STRATEGY } from '../../domain/ports/authentication-strategy.port';
import { LoginDto } from '../dtos/auth.dto';

/**
 * Auth Use Cases
 * Orchestrates authentication using pluggable strategies.
 * JWT generation is decoupled from authentication method.
 *
 * Supports:
 * - Password-based authentication
 * - Google SSO (future)
 * - OAuth2 (future)
 */
@Injectable()
export class AuthUseCases {
  constructor(
    @Inject(AUTHENTICATION_STRATEGY)
    private readonly authStrategies: IAuthenticationStrategy[],
    private readonly jwtService: JwtService,
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
  ) {}

  /**
   * Authenticate user using specified strategy and generate JWT
   * @param strategyType The authentication strategy to use (password, google, etc)
   * @param credentials Strategy-specific credentials
   * @returns JWT token and user profile
   */
  async authenticate(strategyType: AuthStrategyType | string, credentials: any) {
    const strategy = this.authStrategies.find(s => s.supports(strategyType));
    
    if (!strategy) {
      throw new BadRequestException(
        `Authentication strategy '${strategyType}' not found. Available: ${this.authStrategies.map(s => s.getName()).join(', ')}`
      );
    }

    try {
      // ✅ Step 1: Authenticate using strategy
      const employee = await strategy.authenticate(credentials);

      // ✅ Step 2: Generate JWT (same for all strategies)
      const payload = {
        sub: employee.id,
        email: employee.email,
        role: employee.role,
        isManager: employee.isManager,
      };

      return {
        accessToken: this.jwtService.sign(payload),
        employee: this.mapEmployeeProfile(employee),
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new BadRequestException(`Authentication failed: ${message}`);
    }
  }

  /**
   * Convenience method for password login (most common)
   */
  async login(dto: LoginDto) {
    return this.authenticate(AuthStrategyType.PASSWORD, dto);
  }

  /**
   * Generate JWT for an already-authenticated employee (e.g. after Google OAuth callback)
   */
  async loginWithEmployee(employee: any) {
    const payload = {
      sub: employee.id,
      email: employee.email,
      role: employee.role,
      isManager: employee.isManager,
    };
    const { password: _pw, ...profile } = employee;
    return {
      accessToken: this.jwtService.sign(payload),
      employee: profile,
    };
  }

  /**
   * Get authenticated user profile
   */
  async getProfile(id: string) {
    const employee = await this.employeeRepo.findById(id);
    if (!employee) throw new UnauthorizedException();
    return this.mapEmployeeProfile(employee);
  }

  /**
   * Map employee entity to safe profile DTO (excludes password)
   */
  private mapEmployeeProfile(employee: any) {
    const { password, ...profile } = employee;
    return profile;
  }
}

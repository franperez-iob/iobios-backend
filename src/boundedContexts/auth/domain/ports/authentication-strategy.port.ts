import { Employee } from '../../../employees/domain/entities/employee.entity';

/**
 * Port: Authentication Strategy
 * Defines the contract for different authentication methods.
 * Implementations can be password-based, OAuth2, SAML, etc.
 *
 * This makes auth extensible for multiple strategies (password, Google SSO, etc)
 * without changing core logic.
 */

export enum AuthStrategyType {
  PASSWORD = 'password',
  GOOGLE = 'google',
  OAUTH2 = 'oauth2',
}

export interface IAuthenticationStrategy {
  /**
   * Authenticate a user based on strategy-specific credentials
   * @param credentials Strategy-specific credentials (LoginDto, GoogleToken, etc)
   * @returns Authenticated Employee from employees BC
   */
  authenticate(credentials: any): Promise<Employee>;

  /**
   * Check if this strategy supports the given type
   */
  supports(type: AuthStrategyType | string): boolean;

  /**
   * Get strategy name for logging/debugging
   */
  getName(): string;
}

export const AUTHENTICATION_STRATEGY = 'AUTHENTICATION_STRATEGY';

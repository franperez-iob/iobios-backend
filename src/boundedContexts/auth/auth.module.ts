import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './infrastructure/controllers/auth.controller';
import { AuthUseCases } from './application/use-cases/auth.use-cases';
import { JwtStrategy } from './infrastructure/adapters/jwt.strategy';
import { PasswordAuthStrategy } from './infrastructure/adapters/password-auth.strategy';
import { GooglePassportStrategy } from './infrastructure/adapters/google-passport.strategy';
import { EmployeesModule } from '../employees/employees.module';
import { AUTHENTICATION_STRATEGY } from './domain/ports/authentication-strategy.port';

/**
 * Auth Bounded Context Module
 * 
 * Handles authentication using pluggable strategies (password, Google SSO, OAuth2, etc).
 * Uses Ports & Adapters pattern for extensibility.
 *
 * Architecture:
 * - domain/ports: IAuthenticationStrategy (contract for different auth methods)
 * - application/use-cases: AuthUseCases (orchestrates strategy + JWT)
 * - infrastructure/adapters: Strategy implementations (Password, Google, etc)
 *
 * Dependencies:
 * - EmployeesModule: For user credential validation
 * - JwtModule: For token generation (same for all strategies)
 * - PassportModule: For request guards
 *
 * Exports:
 * - JwtModule: For use in other BC's
 */
@Module({
  imports: [
    EmployeesModule,
    PassportModule,
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthUseCases,
    JwtStrategy,
    // ✅ Authentication Strategies (pluggable)
    PasswordAuthStrategy,
    GooglePassportStrategy,
    {
      provide: AUTHENTICATION_STRATEGY,
      useFactory: (passwordStrategy: PasswordAuthStrategy) => [passwordStrategy],
      inject: [PasswordAuthStrategy],
    },
  ],
  exports: [JwtModule],
})
export class AuthModule {}

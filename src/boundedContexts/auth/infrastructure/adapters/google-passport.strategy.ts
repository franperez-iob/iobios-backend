import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../employees/domain/ports/employee.persistence.port';

/**
 * Google OAuth2 Passport Strategy
 *
 * Handles the browser redirect flow:
 *   GET /auth/google          → redirects to Google consent screen
 *   GET /auth/google/callback → Google redirects here with authorization code
 *
 * validate() looks up the employee by Google-verified email.
 * Only employees already registered by an admin can log in (closed system).
 */
@Injectable()
export class GooglePassportStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    config: ConfigService,
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
  ) {
    const clientID = config.get<string>('GOOGLE_CLIENT_ID') || 'not-configured';
    const clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET') || 'not-configured';
    const callbackURL =
      config.get<string>('GOOGLE_CALLBACK_URL') ??
      'http://localhost:3000/api/auth/google/callback';

    super({ clientID, clientSecret, callbackURL, scope: ['email', 'profile'] });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<void> {
    const email: string = profile.emails?.[0]?.value;
    if (!email) {
      return done(new UnauthorizedException('No email provided by Google'), false);
    }

    const employee = await this.employeeRepo.findByEmail(email);
    if (!employee || !employee.isActive) {
      return done(
        new UnauthorizedException(
          'No account found for this Google account. Contact your administrator.',
        ),
        false,
      );
    }

    return done(null, employee);
  }
}

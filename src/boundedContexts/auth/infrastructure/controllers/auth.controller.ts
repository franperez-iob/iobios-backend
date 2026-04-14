import { Body, Controller, Get, Post, UseGuards, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiQuery } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AuthUseCases } from '../../application/use-cases/auth.use-cases';
import { LoginDto } from '../../application/dtos/auth.dto';
import { JwtAuthGuard } from '../adapters/jwt-auth.guard';
import { CurrentUser } from '../adapters/current-user.decorator';
import { AuthStrategyType } from '../../domain/ports/authentication-strategy.port';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authUseCases: AuthUseCases,
    private readonly configService: ConfigService,
  ) {}

  @Post('login')
  @ApiQuery({ name: 'strategy', required: false, description: 'Authentication strategy (default: password)' })
  async login(
    @Body() dto: LoginDto,
    @Query('strategy') strategy: string = AuthStrategyType.PASSWORD,
  ) {
    return this.authUseCases.authenticate(strategy, dto);
  }

  /** Redirect browser to Google consent screen */
  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleInitiate() {}

  /** Google redirects here after user consents; issues JWT and redirects to frontend */
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(
    @CurrentUser() employee: any,
    @Res() res: Response,
  ) {
    const result = await this.authUseCases.loginWithEmployee(employee);
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:5173';
    const token = encodeURIComponent(result.accessToken);
    res.redirect(`${frontendUrl}/auth/callback?token=${token}`);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@CurrentUser('id') userId: string) {
    return this.authUseCases.getProfile(userId);
  }
}


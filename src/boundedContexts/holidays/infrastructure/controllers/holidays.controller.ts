import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { HolidayUseCases } from '../../application/use-cases/holiday.use-cases';
import {
  CreatePublicHolidayDto,
  CreateSwapRequestDto,
  ReviewSwapRequestDto,
  UpdatePublicHolidayDto,
} from '../../application/dtos/holiday.dto';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import { Roles } from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

@ApiTags('holidays')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('holidays')
export class HolidaysController {
  constructor(private readonly useCases: HolidayUseCases) {}

  // ─── Public Holidays ──────────────────────────────────────────────────────

  @Get()
  getAllHolidays() {
    return this.useCases.findAllHolidays();
  }

  @Get('year/:year')
  getHolidaysByYear(@Param('year') year: string) {
    return this.useCases.findHolidaysByYear(Number(year));
  }

  /**
   * Returns the effective calendar for the authenticated employee (current year).
   * Official holidays replaced by approved swaps are reflected here.
   */
  @Get('me/effective')
  getMyEffectiveHolidays(
    @CurrentUser('id') userId: string,
    @Query('year') year?: string,
  ) {
    const y = year ? Number(year) : new Date().getFullYear();
    return this.useCases.getEffectiveHolidaysForEmployee(userId, y);
  }

  @Roles(EmployeeRole.ADMIN)
  @Post()
  createHoliday(
    @Body() dto: CreatePublicHolidayDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.useCases.createHoliday(dto, adminId);
  }

  @Roles(EmployeeRole.ADMIN)
  @Patch(':id')
  updateHoliday(
    @Param('id') id: string,
    @Body() dto: UpdatePublicHolidayDto,
    @CurrentUser('id') adminId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.updateHoliday(id, dto, adminId, role);
  }

  @Roles(EmployeeRole.ADMIN)
  @Delete(':id')
  deleteHoliday(
    @Param('id') id: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.deleteHoliday(id, role);
  }

  // ─── Swap Requests ────────────────────────────────────────────────────────

  /** Own swap requests */
  @Get('swaps/me')
  getMySwapRequests(@CurrentUser('id') userId: string) {
    return this.useCases.findMySwapRequests(userId);
  }

  /** All swap requests (scoped by role) */
  @Get('swaps')
  getAllSwapRequests(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.findSwapRequests(userId, role);
  }

  /** Pending swap requests for review (admin/manager) */
  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Get('swaps/pending')
  getPendingSwapRequests(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.findPendingSwapRequests(userId, role);
  }

  /** Create a swap request (any authenticated employee) */
  @Post('swaps')
  createSwapRequest(
    @Body() dto: CreateSwapRequestDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.useCases.createSwapRequest(dto, userId);
  }

  /** Review (approve/reject) a swap request */
  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Patch('swaps/:id/review')
  reviewSwapRequest(
    @Param('id') id: string,
    @Body() dto: ReviewSwapRequestDto,
    @CurrentUser('id') reviewerId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.reviewSwapRequest(id, dto, reviewerId, role);
  }

  /** Cancel own pending swap request */
  @Delete('swaps/:id')
  cancelSwapRequest(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.cancelSwapRequest(id, userId, role);
  }
}

import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IPublicHolidayPersistencePort,
  PUBLIC_HOLIDAY_PERSISTENCE_PORT,
} from '../../domain/ports/public-holiday.persistence.port';
import {
  IHolidaySwapPersistencePort,
  HOLIDAY_SWAP_PERSISTENCE_PORT,
} from '../../domain/ports/holiday-swap.persistence.port';
import {
  HolidaySwapRequest,
  PublicHoliday,
  SwapRequestStatus,
} from '../../domain/entities/holiday.entity';
import {
  CreatePublicHolidayDto,
  CreateSwapRequestDto,
  ReviewSwapRequestDto,
  UpdatePublicHolidayDto,
} from '../dtos/holiday.dto';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../employees/domain/ports/employee.persistence.port';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';
import { NotificationUseCases } from '../../../notifications/application/use-cases/notification.use-cases';
import { NotificationType } from '../../../notifications/domain/entities/notification.entity';

@Injectable()
export class HolidayUseCases {
  constructor(
    @Inject(PUBLIC_HOLIDAY_PERSISTENCE_PORT)
    private readonly holidayRepo: IPublicHolidayPersistencePort,
    @Inject(HOLIDAY_SWAP_PERSISTENCE_PORT)
    private readonly swapRepo: IHolidaySwapPersistencePort,
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
    private readonly notificationUseCases: NotificationUseCases,
  ) {}

  // ─── Public Holidays ──────────────────────────────────────────────────────

  async findAllHolidays(): Promise<PublicHoliday[]> {
    return this.holidayRepo.findAll();
  }

  async findHolidaysByYear(year: number): Promise<PublicHoliday[]> {
    return this.holidayRepo.findByYear(year);
  }

  async createHoliday(
    dto: CreatePublicHolidayDto,
    adminId: string,
  ): Promise<PublicHoliday> {
    const date = new Date(dto.date);
    const year = date.getFullYear();

    const existing = await this.holidayRepo.findByYear(year);
    const duplicate = existing.find(
      (h) => new Date(h.date).toISOString().split('T')[0] === dto.date,
    );
    if (duplicate) {
      throw new BadRequestException(
        `Ya existe un festivo en la fecha ${dto.date}`,
      );
    }

    const holiday = new PublicHoliday();
    holiday.name = dto.name;
    holiday.date = date;
    holiday.year = year;
    holiday.description = dto.description ?? null;
    holiday.createdById = adminId;

    return this.holidayRepo.save(holiday);
  }

  async updateHoliday(
    id: string,
    dto: UpdatePublicHolidayDto,
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<PublicHoliday> {
    if (requesterRole !== EmployeeRole.ADMIN) {
      throw new ForbiddenException('Solo los administradores pueden editar festivos');
    }

    const holiday = await this.holidayRepo.findById(id);
    if (!holiday) throw new NotFoundException('Festivo no encontrado');

    const updateData: Partial<PublicHoliday> = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.date !== undefined) {
      updateData.date = new Date(dto.date);
      updateData.year = new Date(dto.date).getFullYear();
    }

    return this.holidayRepo.update(id, updateData);
  }

  async deleteHoliday(
    id: string,
    requesterRole: EmployeeRole,
  ): Promise<void> {
    if (requesterRole !== EmployeeRole.ADMIN) {
      throw new ForbiddenException('Solo los administradores pueden eliminar festivos');
    }

    const holiday = await this.holidayRepo.findById(id);
    if (!holiday) throw new NotFoundException('Festivo no encontrado');

    await this.holidayRepo.delete(id);
  }

  // ─── Swap Requests ────────────────────────────────────────────────────────

  /**
   * Returns own swap requests for a given employee.
   * Admins / managers can view all if called with requesterRole.
   */
  async findSwapRequests(
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<HolidaySwapRequest[]> {
    const all = await this.swapRepo.findAll();
    if (requesterRole === EmployeeRole.ADMIN) return all;

    const requester = await this.employeeRepo.findById(requesterId);
    if (requester?.isManager) {
      const reports = await this.employeeRepo.findByManager(requesterId);
      const reportIds = new Set(reports.map((e) => e.id));
      reportIds.add(requesterId);
      return all.filter((r) => reportIds.has(r.employeeId));
    }

    return all.filter((r) => r.employeeId === requesterId);
  }

  async findMySwapRequests(employeeId: string): Promise<HolidaySwapRequest[]> {
    return this.swapRepo.findByEmployee(employeeId);
  }

  async findPendingSwapRequests(
    reviewerId: string,
    reviewerRole: EmployeeRole,
  ): Promise<HolidaySwapRequest[]> {
    const pending = await this.swapRepo.findPending();
    if (reviewerRole === EmployeeRole.ADMIN) return pending;

    const reviewer = await this.employeeRepo.findById(reviewerId);
    if (!reviewer?.isManager) return [];

    const reports = await this.employeeRepo.findByManager(reviewerId);
    const reportIds = new Set(reports.map((e) => e.id));
    return pending.filter((r) => reportIds.has(r.employeeId));
  }

  async createSwapRequest(
    dto: CreateSwapRequestDto,
    employeeId: string,
  ): Promise<HolidaySwapRequest> {
    const holiday = await this.holidayRepo.findById(dto.publicHolidayId);
    if (!holiday) throw new NotFoundException('Festivo no encontrado');

    const employee = await this.employeeRepo.findById(employeeId);
    if (!employee) throw new NotFoundException('Empleado no encontrado');

    if (!employee.managerId) {
      throw new BadRequestException(
        'Necesitas tener un manager asignado para solicitar un cambio de festivo',
      );
    }

    const existing = await this.swapRepo.findByEmployeeAndHoliday(
      employeeId,
      dto.publicHolidayId,
    );
    if (existing && existing.status === SwapRequestStatus.PENDING) {
      throw new BadRequestException(
        'Ya tienes una solicitud de cambio pendiente para este festivo',
      );
    }
    if (existing && existing.status === SwapRequestStatus.APPROVED) {
      throw new BadRequestException(
        'Ya tienes un cambio de festivo aprobado para este día',
      );
    }

    const replacementDate = new Date(dto.replacementDate);
    const dayOfWeek = replacementDate.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      throw new BadRequestException('La fecha de sustitución no puede ser fin de semana');
    }

    const holidayOnReplacement = await this.holidayRepo.findByYear(
      replacementDate.getFullYear(),
    );
    const conflict = holidayOnReplacement.find(
      (h) =>
        new Date(h.date).toISOString().split('T')[0] ===
        replacementDate.toISOString().split('T')[0],
    );
    if (conflict) {
      throw new BadRequestException(
        'La fecha de sustitución coincide con otro festivo oficial',
      );
    }

    const swapRequest = new HolidaySwapRequest();
    swapRequest.employeeId = employeeId;
    swapRequest.publicHolidayId = dto.publicHolidayId;
    swapRequest.replacementDate = replacementDate;
    swapRequest.reason = dto.reason ?? null;
    swapRequest.status = SwapRequestStatus.PENDING;
    swapRequest.reviewedById = null;
    swapRequest.reviewNotes = null;

    const saved = await this.swapRepo.save(swapRequest);

    // Notify manager
    try {
      await this.notificationUseCases.create(
        employee.managerId,
        NotificationType.VACATION_REQUESTED,
        JSON.stringify({ es: 'Nueva solicitud de festivo', en: 'New holiday swap request' }),
        JSON.stringify({
          es: `${employee.fullName} ha solicitado cambiar el festivo "${holiday.name}" (${new Date(holiday.date).toLocaleDateString('es-ES')}) por el ${replacementDate.toLocaleDateString('es-ES')}`,
          en: `${employee.fullName} requested to swap the holiday "${holiday.name}" (${new Date(holiday.date).toLocaleDateString('en-GB')}) for ${replacementDate.toLocaleDateString('en-GB')}`,
        }),
        saved.id,
      );
    } catch {
      // Notifications are non-blocking
    }

    return saved;
  }

  async reviewSwapRequest(
    id: string,
    dto: ReviewSwapRequestDto,
    reviewerId: string,
    reviewerRole: EmployeeRole,
  ): Promise<HolidaySwapRequest> {
    const swapRequest = await this.swapRepo.findById(id);
    if (!swapRequest) throw new NotFoundException('Solicitud no encontrada');

    if (swapRequest.status !== SwapRequestStatus.PENDING) {
      throw new BadRequestException('La solicitud ya ha sido revisada');
    }

    // Only admin or the direct manager of the employee can review
    if (reviewerRole !== EmployeeRole.ADMIN) {
      const employee = await this.employeeRepo.findById(swapRequest.employeeId);
      const reviewer = await this.employeeRepo.findById(reviewerId);
      if (!reviewer?.isManager || employee?.managerId !== reviewerId) {
        throw new ForbiddenException('No tienes permiso para revisar esta solicitud');
      }
    }

    const newStatus =
      dto.status === 'APPROVED'
        ? SwapRequestStatus.APPROVED
        : SwapRequestStatus.REJECTED;

    const updated = await this.swapRepo.update(id, {
      status: newStatus,
      reviewedById: reviewerId,
      reviewNotes: dto.reviewNotes ?? null,
    });

    // Notify employee
    try {
      const holiday = await this.holidayRepo.findById(swapRequest.publicHolidayId);
      const actionEs = newStatus === SwapRequestStatus.APPROVED ? 'aprobado' : 'rechazado';
      const actionEn = newStatus === SwapRequestStatus.APPROVED ? 'approved' : 'rejected';
      const noteEs = dto.reviewNotes ? ` Nota: ${dto.reviewNotes}` : '';
      const noteEn = dto.reviewNotes ? ` Note: ${dto.reviewNotes}` : '';
      await this.notificationUseCases.create(
        swapRequest.employeeId,
        newStatus === SwapRequestStatus.APPROVED
          ? NotificationType.VACATION_APPROVED
          : NotificationType.VACATION_REJECTED,
        JSON.stringify({
          es: `Solicitud de cambio de festivo ${actionEs}`,
          en: `Holiday swap request ${actionEn}`,
        }),
        JSON.stringify({
          es: `Tu solicitud de cambio del festivo "${holiday?.name}" ha sido ${actionEs}.${noteEs}`,
          en: `Your swap request for holiday "${holiday?.name}" has been ${actionEn}.${noteEn}`,
        }),
        id,
      );
    } catch {
      // Notifications are non-blocking
    }

    return updated;
  }

  async cancelSwapRequest(
    id: string,
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<void> {
    const swapRequest = await this.swapRepo.findById(id);
    if (!swapRequest) throw new NotFoundException('Solicitud no encontrada');

    if (
      swapRequest.employeeId !== requesterId &&
      requesterRole !== EmployeeRole.ADMIN
    ) {
      throw new ForbiddenException('No tienes permiso para cancelar esta solicitud');
    }

    if (swapRequest.status !== SwapRequestStatus.PENDING) {
      throw new BadRequestException(
        'Solo se pueden cancelar solicitudes en estado pendiente',
      );
    }

    await this.swapRepo.delete(id);
  }

  /**
   * Returns the effective holiday list for a given employee for a given year.
   * Official holidays that have an approved swap are replaced by the replacement date.
   */
  async getEffectiveHolidaysForEmployee(
    employeeId: string,
    year: number,
  ): Promise<Array<{ holiday: PublicHoliday; effectiveDate: Date; swapped: boolean }>> {
    const [holidays, approvedSwaps] = await Promise.all([
      this.holidayRepo.findByYear(year),
      this.swapRepo.findApprovedByEmployeeAndYear(employeeId, year),
    ]);

    const swapMap = new Map(
      approvedSwaps.map((s) => [s.publicHolidayId, s]),
    );

    return holidays.map((h) => {
      const swap = swapMap.get(h.id);
      return {
        holiday: h,
        effectiveDate: swap ? swap.replacementDate : h.date,
        swapped: !!swap,
      };
    });
  }
}

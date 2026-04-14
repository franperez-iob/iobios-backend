import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { EmployeeOrmEntity } from '../boundedContexts/employees/infrastructure/persistence/entities/employee.orm-entity';
import { ProjectOrmEntity } from '../boundedContexts/projects/infrastructure/persistence/entities/project.orm-entity';
import { ProjectMemberOrmEntity } from '../boundedContexts/projects/infrastructure/persistence/entities/project-member.orm-entity';
import { VacationOrmEntity } from '../boundedContexts/vacations/infrastructure/persistence/entities/vacation.orm-entity';
import { NotificationOrmEntity } from '../boundedContexts/notifications/infrastructure/persistence/entities/notification.orm-entity';
import { PublicHolidayOrmEntity } from '../boundedContexts/holidays/infrastructure/persistence/entities/public-holiday.orm-entity';
import { EmployeeRole } from '../boundedContexts/employees/domain/entities/employee.entity';
import {
  VacationStatus,
  VacationType,
} from '../boundedContexts/vacations/domain/entities/vacation.entity';
import { NotificationType } from '../boundedContexts/notifications/domain/entities/notification.entity';
import { ScheduleOrmEntity } from '../boundedContexts/schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { TimeEntryOrmEntity } from '../boundedContexts/time-entries/infrastructure/persistence/entities/time-entry.orm-entity';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(EmployeeOrmEntity)
    private readonly employeeRepo: Repository<EmployeeOrmEntity>,
    @InjectRepository(ProjectOrmEntity)
    private readonly projectRepo: Repository<ProjectOrmEntity>,
    @InjectRepository(ProjectMemberOrmEntity)
    private readonly projectMemberRepo: Repository<ProjectMemberOrmEntity>,
    @InjectRepository(VacationOrmEntity)
    private readonly vacationRepo: Repository<VacationOrmEntity>,
    @InjectRepository(NotificationOrmEntity)
    private readonly notificationRepo: Repository<NotificationOrmEntity>,
    @InjectRepository(PublicHolidayOrmEntity)
    private readonly publicHolidayRepo: Repository<PublicHolidayOrmEntity>,
    @InjectRepository(ScheduleOrmEntity)
    private readonly scheduleRepo: Repository<ScheduleOrmEntity>,
    @InjectRepository(TimeEntryOrmEntity)
    private readonly timeEntryRepo: Repository<TimeEntryOrmEntity>,
  ) {}

  async onModuleInit() {
    // Admin is always seeded (uses env vars so safe in production)
    const admin = await this.seedAdmin();

    if (process.env.NODE_ENV === 'production') {
      this.logger.log('Demo data seed skipped in production environment');
      return;
    }

    const pedro = await this.seedPedro();
    const maria = await this.seedMaria(pedro.id);
    await this.seedVacations(maria.id, pedro.id);
    const projects = await this.seedProjects(pedro, maria);
    await this.seedHolidays(admin.id);
    if (projects) await this.seedSchedulesAndTimeEntries(pedro, maria, projects);
  }

  private async seedAdmin() {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@iobuilders.com';
    const isProduction = process.env.NODE_ENV === 'production';
    // In development, fall back to 'admin123' so the app is usable out of the box
    const rawPassword = process.env.ADMIN_PASSWORD || (isProduction ? null : 'admin123');

    const existing = await this.employeeRepo.findOne({
      where: { email: adminEmail },
    });

    if (existing) {
      // If admin exists but has no password (e.g. created before ADMIN_PASSWORD was set),
      // update the password so login works
      if (!existing.password && rawPassword) {
        existing.password = await bcrypt.hash(rawPassword, 10);
        const updated = await this.employeeRepo.save(existing);
        this.logger.log(`Admin password updated for: ${adminEmail}`);
        return updated;
      }
      return existing;
    }

    const admin = this.employeeRepo.create({
      firstName: 'Admin',
      lastName: 'IoBios',
      email: adminEmail,
      password: rawPassword ? await bcrypt.hash(rawPassword, 10) : null,
      role: EmployeeRole.ADMIN,
      isManager: true,
      department: 'Management',
      position: 'System Administrator',
      isActive: true,
    });
    const saved = await this.employeeRepo.save(admin);
    this.logger.log(`Admin user seeded: ${adminEmail}`);
    return saved;
  }

  private async seedPedro() {
    const existing = await this.employeeRepo.findOne({
      where: { email: 'pedro@iobuilders.com' },
    });
    if (existing) return existing;

    const pedro = this.employeeRepo.create({
      firstName: 'Pedro',
      lastName: 'Polo',
      email: 'pedro@iobuilders.com',
      password: await bcrypt.hash('pedro123', 10),
      role: EmployeeRole.EMPLOYEE,
      isManager: true,
      department: 'Desarrollo',
      position: 'Technical Lead',
      isActive: true,
    });
    const saved = await this.employeeRepo.save(pedro);
    this.logger.log('Manager Pedro seeded: pedro@iobuilders.com / pedro123');
    return saved;
  }

  private async seedMaria(managerId: string) {
    const existing = await this.employeeRepo.findOne({
      where: { email: 'maria@iobuilders.com' },
    });
    if (existing) return existing;

    const maria = this.employeeRepo.create({
      firstName: 'María',
      lastName: 'García',
      email: 'maria@iobuilders.com',
      password: await bcrypt.hash('maria123', 10),
      role: EmployeeRole.EMPLOYEE,
      isManager: false,
      department: 'Desarrollo',
      position: 'Frontend Developer',
      managerId,
      isActive: true,
    });
    const saved = await this.employeeRepo.save(maria);
    this.logger.log(
      'Employee María seeded (reports to Pedro): maria@iobuilders.com / maria123',
    );
    return saved;
  }

  private async seedVacations(employeeId: string, managerId: string) {
    const count = await this.vacationRepo.count({ where: { employeeId } });
    if (count > 0) return;

    const vacations = [
      {
        employeeId,
        startDate: new Date('2026-08-01'),
        endDate: new Date('2026-08-15'),
        status: VacationStatus.PENDING,
        type: VacationType.HOLIDAY,
        notes: 'Vacaciones de verano',
      },
    ];

    for (const v of vacations) {
      const saved = await this.vacationRepo.save(this.vacationRepo.create(v));

      // Create notification for the manager
      await this.notificationRepo.save(
        this.notificationRepo.create({
          userId: managerId,
          type: NotificationType.VACATION_REQUESTED,
          title: JSON.stringify({ es: 'Nueva solicitud de ausencia', en: 'New absence request' }),
          message: JSON.stringify({
            es: 'María García ha solicitado tiempo libre del 1 de agosto de 2026 al 15 de agosto de 2026',
            en: 'María García has requested time off from 1 August 2026 to 15 August 2026',
          }),
          read: false,
          relatedEntityId: saved.id,
        }),
      );
    }
    this.logger.log('Pending vacation + notification seeded for María');
  }

  private async seedHolidays(adminId: string) {
    const year = 2026;
    const count = await this.publicHolidayRepo.count({ where: { year } });
    if (count > 0) return;

    const madrid2026 = [
      { date: '2026-01-01', name: 'Año Nuevo' },
      { date: '2026-01-06', name: 'Epifanía del Señor' },
      { date: '2026-04-02', name: 'Jueves Santo' },
      { date: '2026-04-03', name: 'Viernes Santo' },
      { date: '2026-05-01', name: 'Fiesta del Trabajador' },
      { date: '2026-05-02', name: 'Fiesta de la Comunidad de Madrid' },
      { date: '2026-08-15', name: 'Asunción de la Virgen' },
      { date: '2026-10-12', name: 'Fiesta Nacional de España' },
      { date: '2026-11-02', name: 'Todos los Santos' },
      { date: '2026-12-07', name: 'Día de la Constitución Española' },
      { date: '2026-12-08', name: 'Día de la Inmaculada Concepción' },
      { date: '2026-12-25', name: 'Natividad del Señor' },
    ];

    for (const { date, name } of madrid2026) {
      await this.publicHolidayRepo.save(
        this.publicHolidayRepo.create({
          name,
          date: new Date(date),
          year,
          description: `Fiestas laborales de la Comunidad de Madrid ${year}`,
          createdById: adminId,
        }),
      );
    }

    this.logger.log(`Seeded ${madrid2026.length} public holidays for Madrid ${year}`);
  }

  private async seedProjects(pedro: EmployeeOrmEntity, maria: EmployeeOrmEntity) {
    const count = await this.projectRepo.count();
    if (count > 0) return;

    const formacion = await this.projectRepo.save(
      this.projectRepo.create({
        name: 'Formación',
        description: 'Tiempo dedicado a formación y aprendizaje',
        client: 'IoBios',
        color: '#2563EB',
        isActive: true,
        ownerId: maria.id,
      }),
    );

    const interno = await this.projectRepo.save(
      this.projectRepo.create({
        name: 'Proyecto Interno',
        description: 'Tareas internas de la empresa',
        client: 'IoBios',
        color: '#7C3AED',
        isActive: true,
        ownerId: pedro.id,
      }),
    );

    await this.projectRepo.save(
      this.projectRepo.create({
        name: 'Reuniones',
        description: 'Reuniones generales y coordinación',
        client: 'IoBios',
        color: '#059669',
        isActive: true,
      }),
    );

    // Formación: María as member
    await this.projectMemberRepo.save(
      this.projectMemberRepo.create({ projectId: formacion.id, employeeId: maria.id }),
    );

    // Interno: Pedro and María as members
    await this.projectMemberRepo.save([
      this.projectMemberRepo.create({ projectId: interno.id, employeeId: pedro.id }),
      this.projectMemberRepo.create({ projectId: interno.id, employeeId: maria.id }),
    ]);

    this.logger.log('Default projects seeded with owners and members');
    return { formacion, interno };
  }

  private async seedSchedulesAndTimeEntries(
    pedro: EmployeeOrmEntity,
    maria: EmployeeOrmEntity,
    projects: { formacion: { id: string }; interno: { id: string } },
  ) {
    // Seed schedules + time entries for the two weeks starting 2026-04-13
    const weekdays: string[] = [];
    const start = new Date('2026-04-13T00:00:00');
    const end = new Date('2026-04-24T00:00:00');
    const cur = new Date(start);
    while (cur <= end) {
      const dow = cur.getDay();
      if (dow !== 0 && dow !== 6) {
        weekdays.push(
          `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`,
        );
      }
      cur.setDate(cur.getDate() + 1);
    }

    const scheduleCount = await this.scheduleRepo.count({
      where: { employeeId: pedro.id },
    });
    if (scheduleCount === 0) {
      for (const dateStr of weekdays) {
        for (const emp of [pedro, maria]) {
          await this.scheduleRepo.save(
            this.scheduleRepo.create({
              employeeId: emp.id,
              date: new Date(dateStr),
              entryTime: '09:00',
              lunchOutTime: '14:00',
              lunchBackTime: '15:00',
              exitTime: '18:00',
            }),
          );
        }
      }
      this.logger.log(`Seeded schedules for ${weekdays.length} workdays (Pedro + María)`);
    }

    const timeEntryCount = await this.timeEntryRepo.count({
      where: { employeeId: pedro.id },
    });
    if (timeEntryCount === 0) {
      // Pedro: mostly Proyecto Interno, some Formación
      const pedroEntries: { date: string; projectId: string; hours: number; description: string }[] = [
        { date: weekdays[0]!, projectId: projects.interno.id, hours: 6, description: 'Arquitectura del sistema' },
        { date: weekdays[0]!, projectId: projects.formacion.id, hours: 2, description: 'Revisión de documentación técnica' },
        { date: weekdays[1]!, projectId: projects.interno.id, hours: 8, description: 'Desarrollo de módulo de autenticación' },
        { date: weekdays[2]!, projectId: projects.interno.id, hours: 7, description: 'Code review y pruebas' },
        { date: weekdays[2]!, projectId: projects.formacion.id, hours: 1, description: 'Webinar NestJS' },
        { date: weekdays[3]!, projectId: projects.interno.id, hours: 8, description: 'Integración con base de datos' },
        { date: weekdays[4]!, projectId: projects.interno.id, hours: 5, description: 'Reunión de sprint y planificación' },
        { date: weekdays[4]!, projectId: projects.formacion.id, hours: 3, description: 'Estudio de patrones DDD' },
        { date: weekdays[5]!, projectId: projects.interno.id, hours: 8, description: 'Desarrollo de API REST' },
        { date: weekdays[6]!, projectId: projects.interno.id, hours: 6, description: 'Refactoring y optimización' },
        { date: weekdays[6]!, projectId: projects.formacion.id, hours: 2, description: 'Lectura Clean Architecture' },
        { date: weekdays[7]!, projectId: projects.interno.id, hours: 8, description: 'Despliegue y configuración' },
        { date: weekdays[8]!, projectId: projects.interno.id, hours: 7, description: 'Pruebas de integración' },
        { date: weekdays[9]!, projectId: projects.interno.id, hours: 8, description: 'Demo y cierre de sprint' },
      ];

      // María: mostly Formación, some Proyecto Interno
      const mariaEntries: { date: string; projectId: string; hours: number; description: string }[] = [
        { date: weekdays[0]!, projectId: projects.formacion.id, hours: 5, description: 'Curso React avanzado' },
        { date: weekdays[0]!, projectId: projects.interno.id, hours: 3, description: 'Setup del entorno de frontend' },
        { date: weekdays[1]!, projectId: projects.formacion.id, hours: 8, description: 'Taller TanStack Query' },
        { date: weekdays[2]!, projectId: projects.interno.id, hours: 6, description: 'Desarrollo de componentes UI' },
        { date: weekdays[2]!, projectId: projects.formacion.id, hours: 2, description: 'Documentación de componentes' },
        { date: weekdays[3]!, projectId: projects.interno.id, hours: 8, description: 'Integración con la API' },
        { date: weekdays[4]!, projectId: projects.formacion.id, hours: 4, description: 'Estudio de accesibilidad web' },
        { date: weekdays[4]!, projectId: projects.interno.id, hours: 4, description: 'Revisión de diseño con el equipo' },
        { date: weekdays[5]!, projectId: projects.formacion.id, hours: 6, description: 'Curso TypeScript avanzado' },
        { date: weekdays[5]!, projectId: projects.interno.id, hours: 2, description: 'Corrección de bugs' },
        { date: weekdays[6]!, projectId: projects.interno.id, hours: 8, description: 'Desarrollo de vistas de dashboard' },
        { date: weekdays[7]!, projectId: projects.formacion.id, hours: 3, description: 'Webinar Testing en React' },
        { date: weekdays[7]!, projectId: projects.interno.id, hours: 5, description: 'Implementación de tests unitarios' },
        { date: weekdays[8]!, projectId: projects.interno.id, hours: 7, description: 'Maquetación de reportes' },
        { date: weekdays[8]!, projectId: projects.formacion.id, hours: 1, description: 'Revisión de notas del curso' },
        { date: weekdays[9]!, projectId: projects.interno.id, hours: 8, description: 'Demo final y revisión de sprint' },
      ];

      for (const e of pedroEntries) {
        await this.timeEntryRepo.save(
          this.timeEntryRepo.create({ employeeId: pedro.id, date: new Date(e.date), projectId: e.projectId, hours: e.hours, description: e.description }),
        );
      }
      for (const e of mariaEntries) {
        await this.timeEntryRepo.save(
          this.timeEntryRepo.create({ employeeId: maria.id, date: new Date(e.date), projectId: e.projectId, hours: e.hours, description: e.description }),
        );
      }
      this.logger.log('Seeded time entries for Pedro and María (2 weeks)');
    }
  }
}

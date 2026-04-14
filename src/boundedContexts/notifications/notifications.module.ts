import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationOrmEntity } from './infrastructure/persistence/entities/notification.orm-entity';
import { NotificationTypeOrmAdapter } from './infrastructure/persistence/adapters/notification.repository.adapter';
import { NotificationUseCases } from './application/use-cases/notification.use-cases';
import { NotificationsController } from './infrastructure/controllers/notifications.controller';
import { NOTIFICATION_PERSISTENCE_PORT } from './domain/ports/notification.persistence.port';

@Module({
  imports: [TypeOrmModule.forFeature([NotificationOrmEntity])],
  controllers: [NotificationsController],
  providers: [
    NotificationUseCases,
    { provide: NOTIFICATION_PERSISTENCE_PORT, useClass: NotificationTypeOrmAdapter },
  ],
  exports: [NotificationUseCases],
})
export class NotificationsModule {}

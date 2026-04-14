import { Inject, Injectable } from '@nestjs/common';
import {
  INotificationPersistencePort,
  NOTIFICATION_PERSISTENCE_PORT,
} from '../../domain/ports/notification.persistence.port';
import {
  Notification,
  NotificationType,
} from '../../domain/entities/notification.entity';

@Injectable()
export class NotificationUseCases {
  constructor(
    @Inject(NOTIFICATION_PERSISTENCE_PORT)
    private readonly notificationRepo: INotificationPersistencePort,
  ) {}

  async findByUser(userId: string): Promise<Notification[]> {
    return this.notificationRepo.findByUser(userId);
  }

  async countUnread(userId: string): Promise<{ count: number }> {
    const count = await this.notificationRepo.countUnread(userId);
    return { count };
  }

  async markAsRead(id: string): Promise<void> {
    return this.notificationRepo.markAsRead(id);
  }

  async markAllAsRead(userId: string): Promise<void> {
    return this.notificationRepo.markAllAsRead(userId);
  }

  async create(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    relatedEntityId?: string,
  ): Promise<Notification> {
    const notification = new Notification();
    notification.userId = userId;
    notification.type = type;
    notification.title = title;
    notification.message = message;
    notification.read = false;
    notification.relatedEntityId = relatedEntityId ?? null;
    return this.notificationRepo.save(notification);
  }
}

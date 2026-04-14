import { Notification } from '../entities/notification.entity';

export const NOTIFICATION_PERSISTENCE_PORT = 'NOTIFICATION_PERSISTENCE_PORT';

export interface INotificationPersistencePort {
  findByUser(userId: string): Promise<Notification[]>;
  countUnread(userId: string): Promise<number>;
  save(notification: Notification): Promise<Notification>;
  markAsRead(id: string): Promise<void>;
  markAllAsRead(userId: string): Promise<void>;
}

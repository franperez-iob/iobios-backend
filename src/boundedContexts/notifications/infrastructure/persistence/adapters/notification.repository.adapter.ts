import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { INotificationPersistencePort } from '../../../domain/ports/notification.persistence.port';
import { Notification } from '../../../domain/entities/notification.entity';
import { NotificationOrmEntity } from '../entities/notification.orm-entity';

@Injectable()
export class NotificationTypeOrmAdapter implements INotificationPersistencePort {
  constructor(
    @InjectRepository(NotificationOrmEntity)
    private readonly repo: Repository<NotificationOrmEntity>,
  ) {}

  private toDomain(orm: NotificationOrmEntity): Notification {
    const n = new Notification();
    Object.assign(n, orm);
    n.createdAt = new Date(orm.createdAt);
    return n;
  }

  async findByUser(userId: string): Promise<Notification[]> {
    const orms = await this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return orms.map((o) => this.toDomain(o));
  }

  async countUnread(userId: string): Promise<number> {
    return this.repo.count({ where: { userId, read: false } });
  }

  async save(notification: Notification): Promise<Notification> {
    const saved = await this.repo.save(notification);
    return this.toDomain(saved);
  }

  async markAsRead(id: string): Promise<void> {
    await this.repo.update(id, { read: true });
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.repo.update({ userId, read: false }, { read: true });
  }
}

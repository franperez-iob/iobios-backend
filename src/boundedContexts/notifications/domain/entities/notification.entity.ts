export enum NotificationType {
  VACATION_APPROVED = 'VACATION_APPROVED',
  VACATION_REJECTED = 'VACATION_REJECTED',
  VACATION_REQUESTED = 'VACATION_REQUESTED',
  DELETION_REQUESTED = 'DELETION_REQUESTED',
  DELETION_APPROVED = 'DELETION_APPROVED',
  DELETION_REJECTED = 'DELETION_REJECTED',
}

export class Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  relatedEntityId: string | null;
  createdAt: Date;
}

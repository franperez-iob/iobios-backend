import {
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationUseCases } from '../../application/use-cases/notification.use-cases';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly useCases: NotificationUseCases) {}

  @Get('me')
  findMine(@CurrentUser('id') userId: string) {
    return this.useCases.findByUser(userId);
  }

  @Get('me/unread-count')
  getUnreadCount(@CurrentUser('id') userId: string) {
    return this.useCases.countUnread(userId);
  }

  @Patch(':id/read')
  markAsRead(@Param('id') id: string) {
    return this.useCases.markAsRead(id);
  }

  @Patch('read-all')
  markAllAsRead(@CurrentUser('id') userId: string) {
    return this.useCases.markAllAsRead(userId);
  }
}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectOrmEntity } from './infrastructure/persistence/entities/project.orm-entity';
import { ProjectMemberOrmEntity } from './infrastructure/persistence/entities/project-member.orm-entity';
import { ProjectTypeOrmAdapter } from './infrastructure/persistence/adapters/project.repository.adapter';
import { ProjectUseCases } from './application/use-cases/project.use-cases';
import { ProjectsController } from './infrastructure/controllers/projects.controller';
import { PROJECT_PERSISTENCE_PORT } from './domain/ports/project.persistence.port';

/**
 * Projects Bounded Context Module
 * Handles project management and project memberships.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([ProjectOrmEntity, ProjectMemberOrmEntity]),
  ],
  controllers: [ProjectsController],
  providers: [
    ProjectUseCases,
    { provide: PROJECT_PERSISTENCE_PORT, useClass: ProjectTypeOrmAdapter },
  ],
  exports: [PROJECT_PERSISTENCE_PORT],
})
export class ProjectsModule {}

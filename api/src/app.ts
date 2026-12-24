import 'reflect-metadata';
import { Module, type INestApplication } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import cookies from 'cookie-parser';
import { AuthController } from './auth/auth.controller';
import { SessionGuard } from './common/session';
import { DrivesController } from './drives/drives.controller';
import { DrivesService } from './drives/drives.service';
import { HiringController } from './hiring/hiring.controller';
import { PeopleController } from './people/people.controller';
import { TestsController } from './tests/tests.controller';

@Module({
  controllers: [AuthController, DrivesController, TestsController, HiringController, PeopleController],
  providers: [DrivesService, { provide: APP_GUARD, useClass: SessionGuard }],
})
class AppModule {}

export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api');
  app.use(cookies());
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  return app;
}

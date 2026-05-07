import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private static readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    if (!process.env.DATABASE_URL) {
      PrismaService.logger.error(
        'DATABASE_URL is not set. Check backend-nest/.env or run the app from the backend-nest directory.',
      );
      return;
    }

    try {
      await this.$connect();
      PrismaService.logger.log('Prisma is connected');
    } catch (error) {
      PrismaService.logger.error(
        'Database connection failed during startup. Server will continue and return friendly errors for DB requests.',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    PrismaService.logger.log('Prisma is disconnected');
  }
}

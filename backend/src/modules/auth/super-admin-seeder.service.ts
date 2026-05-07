import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Role } from '@prisma/client';
import { BcryptUtilsService } from '../../common/utils/bcrypt.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class SuperAdminSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SuperAdminSeederService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly bcrypt: BcryptUtilsService,
  ) {}

  async onApplicationBootstrap() {
    await this.ensureSuperAdmin();
  }

  private isEnabled() {
    const value = (process.env.SUPER_ADMIN_SEED_ENABLED ?? 'true').toLowerCase();
    return value === 'true' || value === '1';
  }

  private shouldUpdatePassword() {
    const value = (process.env.SUPER_ADMIN_UPDATE_PASSWORD_ON_START ?? 'false').toLowerCase();
    return value === 'true' || value === '1';
  }

  private async ensureSuperAdmin() {
    if (!this.isEnabled()) {
      this.logger.log('Super admin seeding is disabled');
      return;
    }

    const username = (process.env.SUPER_ADMIN_USERNAME ?? '').trim();
    const password = process.env.SUPER_ADMIN_PASSWORD ?? '';

    if (!username || !password) {
      this.logger.warn('SUPER_ADMIN_USERNAME or SUPER_ADMIN_PASSWORD is empty. Skipping seeding.');
      return;
    }

    try {
      const existing = await this.prisma.user.findUnique({ where: { username } });

      if (!existing) {
        const hashedPassword = await this.bcrypt.generateHashPass(password);
        await this.prisma.user.create({
          data: {
            username,
            password: hashedPassword,
            role: Role.SUPER_ADMIN,
            branchId: null,
            deleted: false,
          },
        });
        this.logger.log(`Super admin created: ${username}`);
        return;
      }

      const updateData: {
        role?: Role;
        branchId?: null;
        deleted?: boolean;
        password?: string;
      } = {};

      if (existing.role !== Role.SUPER_ADMIN) {
        updateData.role = Role.SUPER_ADMIN;
      }
      if (existing.branchId !== null) {
        updateData.branchId = null;
      }
      if (existing.deleted) {
        updateData.deleted = false;
      }
      if (this.shouldUpdatePassword()) {
        updateData.password = await this.bcrypt.generateHashPass(password);
      }

      if (Object.keys(updateData).length > 0) {
        await this.prisma.user.update({
          where: { id: existing.id },
          data: updateData,
        });
        this.logger.log(`Super admin updated: ${username}`);
      } else {
        this.logger.log(`Super admin already exists: ${username}`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to seed super admin on startup',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

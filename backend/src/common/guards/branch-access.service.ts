import { ForbiddenException, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class BranchAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrentUserByUsername(username: string) {
    const user = await this.prisma.user.findFirst({
      where: { username, deleted: false },
      include: { branch: true },
    });

    if (!user) {
      throw new ForbiddenException('User not found');
    }

    return user;
  }

  async hasAccessToBranch(username: string, branchId: number | null): Promise<boolean> {
    if (branchId === null || Number.isNaN(branchId)) {
      return false;
    }

    const user = await this.getCurrentUserByUsername(username);

    if (user.role === Role.SUPER_ADMIN) {
      return true;
    }

    if (user.role === Role.ADMIN) {
      return user.branchId !== null && Number(user.branchId) === branchId;
    }

    return false;
  }

  async assertBranchAccess(username: string, branchId: number | null) {
    const allowed = await this.hasAccessToBranch(username, branchId);
    if (!allowed) {
      throw new ForbiddenException('Access denied');
    }
  }

  async isSuperAdmin(username: string): Promise<boolean> {
    const user = await this.getCurrentUserByUsername(username);
    return user.role === Role.SUPER_ADMIN;
  }

  async getCurrentUserBranchId(username: string): Promise<number | null> {
    const user = await this.getCurrentUserByUsername(username);
    return user.branchId ? Number(user.branchId) : null;
  }
}


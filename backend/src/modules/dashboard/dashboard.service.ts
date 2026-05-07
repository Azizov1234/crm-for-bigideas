import { ForbiddenException, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toNumber } from '../../common/utils/format.util';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  async getDashboardStats(username: string) {
    const currentUser = await this.branchAccessService.getCurrentUserByUsername(username);

    if (currentUser.role === Role.SUPER_ADMIN) {
      return this.getSuperAdminStats();
    }

    if (currentUser.role === Role.ADMIN) {
      if (currentUser.branchId === null) {
        throw new ForbiddenException('Admin user is not assigned to a branch');
      }

      return this.getBranchAdminStats(Number(currentUser.branchId));
    }

    throw new ForbiddenException('Unsupported role for dashboard access');
  }

  private async getSuperAdminStats() {
    const [totalBranches, totalUsers, totalStudents, totalTeachers, totalGroups] = await Promise.all([
      this.prisma.branch.count(),
      this.prisma.user.count({ where: { deleted: false } }),
      this.prisma.student.count({ where: { deleted: false } }),
      this.prisma.teacher.count({ where: { deleted: false } }),
      this.prisma.group.count({ where: { deleted: false } }),
    ]);

    const now = new Date();
    const monthlyRevenue = await this.getTotalMonthlyRevenue(now.getUTCFullYear(), now.getUTCMonth() + 1);
    const totalRevenue = await this.getTotalRevenue();

    return {
      totalBranches,
      totalUsers,
      totalStudents,
      totalTeachers,
      totalGroups,
      monthlyRevenue,
      totalRevenue,
    };
  }

  private async getBranchAdminStats(branchId: number) {
    const now = new Date();

    const [totalUsers, totalStudents, totalTeachers, totalGroups, monthlyRevenue, totalRevenue] = await Promise.all([
      this.prisma.user.count({ where: { branchId: BigInt(branchId), deleted: false } }),
      this.prisma.student.count({ where: { branchId: BigInt(branchId), deleted: false } }),
      this.prisma.teacher.count({ where: { branchId: BigInt(branchId), deleted: false } }),
      this.prisma.group.count({ where: { branchId: BigInt(branchId), deleted: false } }),
      this.sumMonthlyPayments(branchId, now.getUTCFullYear(), now.getUTCMonth() + 1),
      this.getBranchTotalRevenue(branchId),
    ]);

    return {
      totalUsers,
      totalStudents,
      totalTeachers,
      totalGroups,
      monthlyRevenue,
      totalRevenue,
    };
  }

  private async getTotalMonthlyRevenue(year: number, month: number) {
    const branches = await this.prisma.branch.findMany({ select: { id: true } });

    let total = 0;
    for (const branch of branches) {
      total += await this.sumMonthlyPayments(Number(branch.id), year, month);
    }
    return total;
  }

  private async getTotalRevenue() {
    const branches = await this.prisma.branch.findMany({ select: { id: true } });

    let total = 0;
    for (const branch of branches) {
      total += await this.getBranchTotalRevenue(Number(branch.id));
    }
    return total;
  }

  private async getBranchTotalRevenue(branchId: number) {
    const total = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: { branchId: BigInt(branchId) },
    });

    return toNumber(total._sum.amount ?? 0);
  }

  private async sumMonthlyPayments(branchId: number, year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const total = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: {
        branchId: BigInt(branchId),
        paymentDate: { gte: start, lte: end },
      },
    });

    return toNumber(total._sum.amount ?? 0);
  }
}

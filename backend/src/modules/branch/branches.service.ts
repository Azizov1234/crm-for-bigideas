import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId } from '../../common/utils/format.util';
import { CreateBranchDto } from './dto/create-branch.dto';

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllBranches() {
    const branches = await this.prisma.branch.findMany({ orderBy: { id: 'asc' } });
    return branches.map((b) => this.toDto(b));
  }

  async getBranchById(id: number) {
    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(id) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${id}`);
    }
    return this.toDto(branch);
  }

  async createBranch(dto: CreateBranchDto) {
    const branch = await this.prisma.branch.create({
      data: {
        name: dto.name,
        address: dto.address ?? null,
      },
    });

    return this.toDto(branch);
  }

  async updateBranch(id: number, dto: CreateBranchDto) {
    const exists = await this.prisma.branch.findUnique({ where: { id: BigInt(id) } });
    if (!exists) {
      throw new NotFoundException(`Branch not found with id: ${id}`);
    }

    const branch = await this.prisma.branch.update({
      where: { id: BigInt(id) },
      data: { name: dto.name, address: dto.address ?? null },
    });

    return this.toDto(branch);
  }

  async deleteBranch(id: number) {
    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(id) } });
    if (!branch) {
      throw new NotFoundException(`Filial topilmadi: ${id}`);
    }

    const [users, students, teachers] = await Promise.all([
      this.prisma.user.count({ where: { branchId: branch.id, deleted: false } }),
      this.prisma.student.count({ where: { branchId: branch.id, deleted: false } }),
      this.prisma.teacher.count({ where: { branchId: branch.id, deleted: false } }),
    ]);

    if (users > 0) {
      throw new BadRequestException(
        `Bu filialda ${users} ta foydalanuvchi mavjud. Avval foydalanuvchilarni boshqa filialga ko'chiring.`,
      );
    }

    if (students > 0) {
      throw new BadRequestException(
        `Bu filialda ${students} ta o'quvchi mavjud. Avval o'quvchilarni boshqa filialga ko'chiring.`,
      );
    }

    if (teachers > 0) {
      throw new BadRequestException(
        `Bu filialda ${teachers} ta o'qituvchi mavjud. Avval o'qituvchilarni boshqa filialga ko'chiring.`,
      );
    }

    await this.prisma.branch.delete({ where: { id: branch.id } });
  }

  private toDto(branch: { id: bigint; name: string; address: string | null; createdAt: Date }) {
    return {
      id: toId(branch.id),
      name: branch.name,
      address: branch.address,
      createdAt: branch.createdAt,
    };
  }
}


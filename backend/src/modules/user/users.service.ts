import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId } from '../../common/utils/format.util';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllUsers() {
    const users = await this.prisma.user.findMany({
      where: { deleted: false },
      include: { branch: true },
      orderBy: { id: 'asc' },
    });
    return users.map((user) => this.toDto(user));
  }

  async getUsersByBranch(branchId: number) {
    const users = await this.prisma.user.findMany({
      where: { deleted: false, branchId: BigInt(branchId) },
      include: { branch: true },
      orderBy: { id: 'asc' },
    });
    return users.map((user) => this.toDto(user));
  }

  async getUserById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: BigInt(id) },
      include: { branch: true },
    });

    if (!user || user.deleted) {
      throw new NotFoundException(`User not found with id: ${id}`);
    }

    return this.toDto(user);
  }

  async createUser(dto: CreateUserDto) {
    const exists = await this.prisma.user.findFirst({
      where: { username: dto.username, deleted: false },
    });
    if (exists) {
      throw new BadRequestException(`Foydalanuvchi nomi allaqachon mavjud: ${dto.username}`);
    }

    const role = this.parseRole(dto.role);

    let branchId: bigint | null = null;
    if (dto.branchId !== undefined && dto.branchId !== null) {
      const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
      if (!branch) {
        throw new NotFoundException(`Filial topilmadi: ${dto.branchId}`);
      }
      branchId = branch.id;
    } else if (role === Role.ADMIN) {
      throw new BadRequestException('ADMIN roli uchun filial majburiy');
    }

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        password: await bcrypt.hash(dto.password, 10),
        role,
        branchId,
      },
      include: { branch: true },
    });

    return this.toDto(user);
  }

  async deleteUser(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id: BigInt(id) } });
    if (!user || user.deleted) {
      throw new NotFoundException(`Foydalanuvchi topilmadi: ${id}`);
    }

    if (user.role === Role.SUPER_ADMIN) {
      const superAdminCount = await this.prisma.user.count({
        where: { role: Role.SUPER_ADMIN, deleted: false },
      });

      if (superAdminCount <= 1) {
        throw new BadRequestException("Oxirgi super admin foydalanuvchisini o'chirish mumkin emas.");
      }
    }

    await this.prisma.refreshToken.deleteMany({ where: { userId: user.id } });
    await this.prisma.user.update({
      where: { id: user.id },
      data: { deleted: true },
    });
  }

  async updateUser(id: number, dto: UpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id: BigInt(id) } });
    if (!user || user.deleted) {
      throw new NotFoundException(`User not found with id: ${id}`);
    }

    if (dto.username && dto.username !== user.username) {
      const exists = await this.prisma.user.findFirst({
        where: { username: dto.username, deleted: false, NOT: { id: user.id } },
      });
      if (exists) {
        throw new BadRequestException(`Username already exists: ${dto.username}`);
      }
    }

    let role = user.role;
    if (dto.role) {
      role = this.parseRole(dto.role);
    }

    let branchId: bigint | null = user.branchId;
    if (dto.branchId !== undefined) {
      const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
      if (!branch) {
        throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
      }
      branchId = branch.id;
    }

    if (role === Role.SUPER_ADMIN) {
      branchId = null;
    } else if (role === Role.ADMIN && branchId === null) {
      throw new BadRequestException('ADMIN roli uchun filial majburiy');
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        username: dto.username ?? user.username,
        password:
          dto.password && dto.password.trim().length > 0
            ? await bcrypt.hash(dto.password, 10)
            : user.password,
        role,
        branchId,
      },
      include: { branch: true },
    });

    return this.toDto(updated);
  }

  private parseRole(roleRaw: string): Role {
    const role = roleRaw?.toUpperCase();
    if (role !== Role.SUPER_ADMIN && role !== Role.ADMIN) {
      throw new BadRequestException(`Noto'g'ri rol: ${roleRaw}. SUPER_ADMIN yoki ADMIN bo'lishi kerak.`);
    }
    return role as Role;
  }

  private toDto(user: {
    id: bigint;
    username: string;
    role: Role;
    createdAt: Date;
    branchId: bigint | null;
    branch?: { name: string } | null;
  }) {
    return {
      id: toId(user.id),
      username: user.username,
      role: user.role,
      branchId: user.role === Role.SUPER_ADMIN ? null : toId(user.branchId),
      branchName: user.role === Role.SUPER_ADMIN ? 'Barcha filiallar' : (user.branch?.name ?? null),
      createdAt: user.createdAt,
    };
  }
}


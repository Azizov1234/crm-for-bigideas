import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId } from '../../common/utils/format.util';
import { CreateTeacherDto } from './dto/create-teacher.dto';

@Injectable()
export class TeachersService {
  constructor(private readonly prisma: PrismaService) {}

  async getTeachersByBranch(branchId: number) {
    const teachers = await this.prisma.teacher.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      include: { branch: true },
      orderBy: { createdAt: 'asc' },
    });

    return teachers.map((teacher) => this.toDto(teacher));
  }

  async searchTeachersByName(branchId: number, name: string) {
    const norm = name.trim();
    const teachers = await this.prisma.teacher.findMany({
      where: {
        branchId: BigInt(branchId),
        deleted: false,
        OR: [
          { firstName: { contains: norm, mode: 'insensitive' } },
          { lastName: { contains: norm, mode: 'insensitive' } },
        ],
      },
      include: { branch: true },
    });

    return teachers.map((teacher) => this.toDto(teacher));
  }

  async getTeacherById(id: number) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: BigInt(id), deleted: false },
      include: { branch: true },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${id}`);
    }

    return this.toDto(teacher);
  }

  async createTeacher(dto: CreateTeacherDto) {
    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const teacher = await this.prisma.teacher.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phoneNumber: dto.phoneNumber ?? null,
        branchId: branch.id,
      },
      include: { branch: true },
    });

    return this.toDto(teacher);
  }

  async updateTeacher(id: number, dto: CreateTeacherDto) {
    const existing = await this.prisma.teacher.findFirst({ where: { id: BigInt(id), deleted: false } });
    if (!existing) {
      throw new NotFoundException(`Teacher not found with id: ${id}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const teacher = await this.prisma.teacher.update({
      where: { id: existing.id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phoneNumber: dto.phoneNumber ?? null,
        branchId: branch.id,
      },
      include: { branch: true },
    });

    return this.toDto(teacher);
  }

  async deleteTeacher(id: number) {
    const teacher = await this.prisma.teacher.findUnique({ where: { id: BigInt(id) } });
    if (!teacher || teacher.deleted) {
      throw new NotFoundException(`O'qituvchi topilmadi: ${id}`);
    }

    const teacherGroups = await this.prisma.group.count({
      where: { teacherId: teacher.id, deleted: false },
    });

    if (teacherGroups > 0) {
      throw new BadRequestException(
        `Bu o'qituvchida ${teacherGroups} ta guruh mavjud. Avval guruhlarni boshqa o'qituvchiga tayinlang yoki o'chiring.`,
      );
    }

    await this.prisma.teacher.update({
      where: { id: teacher.id },
      data: { deleted: true },
    });
  }

  private toDto(teacher: {
    id: bigint;
    firstName: string;
    lastName: string;
    phoneNumber: string | null;
    email: string | null;
    branchId: bigint;
    branch?: { name: string } | null;
    createdAt: Date;
  }) {
    return {
      id: toId(teacher.id),
      firstName: teacher.firstName,
      lastName: teacher.lastName,
      phoneNumber: teacher.phoneNumber,
      email: teacher.email,
      branchId: toId(teacher.branchId),
      branchName: teacher.branch?.name ?? null,
      createdAt: teacher.createdAt,
    };
  }
}


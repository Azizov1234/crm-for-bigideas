import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { CreateGroupDto } from './dto/create-group.dto';

@Injectable()
export class GroupsService {
  constructor(private readonly prisma: PrismaService) {}

  async getGroupsByBranch(branchId: number) {
    const groups = await this.prisma.group.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      include: { teacher: true, branch: true },
    });

    return Promise.all(groups.map((group) => this.convertToDto(group)));
  }

  async getUnpaidStudentsByGroup(groupId: number, year?: number, month?: number) {
    const group = await this.prisma.group.findFirst({
      where: { id: BigInt(groupId), deleted: false },
      include: { branch: true },
    });
    if (!group) {
      throw new NotFoundException(`Group not found with id: ${groupId}`);
    }

    const now = new Date();
    const targetYear = year ?? now.getUTCFullYear();
    const targetMonth = month ?? now.getUTCMonth() + 1;

    const periodStart = new Date(Date.UTC(targetYear, targetMonth - 1, 1));
    const periodEnd = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

    const paidStudents = await this.prisma.payment.findMany({
      where: {
        branchId: group.branchId,
        paymentDate: { gte: periodStart, lte: periodEnd },
      },
      select: { studentId: true },
      distinct: ['studentId'],
    });

    const paidSet = new Set(paidStudents.map((p) => p.studentId.toString()));

    const enrollments = await this.prisma.enrollment.findMany({
      where: { groupId: group.id },
      include: { student: { include: { branch: true } } },
    });

    return Promise.all(
      enrollments
        .filter((e) => !paidSet.has(e.studentId.toString()))
        .map((e) => this.convertStudentToDto(e.student, targetYear, targetMonth)),
    );
  }

  async getGroupById(id: number) {
    const group = await this.prisma.group.findFirst({
      where: { id: BigInt(id), deleted: false },
      include: { teacher: true, branch: true },
    });
    if (!group) {
      throw new NotFoundException(`Group not found with id: ${id}`);
    }

    return this.convertToDto(group);
  }

  async getGroupByIdWithPeriod(id: number, year?: number, month?: number) {
    const group = await this.prisma.group.findFirst({
      where: { id: BigInt(id), deleted: false },
      include: { teacher: true, branch: true },
    });

    if (!group) {
      throw new NotFoundException(`Group not found with id: ${id}`);
    }

    return this.convertToDtoWithStudentPayments(group, year, month);
  }

  async createGroup(dto: CreateGroupDto) {
    const teacher = await this.prisma.teacher.findFirst({ where: { id: BigInt(dto.teacherId), deleted: false } });
    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${dto.teacherId}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const group = await this.prisma.group.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        teacherId: teacher.id,
        branchId: branch.id,
        startTime: dto.startTime ?? null,
        endTime: dto.endTime ?? null,
        daysOfWeek: dto.daysOfWeek && dto.daysOfWeek.length > 0 ? dto.daysOfWeek.join(',') : null,
      },
      include: { teacher: true, branch: true },
    });

    return this.convertToDto(group);
  }

  async updateGroup(id: number, dto: CreateGroupDto) {
    const exists = await this.prisma.group.findFirst({ where: { id: BigInt(id), deleted: false } });
    if (!exists) {
      throw new NotFoundException(`Group not found with id: ${id}`);
    }

    const teacher = await this.prisma.teacher.findFirst({ where: { id: BigInt(dto.teacherId), deleted: false } });
    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${dto.teacherId}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const group = await this.prisma.group.update({
      where: { id: exists.id },
      data: {
        name: dto.name,
        description: dto.description ?? null,
        teacherId: teacher.id,
        branchId: branch.id,
        startTime: dto.startTime ?? null,
        endTime: dto.endTime ?? null,
        daysOfWeek: dto.daysOfWeek && dto.daysOfWeek.length > 0 ? dto.daysOfWeek.join(',') : null,
      },
      include: { teacher: true, branch: true },
    });

    return this.convertToDto(group);
  }

  async deleteGroup(id: number) {
    const group = await this.prisma.group.findUnique({ where: { id: BigInt(id) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Guruh topilmadi: ${id}`);
    }

    await this.prisma.group.update({
      where: { id: group.id },
      data: { deleted: true },
    });
  }

  async getGroupsByTeacher(teacherId: number, year?: number, month?: number) {
    const groups = await this.prisma.group.findMany({
      where: { teacherId: BigInt(teacherId), deleted: false },
      include: { teacher: true, branch: true },
    });

    return Promise.all(groups.map((group) => this.convertToDtoWithStudentPayments(group, year, month)));
  }

  async searchGroupsByName(branchId: number, name: string) {
    const groups = await this.prisma.group.findMany({
      where: {
        branchId: BigInt(branchId),
        deleted: false,
        name: { contains: name.trim(), mode: 'insensitive' },
      },
      include: { teacher: true, branch: true },
    });

    return Promise.all(groups.map((group) => this.convertToDto(group)));
  }

  private async convertToDto(group: {
    id: bigint;
    name: string;
    description: string | null;
    teacherId: bigint | null;
    teacher: { firstName: string; lastName: string } | null;
    branchId: bigint;
    branch: { name: string };
    startTime: string | null;
    endTime: string | null;
    daysOfWeek: string | null;
    createdAt: Date;
  }) {
    const studentCount = await this.prisma.enrollment.count({ where: { groupId: group.id } });

    return {
      id: toId(group.id),
      name: group.name,
      description: group.description,
      teacherId: toId(group.teacherId),
      teacherName: group.teacher ? `${group.teacher.firstName} ${group.teacher.lastName}` : null,
      branchId: toId(group.branchId),
      branchName: group.branch.name,
      studentPayments: [] as Array<{
        studentId: number | null;
        studentName: string;
        phoneNumber: string | null;
        parentPhoneNumber: string | null;
        totalPaidInMonth: number;
        tuitionFee: number;
        teacherSalaryAmount: number;
        paymentDayOfMonth: number | null;
        remainingAmount: number;
        paymentStatus: string;
        enrollmentId: number | null;
      }>,
      createdAt: group.createdAt,
      startTime: group.startTime,
      endTime: group.endTime,
      daysOfWeek: group.daysOfWeek ? group.daysOfWeek.split(',') : [],
      studentCount,
    };
  }

  private async convertToDtoWithStudentPayments(
    group: {
      id: bigint;
      name: string;
      description: string | null;
      teacherId: bigint | null;
      teacher: { firstName: string; lastName: string } | null;
      branchId: bigint;
      branch: { name: string };
      startTime: string | null;
      endTime: string | null;
      daysOfWeek: string | null;
      createdAt: Date;
    },
    year?: number,
    month?: number,
  ) {
    const now = new Date();
    const targetYear = year ?? now.getUTCFullYear();
    const targetMonth = month ?? now.getUTCMonth() + 1;

    const dto = await this.convertToDto(group);

    const start = new Date(Date.UTC(targetYear, targetMonth - 1, 1));
    const end = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

    const enrollments = await this.prisma.enrollment.findMany({
      where: { groupId: group.id },
      include: {
        student: true,
      },
    });

    const studentPayments = await Promise.all(
      enrollments.map(async (enrollment) => {
        const total = await this.prisma.payment.aggregate({
          _sum: { amount: true },
          where: {
            studentId: enrollment.studentId,
            groupId: group.id,
            paymentDate: { gte: start, lte: end },
          },
        });

        const totalPaid = toNumber(total._sum.amount ?? 0);
        const tuitionFee = toNumber(enrollment.tuitionFee);
        const remaining = Math.max(0, tuitionFee - totalPaid);

        let paymentStatus = 'PARTIAL';
        if (totalPaid === 0) {
          paymentStatus = 'UNPAID';
        } else if (totalPaid >= tuitionFee) {
          paymentStatus = 'PAID';
        }

        return {
          studentId: toId(enrollment.studentId),
          studentName: `${enrollment.student.firstName} ${enrollment.student.lastName}`,
          phoneNumber: enrollment.student.phoneNumber,
          parentPhoneNumber: enrollment.student.parentPhoneNumber,
          totalPaidInMonth: totalPaid,
          tuitionFee,
          teacherSalaryAmount: toNumber(enrollment.teacherSalaryAmount ?? 0),
          paymentDayOfMonth: enrollment.student.paymentDayOfMonth,
          remainingAmount: remaining,
          paymentStatus,
          enrollmentId: toId(enrollment.id),
        };
      }),
    );

    dto.studentPayments = studentPayments;
    return dto;
  }

  private async convertStudentToDto(
    student: {
      id: bigint;
      firstName: string;
      lastName: string;
      phoneNumber: string | null;
      branchId: bigint;
      branch?: { name: string } | null;
      createdAt: Date;
    },
    year: number,
    month: number,
  ) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const total = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: {
        studentId: student.id,
        paymentDate: { gte: start, lte: end },
      },
    });

    const expected = await this.prisma.enrollment.aggregate({
      _sum: { tuitionFee: true },
      where: { studentId: student.id, group: { deleted: false } },
    });

    const totalPaid = toNumber(total._sum.amount ?? 0);
    const expectedPayment = toNumber(expected._sum.tuitionFee ?? 0);
    const remaining = Math.max(0, expectedPayment - totalPaid);

    const lastPayment = await this.prisma.payment.findFirst({
      where: { studentId: student.id },
      orderBy: { createdAt: 'desc' },
    });

    return {
      id: toId(student.id),
      firstName: student.firstName,
      lastName: student.lastName,
      phoneNumber: student.phoneNumber,
      branchId: toId(student.branchId),
      branchName: student.branch?.name ?? null,
      createdAt: student.createdAt,
      hasPaidInMonth: totalPaid > 0,
      totalPaidInMonth: totalPaid,
      remainingAmount: remaining,
      paymentStatus: totalPaid === 0 ? 'UNPAID' : totalPaid >= expectedPayment ? 'PAID' : 'PARTIAL',
      lastPaymentDate: lastPayment?.createdAt ?? null,
      groups: [],
    };
  }
}

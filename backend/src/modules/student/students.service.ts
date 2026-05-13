import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Payment } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import { monthRange, parseYearMonthFallback } from '../../common/utils/date.util';
import { toId, toNumber } from '../../common/utils/format.util';
import { CreateStudentDto } from './dto/create-student.dto';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentsByBranch(branchId: number, year?: number, month?: number) {
    const period = this.resolvePeriod(year, month);

    const students = await this.prisma.student.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      include: { branch: true },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });

    const rows = await Promise.all(students.map((student) => this.convertToDto(student, period.year, period.month)));
    return rows;
  }

  async getStudentsByGroup(groupId: number, year?: number, month?: number) {
    const period = this.resolvePeriod(year, month);

    const enrollments = await this.prisma.enrollment.findMany({
      where: { groupId: BigInt(groupId) },
      include: {
        student: {
          include: { branch: true },
        },
      },
    });

    return Promise.all(
      enrollments.map((enrollment) => this.convertToDto(enrollment.student, period.year, period.month)),
    );
  }

  async getUnpaidStudents(branchId: number, year?: number, month?: number) {
    const period = this.resolvePeriod(year, month);

    const groups = await this.prisma.group.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      include: {
        enrollments: {
          include: {
            student: true,
          },
        },
      },
    });

    const today = new Date();
    const result: Array<{
      id: number | null;
      firstName: string;
      lastName: string;
      phoneNumber: string | null;
      parentPhoneNumber: string | null;
      remainingAmount: number;
      groupName: string;
      groupId: number | null;
    }> = [];

    for (const group of groups) {
      for (const enrollment of group.enrollments) {
        const student = enrollment.student;
        const tuitionFee = toNumber(enrollment.tuitionFee);

        const day = student.paymentDayOfMonth ?? 1;
        const expectedDueDate = this.safeDate(period.year, period.month, day);

        if (today < expectedDueDate) {
          continue;
        }

        const covered = await this.prisma.payment.findFirst({
          where: {
            studentId: student.id,
            groupId: group.id,
            paymentDueDate: {
              gte: expectedDueDate,
            },
          },
        });

        if (!covered) {
          result.push({
            id: toId(student.id),
            firstName: student.firstName,
            lastName: student.lastName,
            phoneNumber: student.phoneNumber,
            parentPhoneNumber: student.parentPhoneNumber,
            remainingAmount: tuitionFee,
            groupName: group.name,
            groupId: toId(group.id),
          });
        }
      }
    }

    return result;
  }

  async searchStudentsByName(branchId: number, name: string) {
    const period = this.resolvePeriod(undefined, undefined);
    const normalized = name.trim();

    const students = await this.prisma.student.findMany({
      where: {
        branchId: BigInt(branchId),
        deleted: false,
        OR: [
          { firstName: { contains: normalized, mode: 'insensitive' } },
          { lastName: { contains: normalized, mode: 'insensitive' } },
        ],
      },
      include: { branch: true },
    });

    return Promise.all(students.map((student) => this.convertToDto(student, period.year, period.month)));
  }

  async getStudentPaymentHistory(studentId: number) {
    const payments = await this.prisma.payment.findMany({
      where: { studentId: BigInt(studentId) },
      include: {
        student: true,
        group: true,
        branch: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => ({
      id: toId(payment.id),
      studentId: toId(payment.studentId),
      studentName: `${payment.student.firstName} ${payment.student.lastName}`,
      groupId: toId(payment.groupId),
      groupName: payment.group.name,
      amount: toNumber(payment.amount),
      description: payment.description,
      category: payment.category,
      status: payment.status,
      branchId: toId(payment.branchId),
      branchName: payment.branch.name,
      paymentDate: payment.paymentDate,
      paymentDueDate: payment.paymentDueDate,
      createdAt: payment.createdAt,
    }));
  }

  async getStudentGroups(studentId: number) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { studentId: BigInt(studentId) },
      include: {
        group: {
          include: { teacher: true, branch: true },
        },
      },
    });

    return enrollments.map((enrollment) => ({
      id: toId(enrollment.group.id),
      name: enrollment.group.name,
      description: enrollment.group.description,
      teacherId: toId(enrollment.group.teacherId),
      teacherName: enrollment.group.teacher
        ? `${enrollment.group.teacher.firstName} ${enrollment.group.teacher.lastName}`
        : null,
      branchId: toId(enrollment.group.branchId),
      branchName: enrollment.group.branch.name,
      studentPayments: [],
      createdAt: enrollment.group.createdAt,
      startTime: enrollment.group.startTime,
      endTime: enrollment.group.endTime,
      daysOfWeek: enrollment.group.daysOfWeek ? enrollment.group.daysOfWeek.split(',') : [],
      studentCount: 0,
    }));
  }

  async getStudentStatistics(branchId: number) {
    const allStudents = await this.prisma.student.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      include: { branch: true },
    });

    const period = this.resolvePeriod(undefined, undefined);

    let paidCount = 0;
    let unpaidCount = 0;
    let upcomingCount = 0;
    let overdueCount = 0;

    for (const student of allStudents) {
      const dto = await this.convertToDto(student, period.year, period.month);
      switch (dto.paymentStatus) {
        case 'PAID':
          paidCount += 1;
          break;
        case 'OVERDUE':
          overdueCount += 1;
          break;
        case 'UPCOMING':
          upcomingCount += 1;
          break;
        default:
          unpaidCount += 1;
          break;
      }
    }

    return {
      totalStudents: allStudents.length,
      paidStudents: paidCount,
      unpaidStudents: unpaidCount,
      upcomingStudents: upcomingCount,
      overdueStudents: overdueCount,
      paymentRate: allStudents.length > 0 ? (paidCount / allStudents.length) * 100 : 0,
    };
  }

  async getRecentStudents(branchId: number, limit: number) {
    const period = this.resolvePeriod(undefined, undefined);
    const students = await this.prisma.student.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      include: { branch: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return Promise.all(students.map((student) => this.convertToDto(student, period.year, period.month)));
  }

  async getStudentById(id: number) {
    const period = this.resolvePeriod(undefined, undefined);
    const student = await this.prisma.student.findUnique({
      where: { id: BigInt(id) },
      include: { branch: true },
    });

    if (!student || student.deleted) {
      throw new NotFoundException(`Student not found with id: ${id}`);
    }

    return this.convertToDto(student, period.year, period.month);
  }

  async getStudentByIdWithPeriod(id: number, year?: number, month?: number) {
    const period = this.resolvePeriod(year, month);

    const student = await this.prisma.student.findUnique({
      where: { id: BigInt(id) },
      include: { branch: true },
    });

    if (!student || student.deleted) {
      throw new NotFoundException(`Student not found with id: ${id}`);
    }

    return this.convertToDto(student, period.year, period.month);
  }

  async createStudent(dto: CreateStudentDto) {
    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const student = await this.prisma.student.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phoneNumber: dto.phoneNumber ?? null,
        parentPhoneNumber: dto.parentPhoneNumber ?? null,
        paymentDayOfMonth: dto.paymentDayOfMonth ?? null,
        branchId: branch.id,
      },
      include: { branch: true },
    });

    const period = this.resolvePeriod(undefined, undefined);
    return this.convertToDto(student, period.year, period.month);
  }

  async updateStudent(id: number, dto: CreateStudentDto) {
    const existing = await this.prisma.student.findUnique({ where: { id: BigInt(id) } });
    if (!existing || existing.deleted) {
      throw new NotFoundException(`Student not found with id: ${id}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const student = await this.prisma.student.update({
      where: { id: existing.id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phoneNumber: dto.phoneNumber ?? null,
        parentPhoneNumber: dto.parentPhoneNumber ?? null,
        paymentDayOfMonth: dto.paymentDayOfMonth ?? null,
        branchId: branch.id,
      },
      include: { branch: true },
    });

    const period = this.resolvePeriod(undefined, undefined);
    return this.convertToDto(student, period.year, period.month);
  }

  async updateStudentPaymentDayOfMonth(id: number, paymentDayOfMonth: number) {
    const existing = await this.prisma.student.findUnique({ where: { id: BigInt(id) } });
    if (!existing || existing.deleted) {
      throw new NotFoundException(`Student not found with id: ${id}`);
    }

    const student = await this.prisma.student.update({
      where: { id: existing.id },
      data: { paymentDayOfMonth },
      include: { branch: true },
    });

    const period = this.resolvePeriod(undefined, undefined);
    return this.convertToDto(student, period.year, period.month);
  }

  async deleteStudent(id: number) {
    const existing = await this.prisma.student.findUnique({ where: { id: BigInt(id) } });
    if (!existing || existing.deleted) {
      throw new NotFoundException(`O'quvchi topilmadi: ${id}`);
    }

    await this.prisma.student.update({
      where: { id: existing.id },
      data: { deleted: true },
    });
  }

  private resolvePeriod(year?: number, month?: number) {
    if (year !== undefined && month !== undefined) {
      return { year, month };
    }

    const now = new Date();
    if (now.getUTCDate() < 5) {
      const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
      return { year: prev.getUTCFullYear(), month: prev.getUTCMonth() + 1 };
    }

    return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
  }

  private safeDate(year: number, month: number, day: number) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1, Math.min(day, lastDay), 0, 0, 0));
  }

  private calculateNextDueDate(paymentDayOfMonth: number | null, year: number, month: number): Date | null {
    if (!paymentDayOfMonth) {
      return null;
    }

    const today = new Date();
    const dueDate = this.safeDate(year, month, paymentDayOfMonth);

    if (dueDate < today) {
      const nextMonthDate = new Date(Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth() + 1, 1));
      return this.safeDate(nextMonthDate.getUTCFullYear(), nextMonthDate.getUTCMonth() + 1, paymentDayOfMonth);
    }

    return dueDate;
  }

  private async convertToDto(
    student: {
      id: bigint;
      firstName: string;
      lastName: string;
      phoneNumber: string | null;
      parentPhoneNumber: string | null;
      branchId: bigint;
      paymentDayOfMonth: number | null;
      createdAt: Date;
      branch: { id: bigint; name: string };
    },
    year: number,
    month: number,
  ) {
    const [enrollments, paymentsThisMonth, expectedAggregate, lastPayment] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { studentId: student.id },
        include: { group: { include: { teacher: true } } },
      }),
      this.prisma.payment.findMany({
        where: {
          studentId: student.id,
          paymentDate: { gte: monthRange(year, month).start, lte: monthRange(year, month).end },
        },
      }),
      this.prisma.enrollment.aggregate({
        _sum: { tuitionFee: true },
        where: {
          studentId: student.id,
          group: { deleted: false },
        },
      }),
      this.prisma.payment.findFirst({
        where: { studentId: student.id },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const totalPaidInMonth = paymentsThisMonth.reduce((sum, payment) => sum + toNumber(payment.amount), 0);
    const expectedPayment = toNumber(expectedAggregate._sum.tuitionFee ?? 0);
    const remainingAmount = Math.max(0, expectedPayment - totalPaidInMonth);
    const hasPaidInMonth = totalPaidInMonth > 0;
    const nextDueDate = this.calculateNextDueDate(student.paymentDayOfMonth, year, month);

    let paymentStatus = 'UNPAID';
    if (totalPaidInMonth >= expectedPayment && expectedPayment > 0) {
      paymentStatus = 'PAID';
    } else if (!nextDueDate) {
      paymentStatus = hasPaidInMonth ? 'PARTIAL' : 'UNPAID';
    } else {
      const today = new Date();
      if (today < nextDueDate) {
        paymentStatus = hasPaidInMonth ? 'PARTIAL' : 'UPCOMING';
      } else {
        const diff = Math.floor((today.getTime() - nextDueDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diff >= 7) {
          paymentStatus = 'OVERDUE';
        } else {
          paymentStatus = hasPaidInMonth ? 'PARTIAL' : 'UNPAID';
        }
      }
    }

    return {
      id: toId(student.id),
      firstName: student.firstName,
      lastName: student.lastName,
      phoneNumber: student.phoneNumber,
      parentPhoneNumber: student.parentPhoneNumber,
      branchId: toId(student.branchId),
      branchName: student.branch?.name ?? null,
      createdAt: student.createdAt,
      groups: enrollments.map((enrollment) => ({
        id: toId(enrollment.group.id),
        name: enrollment.group.name,
        tuitionFee: toNumber(enrollment.tuitionFee),
        teacherName: enrollment.group.teacher
          ? `${enrollment.group.teacher.firstName} ${enrollment.group.teacher.lastName}`
          : null,
        enrollmentId: toId(enrollment.id),
      })),
      hasPaidInMonth,
      totalPaidInMonth,
      remainingAmount,
      paymentStatus,
      lastPaymentDate: lastPayment?.createdAt ?? null,
      paymentDayOfMonth: student.paymentDayOfMonth,
      nextDueDate,
    };
  }
}



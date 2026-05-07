import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { CreateSalaryPaymentDto } from './dto/create-salary-payment.dto';

@Injectable()
export class TeacherSalaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getTeacherBranchId(teacherId: number): Promise<number> {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: BigInt(teacherId), deleted: false },
    });
    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${teacherId}`);
    }
    return Number(teacher.branchId);
  }

  async calculateTeacherSalary(teacherId: number, year: number, month: number) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: BigInt(teacherId), deleted: false },
      include: { branch: true },
    });
    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${teacherId}`);
    }

    const teacherGroups = await this.prisma.group.findMany({
      where: { teacherId: teacher.id, deleted: false },
      include: { enrollments: { include: { student: true } } },
    });

    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const groupInfos: any[] = [];
    let totalSalary = 0;
    let totalPaidStudents = 0;

    for (const group of teacherGroups) {
      let paidStudentCount = 0;
      let groupSalaryAmount = 0;

      for (const enrollment of group.enrollments) {
        const teacherSalaryPerStudent = toNumber(enrollment.teacherSalaryAmount ?? 0);

        const studentGroupPayment = await this.prisma.payment.aggregate({
          _sum: { amount: true },
          where: {
            studentId: enrollment.studentId,
            groupId: group.id,
            paymentDate: { gte: start, lte: end },
          },
        });

        const paid = toNumber(studentGroupPayment._sum.amount ?? 0);
        if (paid > 0) {
          paidStudentCount += 1;
          groupSalaryAmount += teacherSalaryPerStudent;
        }
      }

      totalPaidStudents += paidStudentCount;
      totalSalary += groupSalaryAmount;

      groupInfos.push({
        groupId: toId(group.id),
        groupName: group.name,
        studentCount: paidStudentCount,
        totalGroupPayments: groupSalaryAmount,
        totalStudentsInGroup: group.enrollments.length,
        groupPrice: 0,
      });
    }

    const alreadyPaidAgg = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: {
        teacherId: teacher.id,
        year,
        month,
      },
    });

    const alreadyPaid = toNumber(alreadyPaidAgg._sum.amount ?? 0);
    const remainingAmount = Math.max(0, totalSalary - alreadyPaid);

    return {
      teacherId: toId(teacher.id),
      teacherName: `${teacher.firstName} ${teacher.lastName}`,
      year,
      month,
      baseSalary: 0,
      paymentBasedSalary: totalSalary,
      totalSalary,
      totalStudentPayments: 0,
      totalStudents: totalPaidStudents,
      alreadyPaid,
      remainingAmount,
      branchId: toId(teacher.branchId),
      branchName: teacher.branch.name,
      groups: groupInfos,
    };
  }

  async calculateSalariesForBranch(branchId: number, year: number, month: number) {
    const teachers = await this.prisma.teacher.findMany({
      where: { branchId: BigInt(branchId), deleted: false },
      orderBy: { createdAt: 'asc' },
    });

    return Promise.all(teachers.map((teacher) => this.calculateTeacherSalary(Number(teacher.id), year, month)));
  }

  async createSalaryPayment(dto: CreateSalaryPaymentDto) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: BigInt(dto.teacherId), deleted: false },
      include: { branch: true },
    });
    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${dto.teacherId}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    if (dto.amount <= 0) {
      throw new BadRequestException("To'lov miqdori 0 dan katta bo'lishi kerak!");
    }

    const payment = await this.prisma.teacherSalaryPayment.create({
      data: {
        teacherId: teacher.id,
        year: dto.year,
        month: dto.month,
        amount: dto.amount,
        description: dto.description ?? null,
        branchId: branch.id,
      },
      include: { teacher: true, branch: true },
    });

    return this.convertPaymentToDto(payment);
  }

  async getSalaryPaymentsByBranch(branchId: number) {
    const payments = await this.prisma.teacherSalaryPayment.findMany({
      where: { branchId: BigInt(branchId) },
      include: { teacher: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.convertPaymentToDto(payment));
  }

  async getSalaryPaymentsByTeacher(teacherId: number) {
    const payments = await this.prisma.teacherSalaryPayment.findMany({
      where: { teacherId: BigInt(teacherId) },
      include: { teacher: true, branch: true },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
    });

    return payments.map((payment) => this.convertPaymentToDto(payment));
  }

  async getPaymentsForTeacherAndMonth(teacherId: number, year: number, month: number) {
    const payments = await this.prisma.teacherSalaryPayment.findMany({
      where: { teacherId: BigInt(teacherId), year, month },
      include: { teacher: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.convertPaymentToDto(payment));
  }

  async getTeacherSalaryHistory(teacherId: number) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: BigInt(teacherId), deleted: false },
      include: { branch: true },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher not found with id: ${teacherId}`);
    }

    const pairs = await this.prisma.teacherSalaryPayment.findMany({
      where: { teacherId: teacher.id },
      select: { year: true, month: true },
      distinct: ['year', 'month'],
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });

    const history: any[] = [];

    for (const pair of pairs) {
      const calculation = await this.calculateTeacherSalary(teacherId, pair.year, pair.month);

      const totalPaidAgg = await this.prisma.teacherSalaryPayment.aggregate({
        _sum: { amount: true },
        where: { teacherId: teacher.id, year: pair.year, month: pair.month },
      });

      const lastPayment = await this.prisma.teacherSalaryPayment.findFirst({
        where: { teacherId: teacher.id, year: pair.year, month: pair.month },
        orderBy: { createdAt: 'desc' },
      });

      const paymentCount = await this.prisma.teacherSalaryPayment.count({
        where: { teacherId: teacher.id, year: pair.year, month: pair.month },
      });

      const totalPaid = toNumber(totalPaidAgg._sum.amount ?? 0);
      const remainingAmount = Math.max(0, calculation.totalSalary - totalPaid);

      history.push({
        teacherId: toId(teacher.id),
        teacherName: `${teacher.firstName} ${teacher.lastName}`,
        year: pair.year,
        month: pair.month,
        totalSalary: calculation.totalSalary,
        totalPaid,
        remainingAmount,
        isFullyPaid: remainingAmount === 0,
        lastPaymentDate: lastPayment?.createdAt ?? null,
        paymentCount,
      });
    }

    return history;
  }

  async getRemainingAmountForTeacher(teacherId: number, year: number, month: number) {
    const calculation = await this.calculateTeacherSalary(teacherId, year, month);
    return calculation.remainingAmount;
  }

  async getSalaryPaymentById(paymentId: number) {
    const payment = await this.prisma.teacherSalaryPayment.findUnique({
      where: { id: BigInt(paymentId) },
      include: { teacher: true, branch: true },
    });
    if (!payment) {
      throw new NotFoundException(`Salary payment not found with id: ${paymentId}`);
    }
    return this.convertPaymentToDto(payment);
  }

  async deleteSalaryPayment(paymentId: number) {
    const payment = await this.prisma.teacherSalaryPayment.findUnique({ where: { id: BigInt(paymentId) } });
    if (!payment) {
      throw new NotFoundException(`Salary payment not found with id: ${paymentId}`);
    }

    await this.prisma.teacherSalaryPayment.delete({ where: { id: payment.id } });
  }

  private convertPaymentToDto(payment: {
    id: bigint;
    teacherId: bigint;
    year: number;
    month: number;
    amount: any;
    description: string | null;
    branchId: bigint;
    createdAt: Date;
    teacher: { firstName: string; lastName: string };
    branch: { name: string };
  }) {
    return {
      id: toId(payment.id),
      teacherId: toId(payment.teacherId),
      teacherName: `${payment.teacher.firstName} ${payment.teacher.lastName}`,
      year: payment.year,
      month: payment.month,
      amount: toNumber(payment.amount),
      description: payment.description,
      branchId: toId(payment.branchId),
      branchName: payment.branch.name,
      createdAt: payment.createdAt,
    };
  }
}

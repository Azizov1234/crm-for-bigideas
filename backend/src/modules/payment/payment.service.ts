import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentCategory, PaymentStatus, Prisma, StudentBillStatus } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/payment.dto';

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) {}

  private branchWhere(branchId: number | null) {
    if (branchId === null) {
      return {};
    }

    return { branchId: BigInt(branchId) };
  }

  async getPaymentsByBranch(branchId: number) {
    const payments = await this.prisma.payment.findMany({
      where: { branchId: BigInt(branchId) },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.toDto(payment));
  }

  async getPaymentsByBranchAndCategory(branchId: number, category: string) {
    const cat = category.toUpperCase() as PaymentCategory;
    const payments = await this.prisma.payment.findMany({
      where: { branchId: BigInt(branchId), category: cat },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.toDto(payment));
  }

  async getPaymentsByBranchAndCategoryAndMonth(branchId: number, category: string, year: number, month: number) {
    const cat = category.toUpperCase() as PaymentCategory;
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const payments = await this.prisma.payment.findMany({
      where: {
        branchId: BigInt(branchId),
        category: cat,
        paymentDate: { gte: start, lte: end },
      },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.toDto(payment));
  }

  async getPaymentsByStudent(studentId: number) {
    const payments = await this.prisma.payment.findMany({
      where: { studentId: BigInt(studentId) },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.toDto(payment));
  }

  async getPaymentById(id: number) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: BigInt(id) },
      include: { student: true, group: true, branch: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment not found with id: ${id}`);
    }

    return this.toDto(payment);
  }

  async createPayment(dto: CreatePaymentDto) {
    const student = await this.prisma.student.findUnique({ where: { id: BigInt(dto.studentId) } });
    if (!student || student.deleted) {
      throw new NotFoundException(`Student not found with id: ${dto.studentId}`);
    }

    const group = await this.prisma.group.findUnique({ where: { id: BigInt(dto.groupId) } });
    if (!group || group.deleted) {
      throw new NotFoundException(`Group not found with id: ${dto.groupId}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    if (dto.amount <= 0) {
      throw new BadRequestException("To'lov miqdori 0 dan katta bo'lishi kerak!");
    }

    const bill = dto.billId ? await this.validateBillForPayment(dto.billId, student.id, group.id, branch.id) : null;

    if (!bill) {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: {
          studentId_groupId: {
            studentId: student.id,
            groupId: group.id,
          },
        },
      });

      if (!enrollment) {
        throw new BadRequestException("O'quvchi bu guruhda yo'q!");
      }
    }

    const paymentDate = new Date(dto.paymentDate);
    const paymentDueDate = dto.paymentDueDate
      ? new Date(dto.paymentDueDate)
      : bill?.dueDate
        ? new Date(bill.dueDate)
        : null;

    const payment = await this.prisma.payment.create({
      data: {
        studentId: student.id,
        groupId: group.id,
        billId: bill?.id ?? null,
        amount: dto.amount,
        description: dto.description ?? null,
        category: dto.category.toUpperCase() as PaymentCategory,
        status: dto.status ?? PaymentStatus.COMPLETED,
        branchId: branch.id,
        paymentDate,
        paymentDueDate,
      },
      include: { student: true, group: true, branch: true },
    });

    if (payment.billId) {
      await this.syncBillPaymentState(payment.billId);
    }

    return this.toDto(payment);
  }

  async updatePayment(id: number, dto: UpdatePaymentDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: BigInt(id) },
      include: { student: true, group: true, branch: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment not found with id: ${id}`);
    }

    if (
      dto.amount === undefined &&
      dto.paymentDate === undefined &&
      dto.paymentDueDate === undefined
    ) {
      throw new BadRequestException(
        "Yangilash uchun kamida bitta maydon yuboring: amount, paymentDate yoki paymentDueDate",
      );
    }

    if (dto.amount !== undefined && dto.amount <= 0) {
      throw new BadRequestException("To'lov miqdori 0 dan katta bo'lishi kerak!");
    }

    const updateData: Prisma.PaymentUpdateInput = {};
    if (dto.amount !== undefined) {
      updateData.amount = dto.amount;
    }
    if (dto.paymentDate !== undefined) {
      updateData.paymentDate = new Date(dto.paymentDate);
    }
    if (dto.paymentDueDate !== undefined) {
      updateData.paymentDueDate = new Date(dto.paymentDueDate);
    }

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: updateData,
      include: { student: true, group: true, branch: true },
    });

    if (updated.billId) {
      await this.syncBillPaymentState(updated.billId);
    }

    return this.toDto(updated);
  }

  async deletePayment(id: number) {
    const payment = await this.prisma.payment.findUnique({ where: { id: BigInt(id) } });
    if (!payment) {
      throw new NotFoundException(`Payment not found with id: ${id}`);
    }

    await this.prisma.payment.delete({ where: { id: payment.id } });

    if (payment.billId) {
      await this.syncBillPaymentState(payment.billId);
    }
  }

  async getPaymentsByDateRange(branchId: number | null, startDate: Date, endDate: Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    const payments = await this.prisma.payment.findMany({
      where: {
        ...this.branchWhere(branchId),
        createdAt: { gte: start, lte: end },
      },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.toDto(payment));
  }

  async getPaymentsByMonth(branchId: number, year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const payments = await this.prisma.payment.findMany({
      where: {
        branchId: BigInt(branchId),
        paymentDate: { gte: start, lte: end },
      },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => this.toDto(payment));
  }

  async searchPaymentsByStudentName(branchId: number, studentName: string) {
    const payments = await this.prisma.payment.findMany({
      where: { branchId: BigInt(branchId) },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });

    const normalized = studentName.toLowerCase();
    return payments
      .filter((payment) =>
        `${payment.student.firstName} ${payment.student.lastName}`.toLowerCase().includes(normalized),
      )
      .map((payment) => this.toDto(payment));
  }

  async getRecentPayments(branchId: number, limit: number) {
    const payments = await this.prisma.payment.findMany({
      where: { branchId: BigInt(branchId) },
      include: { student: true, group: true, branch: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return payments.map((payment) => this.toDto(payment));
  }

  private async validateBillForPayment(
    billId: number,
    studentId: bigint,
    groupId: bigint,
    branchId: bigint,
  ) {
    const bill = await this.prisma.studentBill.findUnique({
      where: { id: BigInt(billId) },
      select: {
        id: true,
        studentId: true,
        groupId: true,
        branchId: true,
        dueDate: true,
        status: true,
      },
    });

    if (!bill) {
      throw new NotFoundException(`Student bill not found with id: ${billId}`);
    }

    if (bill.status === StudentBillStatus.CANCELLED) {
      throw new BadRequestException('Bekor qilingan bill uchun to\'lov qilib bo\'lmaydi');
    }

    if (bill.studentId !== studentId || bill.groupId !== groupId || bill.branchId !== branchId) {
      throw new BadRequestException("Bill ma'lumotlari student/group/branch bilan mos emas");
    }

    return bill;
  }

  private async syncBillPaymentState(billId: bigint) {
    const bill = await this.prisma.studentBill.findUnique({
      where: { id: billId },
      select: {
        id: true,
        amountDue: true,
        dueDate: true,
        status: true,
      },
    });

    if (!bill || bill.status === StudentBillStatus.CANCELLED) {
      return;
    }

    const paid = await this.prisma.payment.aggregate({
      where: {
        billId,
        status: PaymentStatus.COMPLETED,
      },
      _sum: { amount: true },
    });

    const amountDue = toNumber(bill.amountDue);
    const amountPaid = toNumber(paid._sum.amount ?? 0);
    const status = this.calculateBillStatus(amountDue, amountPaid, bill.dueDate);

    await this.prisma.studentBill.update({
      where: { id: bill.id },
      data: {
        amountPaid: new Prisma.Decimal(amountPaid),
        status,
      },
    });
  }

  private calculateBillStatus(amountDue: number, amountPaid: number, dueDate: Date | null) {
    if (amountDue <= 0 || amountPaid >= amountDue) {
      return StudentBillStatus.PAID;
    }

    if (dueDate && this.isPastDate(dueDate) && amountPaid < amountDue) {
      return StudentBillStatus.OVERDUE;
    }

    if (amountPaid > 0 && amountPaid < amountDue) {
      return StudentBillStatus.PARTIAL;
    }

    return StudentBillStatus.UNPAID;
  }

  private isPastDate(date: Date) {
    const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    const now = new Date();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return target < today;
  }

  private toDto(payment: {
    id: bigint;
    studentId: bigint;
    groupId: bigint;
    billId: bigint | null;
    amount: any;
    description: string | null;
    category: string;
    status: string;
    branchId: bigint;
    paymentDate: Date | null;
    paymentDueDate: Date | null;
    createdAt: Date;
    student: { firstName: string; lastName: string };
    group: { name: string };
    branch: { name: string };
  }) {
    return {
      id: toId(payment.id),
      studentId: toId(payment.studentId),
      studentName: `${payment.student.firstName} ${payment.student.lastName}`,
      groupId: toId(payment.groupId),
      groupName: payment.group.name,
      billId: toId(payment.billId),
      amount: toNumber(payment.amount),
      description: payment.description,
      category: payment.category,
      status: payment.status,
      branchId: toId(payment.branchId),
      branchName: payment.branch.name,
      paymentDate: payment.paymentDate,
      paymentDueDate: payment.paymentDueDate,
      createdAt: payment.createdAt,
    };
  }
}

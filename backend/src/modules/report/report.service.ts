import { Injectable } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toNumber } from '../../common/utils/format.util';

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  private branchWhere(branchId: number | null) {
    if (branchId === null) {
      return {};
    }

    return { branchId: BigInt(branchId) };
  }

  private dayRange(date: Date) {
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);
    return { start, end };
  }

  private monthRange(year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    return { start, end };
  }

  private completedPaymentRangeWhere(branchId: number | null, start: Date, end: Date) {
    return {
      ...this.branchWhere(branchId),
      status: PaymentStatus.COMPLETED,
      OR: [
        { paymentDate: { gte: start, lte: end } },
        {
          paymentDate: null,
          createdAt: { gte: start, lte: end },
        },
      ],
    };
  }

  async getDailyExpenseReport(branchId: number | null, date: Date) {
    const { start, end } = this.dayRange(date);

    const regularExpenses = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const salaryExpenses = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const regular = toNumber(regularExpenses._sum.amount ?? 0);
    const salary = toNumber(salaryExpenses._sum.amount ?? 0);

    return {
      date,
      branchId,
      regularExpenses: regular,
      salaryExpenses: salary,
      totalExpenses: regular + salary,
      type: 'DAILY_EXPENSE',
    };
  }

  async getMonthlyExpenseReport(branchId: number | null, year: number, month: number) {
    const { start, end } = this.monthRange(year, month);

    const regularExpenses = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const salaryExpenses = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), year, month },
    });

    const regular = toNumber(regularExpenses._sum.amount ?? 0);
    const salary = toNumber(salaryExpenses._sum.amount ?? 0);

    return {
      year,
      month,
      branchId,
      regularExpenses: regular,
      salaryExpenses: salary,
      totalExpenses: regular + salary,
      type: 'MONTHLY_EXPENSE',
    };
  }

  async getExpenseRangeReport(branchId: number | null, startDate: Date, endDate: Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    const regularExpenses = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const salaryExpenses = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const regular = toNumber(regularExpenses._sum.amount ?? 0);
    const salary = toNumber(salaryExpenses._sum.amount ?? 0);

    return {
      startDate,
      endDate,
      branchId,
      regularExpenses: regular,
      salaryExpenses: salary,
      totalExpenses: regular + salary,
      type: 'RANGE_EXPENSE',
    };
  }

  async getAllTimeExpenseReport(branchId: number | null) {
    const regularExpenses = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId) },
    });

    const salaryExpenses = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId) },
    });

    const regular = toNumber(regularExpenses._sum.amount ?? 0);
    const salary = toNumber(salaryExpenses._sum.amount ?? 0);

    return {
      branchId,
      regularExpenses: regular,
      salaryExpenses: salary,
      totalExpenses: regular + salary,
      type: 'ALL_TIME_EXPENSE',
    };
  }

  async getFinancialSummary(branchId: number | null, year: number, month: number) {
    const { start, end } = this.monthRange(year, month);

    const studentPayments = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: this.completedPaymentRangeWhere(branchId, start, end),
    });

    const productSales = await this.prisma.productSale.aggregate({
      _sum: { totalAmount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const regularExpenses = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const salaryPayments = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), year, month },
    });

    const student = toNumber(studentPayments._sum.amount ?? 0);
    const sales = toNumber(productSales._sum.totalAmount ?? 0);
    const regular = toNumber(regularExpenses._sum.amount ?? 0);
    const salary = toNumber(salaryPayments._sum.amount ?? 0);

    const totalIncome = student + sales;
    const totalExpenses = regular + salary;

    return {
      year,
      month,
      branchId,
      studentPayments: student,
      productSales: sales,
      totalIncome,
      regularExpenses: regular,
      salaryPayments: salary,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
      type: 'FINANCIAL_SUMMARY',
    };
  }

  async getFinancialSummaryRange(branchId: number | null, startDate: Date, endDate: Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    const studentPayments = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: this.completedPaymentRangeWhere(branchId, start, end),
    });

    const productSales = await this.prisma.productSale.aggregate({
      _sum: { totalAmount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const regularExpenses = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const salaryPayments = await this.prisma.teacherSalaryPayment.aggregate({
      _sum: { amount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const student = toNumber(studentPayments._sum.amount ?? 0);
    const sales = toNumber(productSales._sum.totalAmount ?? 0);
    const regular = toNumber(regularExpenses._sum.amount ?? 0);
    const salary = toNumber(salaryPayments._sum.amount ?? 0);

    const totalIncome = student + sales;
    const totalExpenses = regular + salary;

    return {
      startDate,
      endDate,
      branchId,
      studentPayments: student,
      productSales: sales,
      totalIncome,
      regularExpenses: regular,
      salaryPayments: salary,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
      type: 'FINANCIAL_SUMMARY_RANGE',
    };
  }

  async getDailyPaymentReport(branchId: number | null, date: Date) {
    const { start, end } = this.dayRange(date);

    const studentPayments = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: this.completedPaymentRangeWhere(branchId, start, end),
    });

    const productSales = await this.prisma.productSale.aggregate({
      _sum: { totalAmount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const student = toNumber(studentPayments._sum.amount ?? 0);
    const sales = toNumber(productSales._sum.totalAmount ?? 0);

    return {
      date,
      branchId,
      studentPayments: student,
      productSales: sales,
      totalIncome: student + sales,
      type: 'DAILY_PAYMENT',
    };
  }

  async getMonthlyPaymentReport(branchId: number | null, year: number, month: number) {
    const { start, end } = this.monthRange(year, month);

    const studentPayments = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: this.completedPaymentRangeWhere(branchId, start, end),
    });

    const productSales = await this.prisma.productSale.aggregate({
      _sum: { totalAmount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const student = toNumber(studentPayments._sum.amount ?? 0);
    const sales = toNumber(productSales._sum.totalAmount ?? 0);

    return {
      year,
      month,
      branchId,
      studentPayments: student,
      productSales: sales,
      totalIncome: student + sales,
      type: 'MONTHLY_PAYMENT',
    };
  }

  async getPaymentRangeReport(branchId: number | null, startDate: Date, endDate: Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    const studentPayments = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: this.completedPaymentRangeWhere(branchId, start, end),
    });

    const productSales = await this.prisma.productSale.aggregate({
      _sum: { totalAmount: true },
      where: { ...this.branchWhere(branchId), createdAt: { gte: start, lte: end } },
    });

    const student = toNumber(studentPayments._sum.amount ?? 0);
    const sales = toNumber(productSales._sum.totalAmount ?? 0);

    return {
      startDate,
      endDate,
      branchId,
      studentPayments: student,
      productSales: sales,
      totalIncome: student + sales,
      type: 'RANGE_PAYMENT',
    };
  }
}

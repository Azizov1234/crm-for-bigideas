import { Injectable, NotFoundException } from '@nestjs/common';
import { ExpenseCategory } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { CreateExpenseDto } from './dto/create-expense.dto';

@Injectable()
export class ExpenseService {
  constructor(private readonly prisma: PrismaService) {}

  async getExpensesByBranch(branchId: number) {
    const expenses = await this.prisma.expense.findMany({
      where: { branchId: BigInt(branchId) },
      include: { branch: true },
      orderBy: { createdAt: 'desc' },
    });
    return expenses.map((expense) => this.toDto(expense));
  }

  async getExpensesByMonth(branchId: number, year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const expenses = await this.prisma.expense.findMany({
      where: {
        branchId: BigInt(branchId),
        createdAt: { gte: start, lte: end },
      },
      include: { branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return expenses.map((expense) => this.toDto(expense));
  }

  async getExpensesByDate(branchId: number, date: Date) {
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);

    const expenses = await this.prisma.expense.findMany({
      where: {
        branchId: BigInt(branchId),
        createdAt: { gte: start, lte: end },
      },
      include: { branch: true },
      orderBy: { createdAt: 'desc' },
    });

    return expenses.map((expense) => this.toDto(expense));
  }

  async getMonthlyExpensesTotal(branchId: number, year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const total = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: {
        branchId: BigInt(branchId),
        createdAt: { gte: start, lte: end },
      },
    });

    return toNumber(total._sum.amount ?? 0);
  }

  async getDailyExpensesTotal(branchId: number, date: Date) {
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);

    const total = await this.prisma.expense.aggregate({
      _sum: { amount: true },
      where: {
        branchId: BigInt(branchId),
        createdAt: { gte: start, lte: end },
      },
    });

    return toNumber(total._sum.amount ?? 0);
  }

  async getExpenseById(id: number) {
    const expense = await this.prisma.expense.findUnique({
      where: { id: BigInt(id) },
      include: { branch: true },
    });

    if (!expense) {
      throw new NotFoundException(`Expense not found with id: ${id}`);
    }

    return this.toDto(expense);
  }

  async createExpense(dto: CreateExpenseDto) {
    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const expense = await this.prisma.expense.create({
      data: {
        description: dto.description ?? null,
        amount: dto.amount,
        category: dto.category,
        branchId: branch.id,
      },
      include: { branch: true },
    });

    return this.toDto(expense);
  }

  async updateExpense(id: number, dto: CreateExpenseDto) {
    const existing = await this.prisma.expense.findUnique({ where: { id: BigInt(id) } });
    if (!existing) {
      throw new NotFoundException(`Expense not found with id: ${id}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${dto.branchId}`);
    }

    const expense = await this.prisma.expense.update({
      where: { id: existing.id },
      data: {
        description: dto.description ?? null,
        amount: dto.amount,
        category: dto.category,
        branchId: branch.id,
      },
      include: { branch: true },
    });

    return this.toDto(expense);
  }

  async deleteExpense(id: number) {
    const existing = await this.prisma.expense.findUnique({ where: { id: BigInt(id) } });
    if (!existing) {
      throw new NotFoundException(`Expense not found with id: ${id}`);
    }

    await this.prisma.expense.delete({ where: { id: existing.id } });
  }

  async getMonthlyExpensesSummary(branchId: number, year: number, month: number) {
    const expenses = await this.getExpensesByMonth(branchId, year, month);
    const total = await this.getMonthlyExpensesTotal(branchId, year, month);

    return {
      expenses,
      total,
      count: expenses.length,
      year,
      month,
      branchId,
    };
  }

  async getDailyExpensesSummary(branchId: number, date: Date) {
    const expenses = await this.getExpensesByDate(branchId, date);
    const total = await this.getDailyExpensesTotal(branchId, date);

    return {
      expenses,
      total,
      count: expenses.length,
      date,
      branchId,
    };
  }

  private toDto(expense: {
    id: bigint;
    description: string | null;
    amount: any;
    category: ExpenseCategory;
    branchId: bigint;
    branch: { name: string };
    createdAt: Date;
  }) {
    return {
      id: toId(expense.id),
      description: expense.description,
      amount: toNumber(expense.amount),
      category: expense.category,
      branchId: toId(expense.branchId),
      branchName: expense.branch.name,
      createdAt: expense.createdAt,
    };
  }
}

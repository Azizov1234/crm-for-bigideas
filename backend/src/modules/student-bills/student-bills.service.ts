import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentStatus, Prisma, Role, StudentBillStatus } from '@prisma/client';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { PrismaService } from '../../core/prisma/prisma.service';
import { GenerateStudentBillsDto } from './dto/generate-student-bills.dto';
import { DebtorStatusFilter, GetDebtorsQueryDto } from './dto/get-debtors-query.dto';
import { UpdateStudentBillDto } from './dto/update-student-bill.dto';

type DebtRow = {
  id: bigint;
  studentId: bigint;
  groupId: bigint;
  branchId: bigint;
  year: number;
  month: number;
  amountDue: Prisma.Decimal;
  amountPaid: Prisma.Decimal;
  dueDate: Date | null;
  status: StudentBillStatus;
  student: {
    id: bigint;
    firstName: string;
    lastName: string;
    phoneNumber: string | null;
  };
  group: {
    id: bigint;
    name: string;
    teacher: { firstName: string; lastName: string } | null;
  };
  branch: { id: bigint; name: string };
};

type DebtorBill = {
  billId: number | null;
  year: number;
  month: number;
  groupId: number | null;
  groupName: string;
  teacherName: string | null;
  amountDue: number;
  amountPaid: number;
  debt: number;
  dueDate: Date | null;
  status: StudentBillStatus;
};

type DebtorItem = {
  studentId: number | null;
  studentName: string;
  phoneNumber: string | null;
  branchId: number | null;
  branchName: string;
  totalDebt: number;
  firstDebtMonth: string | null;
  bills: DebtorBill[];
};

@Injectable()
export class StudentBillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  async generateMonthlyBills(username: string, dto: GenerateStudentBillsDto) {
    const scopeBranchId = await this.resolveBranchScope(username, dto.branchId);
    const targetBranchId = scopeBranchId ?? null;
    const dueDateFallback = this.safeDate(dto.year, dto.month, 5);

    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        student: {
          deleted: false,
          ...(targetBranchId ? { branchId: BigInt(targetBranchId) } : {}),
        },
        group: {
          deleted: false,
          ...(targetBranchId ? { branchId: BigInt(targetBranchId) } : {}),
        },
      },
      select: {
        studentId: true,
        groupId: true,
        tuitionFee: true,
        student: {
          select: {
            branchId: true,
            paymentDayOfMonth: true,
          },
        },
      },
    });

    if (enrollments.length === 0) {
      return {
        year: dto.year,
        month: dto.month,
        branchId: targetBranchId,
        totalCandidates: 0,
        createdCount: 0,
      };
    }

    const rows = enrollments.map((enrollment) => {
      const paymentDay = enrollment.student.paymentDayOfMonth ?? 5;
      const dueDate = this.safeDate(dto.year, dto.month, paymentDay);
      const due = dueDate ?? dueDateFallback;
      const status =
        due && this.isPastDate(due) ? StudentBillStatus.OVERDUE : StudentBillStatus.UNPAID;

      return {
        studentId: enrollment.studentId,
        groupId: enrollment.groupId,
        branchId: enrollment.student.branchId,
        year: dto.year,
        month: dto.month,
        amountDue: enrollment.tuitionFee,
        amountPaid: new Prisma.Decimal(0),
        dueDate: due,
        status,
      };
    });

    const created = await this.prisma.studentBill.createMany({
      data: rows,
      skipDuplicates: true,
    });

    return {
      year: dto.year,
      month: dto.month,
      branchId: targetBranchId,
      totalCandidates: rows.length,
      createdCount: created.count,
    };
  }

  async getDebtors(username: string, query: GetDebtorsQueryDto) {
    const scopeBranchId = await this.resolveBranchScope(username, query.branchId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sortBy = query.sortBy ?? 'debt';
    const order = query.order ?? 'desc';

    const where: Prisma.StudentBillWhereInput = {
      student: { deleted: false },
      ...(scopeBranchId ? { branchId: BigInt(scopeBranchId) } : {}),
      ...(query.groupId ? { groupId: BigInt(query.groupId) } : {}),
      ...(query.teacherId ? { group: { teacherId: BigInt(query.teacherId) } } : {}),
      ...(query.year ? { year: query.year } : {}),
      ...(query.month ? { month: query.month } : {}),
      ...(query.status
        ? { status: query.status }
        : { status: { in: [...DebtorStatusFilter] } }),
    };

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      where.student = {
        deleted: false,
        OR: [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { phoneNumber: { contains: term, mode: 'insensitive' } },
        ],
      };
    }

    const bills = await this.prisma.studentBill.findMany({
      where,
      include: {
        student: true,
        group: {
          include: { teacher: true },
        },
        branch: true,
      },
      orderBy: [{ year: 'asc' }, { month: 'asc' }],
    });

    const grouped = this.groupDebtRows(bills);
    const sorted = this.sortDebtors(grouped, sortBy, order);
    const offset = (page - 1) * limit;
    const paged = sorted.slice(offset, offset + limit);

    const totalDebt = sorted.reduce((sum, item) => sum + item.totalDebt, 0);
    const overdueCount = sorted.reduce(
      (sum, item) =>
        sum + item.bills.filter((bill) => bill.status === StudentBillStatus.OVERDUE).length,
      0,
    );
    const oldestDebtMonth = this.findOldestDebtMonth(sorted);

    return {
      totalDebt,
      debtorsCount: sorted.length,
      overdueCount,
      oldestDebtMonth,
      page,
      limit,
      totalItems: sorted.length,
      items: paged,
    };
  }

  async getStudentDebtHistory(username: string, studentId: number) {
    const student = await this.getStudentWithAccess(username, studentId);

    const bills = await this.prisma.studentBill.findMany({
      where: {
        studentId: student.id,
        status: { not: StudentBillStatus.CANCELLED },
      },
      include: {
        group: {
          include: { teacher: true },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });

    const items = bills.map((bill) => {
      const amountDue = toNumber(bill.amountDue);
      const amountPaid = toNumber(bill.amountPaid);
      const debt = Math.max(0, amountDue - amountPaid);

      return {
        billId: toId(bill.id),
        year: bill.year,
        month: bill.month,
        monthKey: this.monthKey(bill.year, bill.month),
        groupId: toId(bill.groupId),
        groupName: bill.group?.name ?? "O'chirilgan guruh",
        teacherName: bill.group.teacher
          ? `${bill.group.teacher.firstName} ${bill.group.teacher.lastName}`
          : null,
        amountDue,
        amountPaid,
        debt,
        dueDate: bill.dueDate,
        status: bill.status,
      };
    });

    return {
      studentId: toId(student.id),
      studentName: `${student.firstName} ${student.lastName}`,
      phoneNumber: student.phoneNumber,
      items,
    };
  }

  async getStudentDebtDetails(username: string, studentId: number) {
    const student = await this.getStudentWithAccess(username, studentId);

    const bills = await this.prisma.studentBill.findMany({
      where: {
        studentId: student.id,
        status: { not: StudentBillStatus.CANCELLED },
      },
      include: {
        group: {
          include: { teacher: true },
        },
        branch: true,
      },
      orderBy: [{ year: 'asc' }, { month: 'asc' }],
    });

    const items = bills.map((bill) => {
      const amountDue = toNumber(bill.amountDue);
      const amountPaid = toNumber(bill.amountPaid);
      const debt = Math.max(0, amountDue - amountPaid);
      const monthKey = this.monthKey(bill.year, bill.month);

      return {
        billId: toId(bill.id),
        monthKey,
        year: bill.year,
        month: bill.month,
        groupId: toId(bill.groupId),
        groupName: bill.group?.name ?? "O'chirilgan guruh",
        teacherName: bill.group.teacher
          ? `${bill.group.teacher.firstName} ${bill.group.teacher.lastName}`
          : null,
        branchId: toId(bill.branchId),
        branchName: bill.branch.name,
        amountDue,
        amountPaid,
        debt,
        dueDate: bill.dueDate,
        status: bill.status,
        isUnpaidMonth: debt > 0,
      };
    });

    const debtItems = items.filter((item) => item.debt > 0);
    const totalDebt = debtItems.reduce((sum, item) => sum + item.debt, 0);
    const overdueMonthsCount = debtItems.filter((item) => item.status === StudentBillStatus.OVERDUE).length;
    const unpaidMonthsCount = debtItems.length;
    const firstDebtMonth = debtItems.length > 0 ? debtItems[0].monthKey : null;
    const lastDebtMonth = debtItems.length > 0 ? debtItems[debtItems.length - 1].monthKey : null;

    return {
      studentId: toId(student.id),
      studentName: `${student.firstName} ${student.lastName}`,
      phoneNumber: student.phoneNumber,
      totalDebt,
      unpaidMonthsCount,
      overdueMonthsCount,
      firstDebtMonth,
      lastDebtMonth,
      debtItems,
    };
  }

  async getDebtStats(username: string, query: GetDebtorsQueryDto) {
    const debtors = await this.getDebtors(username, {
      ...query,
      page: 1,
      limit: 100000,
      sortBy: query.sortBy ?? 'debt',
      order: query.order ?? 'desc',
    });

    const now = new Date();
    const currentMonthKey = this.monthKey(now.getUTCFullYear(), now.getUTCMonth() + 1);

    let currentMonthDebt = 0;
    for (const item of debtors.items) {
      for (const bill of item.bills) {
        if (this.monthKey(bill.year, bill.month) === currentMonthKey) {
          currentMonthDebt += bill.debt;
        }
      }
    }

    return {
      totalDebt: debtors.totalDebt,
      debtorsCount: debtors.debtorsCount,
      overdueCount: debtors.overdueCount,
      currentMonthDebt,
      oldestDebtMonth: debtors.oldestDebtMonth,
    };
  }

  async updateStudentBill(username: string, billId: number, dto: UpdateStudentBillDto) {
    const bill = await this.prisma.studentBill.findUnique({
      where: { id: BigInt(billId) },
      include: { branch: true },
    });

    if (!bill) {
      throw new NotFoundException(`Student bill not found with id: ${billId}`);
    }

    await this.branchAccessService.assertBranchAccess(username, Number(bill.branchId));

    const dueDate = dto.dueDate ? new Date(dto.dueDate) : bill.dueDate;
    const amountDue = toNumber(bill.amountDue);
    const amountPaid = toNumber(bill.amountPaid);

    const status =
      dto.status ??
      this.calculateBillStatus({
        amountDue,
        amountPaid,
        dueDate,
      });

    const updated = await this.prisma.studentBill.update({
      where: { id: bill.id },
      data: {
        dueDate,
        status,
      },
      include: {
        student: true,
        group: {
          include: { teacher: true },
        },
        branch: true,
      },
    });

    const debt = Math.max(0, toNumber(updated.amountDue) - toNumber(updated.amountPaid));
    return {
      id: toId(updated.id),
      studentId: toId(updated.studentId),
      studentName: `${updated.student.firstName} ${updated.student.lastName}`,
      groupId: toId(updated.groupId),
      groupName: updated.group.name,
      teacherName: updated.group.teacher
        ? `${updated.group.teacher.firstName} ${updated.group.teacher.lastName}`
        : null,
      branchId: toId(updated.branchId),
      branchName: updated.branch.name,
      year: updated.year,
      month: updated.month,
      amountDue: toNumber(updated.amountDue),
      amountPaid: toNumber(updated.amountPaid),
      debt,
      dueDate: updated.dueDate,
      status: updated.status,
    };
  }

  async syncBillPaymentState(billId: bigint) {
    const bill = await this.prisma.studentBill.findUnique({
      where: { id: billId },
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

    const amountPaid = toNumber(paid._sum.amount ?? 0);
    const amountDue = toNumber(bill.amountDue);
    const status = this.calculateBillStatus({
      amountDue,
      amountPaid,
      dueDate: bill.dueDate,
    });

    await this.prisma.studentBill.update({
      where: { id: bill.id },
      data: {
        amountPaid: new Prisma.Decimal(amountPaid),
        status,
      },
    });
  }

  private async resolveBranchScope(username: string, requestedBranchId?: number): Promise<number | null> {
    const currentUser = await this.branchAccessService.getCurrentUserByUsername(username);

    if (currentUser.role === Role.SUPER_ADMIN) {
      if (requestedBranchId !== undefined) {
        await this.ensureBranchExists(requestedBranchId);
        return requestedBranchId;
      }
      return null;
    }

    const currentBranchId = currentUser.branchId ? Number(currentUser.branchId) : null;
    if (!currentBranchId) {
      throw new ForbiddenException('Admin branch is not configured');
    }

    if (requestedBranchId !== undefined && requestedBranchId !== currentBranchId) {
      throw new ForbiddenException('Access denied');
    }

    return currentBranchId;
  }

  private async ensureBranchExists(branchId: number) {
    const branch = await this.prisma.branch.findUnique({
      where: { id: BigInt(branchId) },
      select: { id: true },
    });
    if (!branch) {
      throw new NotFoundException(`Branch not found with id: ${branchId}`);
    }
  }

  private async getStudentWithAccess(username: string, studentId: number) {
    const student = await this.prisma.student.findUnique({
      where: { id: BigInt(studentId) },
      select: { id: true, deleted: true, branchId: true, firstName: true, lastName: true, phoneNumber: true },
    });

    if (!student || student.deleted) {
      throw new NotFoundException(`Student not found with id: ${studentId}`);
    }

    await this.branchAccessService.assertBranchAccess(username, Number(student.branchId));
    return student;
  }

  private groupDebtRows(rows: DebtRow[]): DebtorItem[] {
    const map = new Map<string, DebtorItem>();

    for (const row of rows) {
      const amountDue = toNumber(row.amountDue);
      const amountPaid = toNumber(row.amountPaid);
      const debt = Math.max(0, amountDue - amountPaid);

      if (debt <= 0 || row.status === StudentBillStatus.PAID || row.status === StudentBillStatus.CANCELLED) {
        continue;
      }

      const key = row.studentId.toString();
      if (!map.has(key)) {
        map.set(key, {
          studentId: toId(row.studentId),
          studentName: `${row.student.firstName} ${row.student.lastName}`,
          phoneNumber: row.student.phoneNumber,
          branchId: toId(row.branchId),
          branchName: row.branch.name,
          totalDebt: 0,
          firstDebtMonth: null,
          bills: [],
        });
      }

      const item = map.get(key)!;
      item.totalDebt += debt;
      const ym = this.monthKey(row.year, row.month);
      if (item.firstDebtMonth === null || ym < item.firstDebtMonth) {
        item.firstDebtMonth = ym;
      }

      item.bills.push({
        billId: toId(row.id),
        year: row.year,
        month: row.month,
        groupId: toId(row.groupId),
        groupName: row.group?.name ?? "O'chirilgan guruh",
        teacherName: row.group.teacher
          ? `${row.group.teacher.firstName} ${row.group.teacher.lastName}`
          : null,
        amountDue,
        amountPaid,
        debt,
        dueDate: row.dueDate,
        status: row.status,
      });
    }

    return [...map.values()];
  }

  private sortDebtors(items: DebtorItem[], sortBy: 'debt' | 'name' | 'month', order: 'asc' | 'desc') {
    const factor = order === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      if (sortBy === 'name') {
        return a.studentName.localeCompare(b.studentName) * factor;
      }
      if (sortBy === 'month') {
        const left = a.firstDebtMonth ?? '9999-99';
        const right = b.firstDebtMonth ?? '9999-99';
        return left.localeCompare(right) * factor;
      }
      return (a.totalDebt - b.totalDebt) * factor;
    });
  }

  private findOldestDebtMonth(items: DebtorItem[]) {
    let oldest: string | null = null;
    for (const item of items) {
      if (!item.firstDebtMonth) {
        continue;
      }
      if (!oldest || item.firstDebtMonth < oldest) {
        oldest = item.firstDebtMonth;
      }
    }
    return oldest;
  }

  private monthKey(year: number, month: number) {
    return `${year}-${String(month).padStart(2, '0')}`;
  }

  private safeDate(year: number, month: number, day: number) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const normalizedDay = Math.min(Math.max(day, 1), lastDay);
    return new Date(Date.UTC(year, month - 1, normalizedDay, 0, 0, 0, 0));
  }

  private isPastDate(value: Date) {
    const date = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 0, 0, 0, 0));
    const today = new Date();
    const todayStart = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 0, 0, 0, 0),
    );
    return date.getTime() < todayStart.getTime();
  }

  private calculateBillStatus(params: {
    amountDue: number;
    amountPaid: number;
    dueDate: Date | null;
  }) {
    const { amountDue, amountPaid, dueDate } = params;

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
}

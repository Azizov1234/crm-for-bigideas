import { Injectable, NotFoundException } from '@nestjs/common';
import { ProductCategory } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import { toId, toNumber } from '../../common/utils/format.util';
import { CreateProductSaleDto } from './dto/create-product-sale.dto';

@Injectable()
export class ProductSaleService {
  constructor(private readonly prisma: PrismaService) {}

  private branchWhere(branchId: number | null) {
    if (branchId === null) {
      return {};
    }

    return { branchId: BigInt(branchId) };
  }

  async getAllSalesByBranch(branchId: number) {
    const sales = await this.prisma.productSale.findMany({
      where: { branchId: BigInt(branchId) },
      include: { branch: true, student: true },
      orderBy: { createdAt: 'desc' },
    });

    return sales.map((sale) => this.toDto(sale));
  }

  async getSaleById(id: number) {
    const sale = await this.prisma.productSale.findUnique({
      where: { id: BigInt(id) },
      include: { branch: true, student: true },
    });
    if (!sale) {
      throw new NotFoundException(`Mahsulot sotilishi topilmadi: ${id}`);
    }
    return this.toDto(sale);
  }

  async getSalesByCategory(branchId: number, category: string) {
    const cat = category.toUpperCase() as ProductCategory;
    const sales = await this.prisma.productSale.findMany({
      where: { branchId: BigInt(branchId), category: cat },
      include: { branch: true, student: true },
      orderBy: { createdAt: 'desc' },
    });
    return sales.map((sale) => this.toDto(sale));
  }

  async getSalesByStudent(studentId: number) {
    const sales = await this.prisma.productSale.findMany({
      where: { studentId: BigInt(studentId) },
      include: { branch: true, student: true },
      orderBy: { createdAt: 'desc' },
    });
    return sales.map((sale) => this.toDto(sale));
  }

  async getSalesByDateRange(branchId: number | null, startDate: Date, endDate: Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    const sales = await this.prisma.productSale.findMany({
      where: {
        ...this.branchWhere(branchId),
        createdAt: { gte: start, lte: end },
      },
      include: { branch: true, student: true },
      orderBy: { createdAt: 'desc' },
    });

    return sales.map((sale) => this.toDto(sale));
  }

  async getSalesSummary(branchId: number, year?: number, month?: number) {
    if (year && month) {
      const start = new Date(Date.UTC(year, month - 1, 1));
      const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
      const total = await this.prisma.productSale.aggregate({
        _sum: { totalAmount: true },
        where: { branchId: BigInt(branchId), createdAt: { gte: start, lte: end } },
      });

      return {
        totalRevenue: toNumber(total._sum.totalAmount ?? 0),
        year,
        month,
        branchId,
      };
    }

    const total = await this.prisma.productSale.aggregate({
      _sum: { totalAmount: true },
      where: { branchId: BigInt(branchId) },
    });

    return {
      totalRevenue: toNumber(total._sum.totalAmount ?? 0),
      branchId,
    };
  }

  async getCategorySummary(branchId: number) {
    const summary: Record<string, { revenue: number }> = {};

    for (const category of Object.values(ProductCategory)) {
      const total = await this.prisma.productSale.aggregate({
        _sum: { totalAmount: true },
        where: {
          branchId: BigInt(branchId),
          category,
        },
      });

      summary[category] = {
        revenue: toNumber(total._sum.totalAmount ?? 0),
      };
    }

    return summary;
  }

  async createSale(dto: CreateProductSaleDto) {
    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Filial topilmadi: ${dto.branchId}`);
    }

    let studentId: bigint | null = null;
    if (dto.studentId !== undefined && dto.studentId !== null) {
      const student = await this.prisma.student.findUnique({ where: { id: BigInt(dto.studentId) } });
      if (!student || student.deleted) {
        throw new NotFoundException(`O'quvchi topilmadi: ${dto.studentId}`);
      }
      studentId = student.id;
    }

    const totalAmount = dto.unitPrice * dto.quantity;
    const sale = await this.prisma.productSale.create({
      data: {
        productName: dto.productName,
        description: dto.description ?? null,
        quantity: dto.quantity,
        unitPrice: dto.unitPrice,
        totalAmount,
        category: dto.category,
        branchId: branch.id,
        studentId,
      },
      include: { branch: true, student: true },
    });

    return this.toDto(sale);
  }

  async updateSale(id: number, dto: CreateProductSaleDto) {
    const existing = await this.prisma.productSale.findUnique({ where: { id: BigInt(id) } });
    if (!existing) {
      throw new NotFoundException(`Mahsulot sotilishi topilmadi: ${id}`);
    }

    const branch = await this.prisma.branch.findUnique({ where: { id: BigInt(dto.branchId) } });
    if (!branch) {
      throw new NotFoundException(`Filial topilmadi: ${dto.branchId}`);
    }

    let studentId: bigint | null = null;
    if (dto.studentId !== undefined && dto.studentId !== null) {
      const student = await this.prisma.student.findUnique({ where: { id: BigInt(dto.studentId) } });
      if (!student || student.deleted) {
        throw new NotFoundException(`O'quvchi topilmadi: ${dto.studentId}`);
      }
      studentId = student.id;
    }

    const totalAmount = dto.unitPrice * dto.quantity;

    const sale = await this.prisma.productSale.update({
      where: { id: existing.id },
      data: {
        productName: dto.productName,
        description: dto.description ?? null,
        quantity: dto.quantity,
        unitPrice: dto.unitPrice,
        totalAmount,
        category: dto.category,
        branchId: branch.id,
        studentId,
      },
      include: { branch: true, student: true },
    });

    return this.toDto(sale);
  }

  async deleteSale(id: number) {
    const existing = await this.prisma.productSale.findUnique({ where: { id: BigInt(id) } });
    if (!existing) {
      throw new NotFoundException(`Mahsulot sotilishi topilmadi: ${id}`);
    }

    await this.prisma.productSale.delete({ where: { id: existing.id } });
  }

  private toDto(sale: {
    id: bigint;
    productName: string;
    description: string | null;
    quantity: number;
    unitPrice: any;
    totalAmount: any;
    category: ProductCategory;
    branchId: bigint;
    branch: { name: string };
    studentId: bigint | null;
    student: { firstName: string; lastName: string } | null;
    createdAt: Date;
  }) {
    return {
      id: toId(sale.id),
      productName: sale.productName,
      description: sale.description,
      quantity: sale.quantity,
      unitPrice: toNumber(sale.unitPrice),
      totalAmount: toNumber(sale.totalAmount),
      category: sale.category,
      branchId: toId(sale.branchId),
      branchName: sale.branch.name,
      studentId: toId(sale.studentId),
      studentName: sale.student ? `${sale.student.firstName} ${sale.student.lastName}` : null,
      createdAt: sale.createdAt,
    };
  }
}

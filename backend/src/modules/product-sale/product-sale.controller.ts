import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  ParseEnumPipe,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ProductCategory, Role } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseDatePipe } from '../../common/pipes/parse-date.pipe';
import { ParseOptionalIntRangePipe } from '../../common/pipes/parse-optional-int-range.pipe';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { ensureValidDateRange, ensureYearMonthPair } from '../../common/utils/date.util';
import { CreateProductSaleDto } from './dto/create-product-sale.dto';
import { ProductSaleService } from './product-sale.service';

@Controller('product-sales')
@UseGuards(AuthGuard)
@ApiTags('Product Sales')
@ApiBearerAuth()
export class ProductSaleController {
  constructor(
    private readonly productSaleService: ProductSaleService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  private async resolveBranchScope(username: string, requestedBranchId: number | undefined) {
    if (requestedBranchId !== undefined) {
      await this.branchAccessService.assertBranchAccess(username, requestedBranchId);
      return requestedBranchId;
    }

    const currentUser = await this.branchAccessService.getCurrentUserByUsername(username);
    if (currentUser.role === Role.SUPER_ADMIN) {
      return null;
    }

    if (currentUser.branchId === null) {
      throw new ForbiddenException('Admin user is not assigned to a branch');
    }

    return Number(currentUser.branchId);
  }

  @Get()
  async getAllSalesByBranch(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.productSaleService.getAllSalesByBranch(branchId);
  }

  @Get('by-category')
  async getSalesByCategory(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('category', new ParseEnumPipe(ProductCategory)) category: ProductCategory,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.productSaleService.getSalesByCategory(branchId, category);
  }

  @Get('by-student/:studentId')
  async getSalesByStudent(
    @Param('studentId', ParsePositiveIntPipe) studentId: number,
    @CurrentUser('username') username: string,
  ) {
    const sales = await this.productSaleService.getSalesByStudent(studentId);
    if (sales.length > 0) {
      await this.branchAccessService.assertBranchAccess(username, sales[0].branchId);
    }
    return sales;
  }

  @Get('by-date-range')
  async getSalesByDateRange(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveBranchScope(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.productSaleService.getSalesByDateRange(resolvedBranchId, startDate, endDate);
  }

  @Get('summary')
  async getSalesSummary(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureYearMonthPair(year, month);
    return this.productSaleService.getSalesSummary(branchId, year, month);
  }

  @Get('category-summary')
  async getCategorySummary(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.productSaleService.getCategorySummary(branchId);
  }

  @Get(':id(\\d+)')
  async getSaleById(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const sale = await this.productSaleService.getSaleById(id);
    await this.branchAccessService.assertBranchAccess(username, sale.branchId);
    return sale;
  }

  @Post()
  async createSale(@Body() dto: CreateProductSaleDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.productSaleService.createSale(dto);
  }

  @Put(':id(\\d+)')
  async updateSale(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: CreateProductSaleDto,
    @CurrentUser('username') username: string,
  ) {
    const existing = await this.productSaleService.getSaleById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.productSaleService.updateSale(id, dto);
  }

  @Delete(':id(\\d+)')
  async deleteSale(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const sale = await this.productSaleService.getSaleById(id);
    await this.branchAccessService.assertBranchAccess(username, sale.branchId);
    await this.productSaleService.deleteSale(id);
    return {};
  }
}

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
import { PaymentCategory, Role } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseDatePipe } from '../../common/pipes/parse-date.pipe';
import { ParseIntRangePipe } from '../../common/pipes/parse-int-range.pipe';
import { ParseOptionalIntRangePipe } from '../../common/pipes/parse-optional-int-range.pipe';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { ensureValidDateRange, ensureYearMonthPair } from '../../common/utils/date.util';
import { StudentsService } from '../student/students.service';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/payment.dto';
import { PaymentService } from './payment.service';

@Controller('payments')
@UseGuards(AuthGuard)
@ApiTags('Payments')
@ApiBearerAuth()
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly studentService: StudentsService,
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
  async getPaymentsByBranch(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.paymentService.getPaymentsByBranch(branchId);
  }

  @Get('by-category')
  async getPaymentsByCategory(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('category', new ParseEnumPipe(PaymentCategory)) category: PaymentCategory,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.paymentService.getPaymentsByBranchAndCategory(branchId, category);
  }

  @Get('by-category-and-month')
  async getPaymentsByCategoryAndMonth(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('category', new ParseEnumPipe(PaymentCategory)) category: PaymentCategory,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.paymentService.getPaymentsByBranchAndCategoryAndMonth(branchId, category, year, month);
  }

  @Get('unpaid')
  async getUnpaidStudents(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureYearMonthPair(year, month);
    return this.studentService.getUnpaidStudents(branchId, year, month);
  }

  @Get('by-date-range')
  async getPaymentsByDateRange(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveBranchScope(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.paymentService.getPaymentsByDateRange(resolvedBranchId, startDate, endDate);
  }

  @Get('by-month')
  async getPaymentsByMonth(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.paymentService.getPaymentsByMonth(branchId, year, month);
  }

  @Get('recent')
  async getRecentPayments(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('limit', ParseOptionalPositiveIntPipe) limit: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.paymentService.getRecentPayments(branchId, limit ?? 20);
  }

  @Get('student/:studentId')
  async getPaymentsByStudent(
    @Param('studentId', ParsePositiveIntPipe) studentId: number,
    @CurrentUser('username') username: string,
  ) {
    const payments = await this.paymentService.getPaymentsByStudent(studentId);
    if (payments.length > 0) {
      await this.branchAccessService.assertBranchAccess(username, payments[0].branchId);
    }
    return payments;
  }

  @Get('search')
  async searchPayments(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('studentName') studentName: string | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    if (studentName && studentName.trim().length > 0) {
      return this.paymentService.searchPaymentsByStudentName(branchId, studentName);
    }
    return this.paymentService.getPaymentsByBranch(branchId);
  }

  @Get(':id(\\d+)')
  async getPaymentById(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const payment = await this.paymentService.getPaymentById(id);
    await this.branchAccessService.assertBranchAccess(username, payment.branchId);
    return payment;
  }

  @Post()
  async createPayment(@Body() dto: CreatePaymentDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.paymentService.createPayment(dto);
  }

  @Put(':id(\\d+)')
  async updatePaymentAmount(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: UpdatePaymentDto,
    @CurrentUser('username') username: string,
  ) {
    const existing = await this.paymentService.getPaymentById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    return this.paymentService.updatePaymentAmount(id, dto.amount);
  }

  @Delete(':id(\\d+)')
  async deletePayment(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const payment = await this.paymentService.getPaymentById(id);
    await this.branchAccessService.assertBranchAccess(username, payment.branchId);
    await this.paymentService.deletePayment(id);
    return {};
  }
}

import { Controller, ForbiddenException, Get, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseDatePipe } from '../../common/pipes/parse-date.pipe';
import { ParseIntRangePipe } from '../../common/pipes/parse-int-range.pipe';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { ensureValidDateRange } from '../../common/utils/date.util';
import { ReportService } from './report.service';

@Controller('reports')
@UseGuards(AuthGuard)
@ApiTags('Reports')
@ApiBearerAuth()
export class ReportController {
  constructor(
    private readonly reportService: ReportService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  private async resolveReportBranchScope(username: string, requestedBranchId: number | undefined) {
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

  @Get('payments/daily')
  async getDailyPaymentReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    return this.reportService.getDailyPaymentReport(resolvedBranchId, date);
  }

  @Get('payments/monthly')
  async getMonthlyPaymentReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    return this.reportService.getMonthlyPaymentReport(resolvedBranchId, year, month);
  }

  @Get('payments/range')
  async getPaymentRangeReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.reportService.getPaymentRangeReport(resolvedBranchId, startDate, endDate);
  }

  @Get('expenses/daily')
  async getDailyExpenseReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    return this.reportService.getDailyExpenseReport(resolvedBranchId, date);
  }

  @Get('expenses/monthly')
  async getMonthlyExpenseReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    return this.reportService.getMonthlyExpenseReport(resolvedBranchId, year, month);
  }

  @Get('expenses/range')
  async getExpenseRangeReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.reportService.getExpenseRangeReport(resolvedBranchId, startDate, endDate);
  }

  @Get('expenses/all-time')
  async getAllTimeExpenseReport(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    return this.reportService.getAllTimeExpenseReport(resolvedBranchId);
  }

  @Get('financial/summary')
  async getFinancialSummary(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    return this.reportService.getFinancialSummary(resolvedBranchId, year, month);
  }

  @Get('financial/summary-range')
  async getFinancialSummaryRange(
    @Query('branchId', ParseOptionalPositiveIntPipe) branchId: number | undefined,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    const resolvedBranchId = await this.resolveReportBranchScope(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.reportService.getFinancialSummaryRange(resolvedBranchId, startDate, endDate);
  }
}

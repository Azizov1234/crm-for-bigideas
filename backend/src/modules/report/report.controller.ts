import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseDatePipe } from '../../common/pipes/parse-date.pipe';
import { ParseIntRangePipe } from '../../common/pipes/parse-int-range.pipe';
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

  @Get('payments/daily')
  async getDailyPaymentReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.reportService.getDailyPaymentReport(branchId, date);
  }

  @Get('payments/monthly')
  async getMonthlyPaymentReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.reportService.getMonthlyPaymentReport(branchId, year, month);
  }

  @Get('payments/range')
  async getPaymentRangeReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.reportService.getPaymentRangeReport(branchId, startDate, endDate);
  }

  @Get('expenses/daily')
  async getDailyExpenseReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.reportService.getDailyExpenseReport(branchId, date);
  }

  @Get('expenses/monthly')
  async getMonthlyExpenseReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.reportService.getMonthlyExpenseReport(branchId, year, month);
  }

  @Get('expenses/range')
  async getExpenseRangeReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.reportService.getExpenseRangeReport(branchId, startDate, endDate);
  }

  @Get('expenses/all-time')
  async getAllTimeExpenseReport(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.reportService.getAllTimeExpenseReport(branchId);
  }

  @Get('financial/summary')
  async getFinancialSummary(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.reportService.getFinancialSummary(branchId, year, month);
  }

  @Get('financial/summary-range')
  async getFinancialSummaryRange(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('startDate', ParseDatePipe) startDate: Date,
    @Query('endDate', ParseDatePipe) endDate: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureValidDateRange(startDate, endDate);
    return this.reportService.getFinancialSummaryRange(branchId, startDate, endDate);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseDatePipe } from '../../common/pipes/parse-date.pipe';
import { ParseIntRangePipe } from '../../common/pipes/parse-int-range.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ExpenseService } from './expense.service';

@Controller('expenses')
@UseGuards(AuthGuard)
@ApiTags('Expenses')
@ApiBearerAuth()
export class ExpenseController {
  constructor(
    private readonly expenseService: ExpenseService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Get()
  async getExpensesByBranch(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.expenseService.getExpensesByBranch(branchId);
  }

  @Get('monthly')
  async getExpensesByMonth(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.expenseService.getExpensesByMonth(branchId, year, month);
  }

  @Get('daily')
  async getExpensesByDate(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.expenseService.getExpensesByDate(branchId, date);
  }

  @Get('monthly/summary')
  async getMonthlyExpensesSummary(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.expenseService.getMonthlyExpensesSummary(branchId, year, month);
  }

  @Get('daily/summary')
  async getDailyExpensesSummary(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.expenseService.getDailyExpensesSummary(branchId, date);
  }

  @Get('monthly/total')
  async getMonthlyExpensesTotal(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    const total = await this.expenseService.getMonthlyExpensesTotal(branchId, year, month);
    return { total, year, month, branchId };
  }

  @Get('daily/total')
  async getDailyExpensesTotal(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    const total = await this.expenseService.getDailyExpensesTotal(branchId, date);
    return { total, date, branchId };
  }

  @Get(':id(\\d+)')
  async getExpenseById(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const expense = await this.expenseService.getExpenseById(id);
    await this.branchAccessService.assertBranchAccess(username, expense.branchId);
    return expense;
  }

  @Post()
  async createExpense(@Body() dto: CreateExpenseDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.expenseService.createExpense(dto);
  }

  @Put(':id(\\d+)')
  async updateExpense(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: CreateExpenseDto,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.expenseService.updateExpense(id, dto);
  }

  @Delete(':id(\\d+)')
  async deleteExpense(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const expense = await this.expenseService.getExpenseById(id);
    await this.branchAccessService.assertBranchAccess(username, expense.branchId);
    await this.expenseService.deleteExpense(id);
    return {};
  }
}

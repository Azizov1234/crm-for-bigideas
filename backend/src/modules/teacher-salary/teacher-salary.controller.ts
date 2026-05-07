import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseIntRangePipe } from '../../common/pipes/parse-int-range.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { CreateSalaryPaymentDto } from './dto/create-salary-payment.dto';
import { TeacherSalaryService } from './teacher-salary.service';

@Controller('teacher-salaries')
@UseGuards(AuthGuard)
@ApiTags('Teacher Salaries')
@ApiBearerAuth()
export class TeacherSalaryController {
  constructor(
    private readonly teacherSalaryService: TeacherSalaryService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Get('calculate/teacher/:teacherId')
  async calculateTeacherSalary(
    @Param('teacherId', ParsePositiveIntPipe) teacherId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const calculation = await this.teacherSalaryService.calculateTeacherSalary(teacherId, year, month);
    await this.branchAccessService.assertBranchAccess(username, calculation.branchId);
    return calculation;
  }

  @Get('calculate/branch/:branchId')
  async calculateSalariesForBranch(
    @Param('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.teacherSalaryService.calculateSalariesForBranch(branchId, year, month);
  }

  @Post('payments')
  async createSalaryPayment(@Body() dto: CreateSalaryPaymentDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.teacherSalaryService.createSalaryPayment(dto);
  }

  @Get('payments/branch/:branchId')
  async getSalaryPaymentsByBranch(
    @Param('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.teacherSalaryService.getSalaryPaymentsByBranch(branchId);
  }

  @Get('payments/teacher/:teacherId')
  async getSalaryPaymentsByTeacher(
    @Param('teacherId', ParsePositiveIntPipe) teacherId: number,
    @CurrentUser('username') username: string,
  ) {
    const payments = await this.teacherSalaryService.getSalaryPaymentsByTeacher(teacherId);
    if (payments.length > 0) {
      await this.branchAccessService.assertBranchAccess(username, payments[0].branchId);
    }
    return payments;
  }

  @Get('payments/teacher/:teacherId/month')
  async getPaymentsForTeacherAndMonth(
    @Param('teacherId', ParsePositiveIntPipe) teacherId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const payments = await this.teacherSalaryService.getPaymentsForTeacherAndMonth(teacherId, year, month);
    if (payments.length > 0) {
      await this.branchAccessService.assertBranchAccess(username, payments[0].branchId);
    }
    return payments;
  }

  @Get('history/teacher/:teacherId')
  async getTeacherSalaryHistory(
    @Param('teacherId', ParsePositiveIntPipe) teacherId: number,
    @CurrentUser('username') username: string,
  ) {
    const branchId = await this.teacherSalaryService.getTeacherBranchId(teacherId);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.teacherSalaryService.getTeacherSalaryHistory(teacherId);
  }

  @Get('remaining/teacher/:teacherId')
  async getRemainingAmountForTeacher(
    @Param('teacherId', ParsePositiveIntPipe) teacherId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const branchId = await this.teacherSalaryService.getTeacherBranchId(teacherId);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.teacherSalaryService.getRemainingAmountForTeacher(teacherId, year, month);
  }

  @Delete('payments/:paymentId')
  async deleteSalaryPayment(
    @Param('paymentId', ParsePositiveIntPipe) paymentId: number,
    @CurrentUser('username') username: string,
  ) {
    const payment = await this.teacherSalaryService.getSalaryPaymentById(paymentId);
    await this.branchAccessService.assertBranchAccess(username, payment.branchId);
    await this.teacherSalaryService.deleteSalaryPayment(paymentId);
    return {};
  }
}

import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseOptionalIntRangePipe } from '../../common/pipes/parse-optional-int-range.pipe';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { ensureYearMonthPair } from '../../common/utils/date.util';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentPaymentDayDto } from './dto/update-student-payment-day.dto';
import { StudentsService } from './students.service';

const StudentPaymentStatusFilter = {
  PAID: 'PAID',
  UNPAID: 'UNPAID',
  PARTIAL: 'PARTIAL',
  UPCOMING: 'UPCOMING',
  OVERDUE: 'OVERDUE',
} as const;

@Controller('students')
@UseGuards(AuthGuard)
@ApiTags('Students')
@ApiBearerAuth()
export class StudentsController {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Get()
  async getStudentsByBranch(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureYearMonthPair(year, month);

    if (year !== undefined && month !== undefined) {
      return this.studentsService.getStudentsByBranch(branchId, year, month);
    }

    return this.studentsService.getStudentsByBranch(branchId);
  }

  @Get('by-group')
  async getStudentsByGroup(
    @Query('groupId', ParsePositiveIntPipe) groupId: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    ensureYearMonthPair(year, month);
    const students = await this.studentsService.getStudentsByGroup(groupId, year, month);

    if (students.length > 0) {
      await this.branchAccessService.assertBranchAccess(username, students[0].branchId);
    }

    return students;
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
    return this.studentsService.getUnpaidStudents(branchId, year, month);
  }

  @Get('search')
  async searchStudents(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('name') name: string | undefined,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureYearMonthPair(year, month);

    if (name && name.trim().length > 0) {
      return this.studentsService.searchStudentsByName(branchId, name);
    }

    if (year !== undefined && month !== undefined) {
      return this.studentsService.getStudentsByBranch(branchId, year, month);
    }

    return this.studentsService.getStudentsByBranch(branchId);
  }

  @Get('statistics')
  async getStudentStatistics(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.studentsService.getStudentStatistics(branchId);
  }

  @Get('recent')
  async getRecentStudents(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('limit', ParseOptionalPositiveIntPipe) limit: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.studentsService.getRecentStudents(branchId, limit ?? 10);
  }

  @Get('by-payment-status')
  async getStudentsByPaymentStatus(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('paymentStatus', new ParseEnumPipe(StudentPaymentStatusFilter))
    paymentStatus: (typeof StudentPaymentStatusFilter)[keyof typeof StudentPaymentStatusFilter],
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    ensureYearMonthPair(year, month);

    const allStudents =
      year !== undefined && month !== undefined
        ? await this.studentsService.getStudentsByBranch(branchId, year, month)
        : await this.studentsService.getStudentsByBranch(branchId);

    return allStudents.filter((student) => student.paymentStatus === paymentStatus);
  }

  @Get(':id/payment-history')
  async getStudentPaymentHistory(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const student = await this.studentsService.getStudentById(id);
    await this.branchAccessService.assertBranchAccess(username, student.branchId);
    return this.studentsService.getStudentPaymentHistory(id);
  }

  @Get(':id/groups')
  async getStudentGroups(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const student = await this.studentsService.getStudentById(id);
    await this.branchAccessService.assertBranchAccess(username, student.branchId);
    return this.studentsService.getStudentGroups(id);
  }

  @Get(':id(\\d+)')
  async getStudentById(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    ensureYearMonthPair(year, month);
    const student =
      year !== undefined && month !== undefined
        ? await this.studentsService.getStudentByIdWithPeriod(id, year, month)
        : await this.studentsService.getStudentById(id);

    await this.branchAccessService.assertBranchAccess(username, student.branchId);
    return student;
  }

  @Post()
  async createStudent(@Body() dto: CreateStudentDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.studentsService.createStudent(dto);
  }

  @Put(':id(\\d+)')
  async updateStudent(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: CreateStudentDto,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    const existing = await this.studentsService.getStudentById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    return this.studentsService.updateStudent(id, dto);
  }

  @Put(':id/payment-day')
  async updateStudentPaymentDay(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: UpdateStudentPaymentDayDto,
    @CurrentUser('username') username: string,
  ) {
    const existing = await this.studentsService.getStudentById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    return this.studentsService.updateStudentPaymentDayOfMonth(id, dto.paymentDayOfMonth);
  }

  @Delete(':id(\\d+)')
  async deleteStudent(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const existing = await this.studentsService.getStudentById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    await this.studentsService.deleteStudent(id);
    return {};
  }
}


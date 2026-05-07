import { Controller, Delete, Get, Param, Post, Query, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { ParseDatePipe } from '../../common/pipes/parse-date.pipe';
import { ParseIntRangePipe } from '../../common/pipes/parse-int-range.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { AttendanceService } from './attendance.service';
import { BulkAttendanceRequestDto, MarkAttendanceRequestDto } from './dto/attendance.dto';

@Controller('attendance')
@UseGuards(AuthGuard)
@ApiTags('Attendance')
@ApiBearerAuth()
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Post('bulk')
  async markBulkAttendance(@Body() dto: BulkAttendanceRequestDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.attendanceService.markBulkAttendance(dto);
  }

  @Post()
  async markAttendance(@Body() dto: MarkAttendanceRequestDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.attendanceService.markAttendance(dto);
  }

  @Get('group/:groupId/date/:date')
  async getAttendanceByGroupAndDate(
    @Param('groupId', ParsePositiveIntPipe) groupId: number,
    @Param('date', ParseDatePipe) date: Date,
    @CurrentUser('username') username: string,
  ) {
    const branchId = await this.attendanceService.getGroupBranchId(groupId);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.attendanceService.getAttendanceByGroupAndDate(groupId, date);
  }

  @Get('student/:studentId/group/:groupId/month')
  async getStudentAttendanceByMonth(
    @Param('studentId', ParsePositiveIntPipe) studentId: number,
    @Param('groupId', ParsePositiveIntPipe) groupId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const branchId = await this.attendanceService.getGroupBranchId(groupId);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.attendanceService.getStudentAttendanceByMonth(studentId, groupId, year, month);
  }

  @Get('group/:groupId/summary')
  async getGroupAttendanceSummary(
    @Param('groupId', ParsePositiveIntPipe) groupId: number,
    @Query('year', ParsePositiveIntPipe) year: number,
    @Query('month', new ParseIntRangePipe(1, 12)) month: number,
    @CurrentUser('username') username: string,
  ) {
    const branchId = await this.attendanceService.getGroupBranchId(groupId);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.attendanceService.getGroupAttendanceSummary(groupId, year, month);
  }

  @Delete(':id')
  async deleteAttendance(
    @Param('id', ParsePositiveIntPipe) id: number,
    @CurrentUser('username') username: string,
  ) {
    const attendance = await this.attendanceService.getAttendanceById(id);
    await this.branchAccessService.assertBranchAccess(username, attendance.branchId);
    await this.attendanceService.deleteAttendance(id);
    return {};
  }
}

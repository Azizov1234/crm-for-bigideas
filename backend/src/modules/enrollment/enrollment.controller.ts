import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { EnrollmentDtoReq } from './dto/enrollment.dto';
import { EnrollmentService } from './enrollment.service';

@Controller('enrollments')
@UseGuards(AuthGuard)
@ApiTags('Enrollments')
@ApiBearerAuth()
export class EnrollmentController {
  constructor(
    private readonly enrollmentService: EnrollmentService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Post()
  async createEnrollment(@Body() dto: EnrollmentDtoReq, @CurrentUser('username') username: string) {
    const studentBranchId = await this.enrollmentService.getStudentBranchId(dto.studentId);
    const groupBranchId = await this.enrollmentService.getGroupBranchId(dto.groupId);
    await this.branchAccessService.assertBranchAccess(username, studentBranchId);
    await this.branchAccessService.assertBranchAccess(username, groupBranchId);
    return this.enrollmentService.createEnrollment(dto);
  }

  @Put(':id')
  async updateEnrollment(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: EnrollmentDtoReq,
    @CurrentUser('username') username: string,
  ) {
    const branchId = await this.enrollmentService.getEnrollmentBranchId(id);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.enrollmentService.updateEnrollment(id, dto);
  }

  @Delete(':id')
  async deleteEnrollment(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const branchId = await this.enrollmentService.getEnrollmentBranchId(id);
    await this.branchAccessService.assertBranchAccess(username, branchId);
    await this.enrollmentService.deleteEnrollment(id);
    return {};
  }

  @Get()
  async getEnrollments(
    @CurrentUser('username') username: string,
    @Query('studentId', ParseOptionalPositiveIntPipe) studentId?: number,
    @Query('groupId', ParseOptionalPositiveIntPipe) groupId?: number,
  ) {
    if (studentId !== undefined) {
      const studentBranchId = await this.enrollmentService.getStudentBranchId(studentId);
      await this.branchAccessService.assertBranchAccess(username, studentBranchId);
    }

    if (groupId !== undefined) {
      const groupBranchId = await this.enrollmentService.getGroupBranchId(groupId);
      await this.branchAccessService.assertBranchAccess(username, groupBranchId);
    }

    return this.enrollmentService.getEnrollments(studentId, groupId);
  }
}

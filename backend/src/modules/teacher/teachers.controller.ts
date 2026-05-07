import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { TeachersService } from './teachers.service';

@Controller('teachers')
@UseGuards(AuthGuard)
@ApiTags('Teachers')
@ApiBearerAuth()
export class TeachersController {
  constructor(
    private readonly teachersService: TeachersService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Get()
  async getTeachersByBranch(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.teachersService.getTeachersByBranch(branchId);
  }

  @Post()
  async createTeacher(@Body() dto: CreateTeacherDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.teachersService.createTeacher(dto);
  }

  @Put(':id')
  async updateTeacher(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: CreateTeacherDto,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    const existing = await this.teachersService.getTeacherById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    return this.teachersService.updateTeacher(id, dto);
  }

  @Delete(':id')
  async deleteTeacher(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const existing = await this.teachersService.getTeacherById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    await this.teachersService.deleteTeacher(id);
    return {};
  }

  @Get('search/list')
  async searchTeachersCompat(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('name') name: string | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    if (name && name.trim().length > 0) {
      return this.teachersService.searchTeachersByName(branchId, name);
    }
    return this.teachersService.getTeachersByBranch(branchId);
  }

  @Get('search')
  async searchTeachers(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('name') name: string | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    if (name && name.trim().length > 0) {
      return this.teachersService.searchTeachersByName(branchId, name);
    }
    return this.teachersService.getTeachersByBranch(branchId);
  }

  @Get('by-salary-type')
  async getBySalaryTypeFallback(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.teachersService.getTeachersByBranch(branchId);
  }

  @Get(':id(\\d+)')
  async getTeacherById(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const teacher = await this.teachersService.getTeacherById(id);
    await this.branchAccessService.assertBranchAccess(username, teacher.branchId);
    return teacher;
  }
}


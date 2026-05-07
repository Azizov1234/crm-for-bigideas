import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { ParseOptionalIntRangePipe } from '../../common/pipes/parse-optional-int-range.pipe';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { ensureYearMonthPair } from '../../common/utils/date.util';
import { CreateGroupDto } from './dto/create-group.dto';
import { GroupsService } from './groups.service';

@Controller('groups')
@UseGuards(AuthGuard)
@ApiTags('Groups')
@ApiBearerAuth()
export class GroupsController {
  constructor(
    private readonly groupsService: GroupsService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Get()
  async getGroupsByBranch(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.groupsService.getGroupsByBranch(branchId);
  }

  @Get('by-teacher')
  async getGroupsByTeacher(
    @Query('teacherId', ParsePositiveIntPipe) teacherId: number,
    @CurrentUser('username') username: string,
  ) {
    const groups = await this.groupsService.getGroupsByTeacher(teacherId);
    if (groups.length > 0) {
      await this.branchAccessService.assertBranchAccess(username, groups[0].branchId);
    }
    return groups;
  }

  @Get('search')
  async searchGroups(
    @Query('branchId', ParsePositiveIntPipe) branchId: number,
    @Query('name') name: string | undefined,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    if (name && name.trim().length > 0) {
      return this.groupsService.searchGroupsByName(branchId, name);
    }
    return this.groupsService.getGroupsByBranch(branchId);
  }

  @Get(':id/unpaid-students')
  async getUnpaidStudentsByGroup(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    ensureYearMonthPair(year, month);
    const group = await this.groupsService.getGroupById(id);
    await this.branchAccessService.assertBranchAccess(username, group.branchId);

    return this.groupsService.getUnpaidStudentsByGroup(id, year, month);
  }

  @Get(':id(\\d+)')
  async getGroupById(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Query('year', ParseOptionalPositiveIntPipe) year: number | undefined,
    @Query('month', new ParseOptionalIntRangePipe(1, 12)) month: number | undefined,
    @CurrentUser('username') username: string,
  ) {
    ensureYearMonthPair(year, month);
    const group =
      year !== undefined && month !== undefined
        ? await this.groupsService.getGroupByIdWithPeriod(id, year, month)
        : await this.groupsService.getGroupById(id);

    await this.branchAccessService.assertBranchAccess(username, group.branchId);
    return group;
  }

  @Post()
  async createGroup(@Body() dto: CreateGroupDto, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    return this.groupsService.createGroup(dto);
  }

  @Put(':id(\\d+)')
  async updateGroup(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: CreateGroupDto,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, dto.branchId);
    const existing = await this.groupsService.getGroupById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    return this.groupsService.updateGroup(id, dto);
  }

  @Delete(':id(\\d+)')
  async deleteGroup(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const existing = await this.groupsService.getGroupById(id);
    await this.branchAccessService.assertBranchAccess(username, existing.branchId);
    await this.groupsService.deleteGroup(id);
    return {};
  }
}


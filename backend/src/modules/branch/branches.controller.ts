import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { RoleGuard } from '../../common/guards/role.guard';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { CreateBranchDto } from './dto/create-branch.dto';
import { BranchesService } from './branches.service';

@Controller('branches')
@UseGuards(AuthGuard, RoleGuard)
@ApiTags('Branches')
@ApiBearerAuth()
export class BranchesController {
  constructor(
    private readonly branchesService: BranchesService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Get()
  @Roles('SUPER_ADMIN')
  getAllBranches() {
    return this.branchesService.getAllBranches();
  }

  @Get(':id')
  async getBranchById(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    await this.branchAccessService.assertBranchAccess(username, id);
    return this.branchesService.getBranchById(id);
  }

  @Post()
  @Roles('SUPER_ADMIN')
  createBranch(@Body() dto: CreateBranchDto) {
    return this.branchesService.createBranch(dto);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN')
  updateBranch(@Param('id', ParsePositiveIntPipe) id: number, @Body() dto: CreateBranchDto) {
    return this.branchesService.updateBranch(id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  async deleteBranch(@Param('id', ParsePositiveIntPipe) id: number) {
    await this.branchesService.deleteBranch(id);
    return {};
  }
}


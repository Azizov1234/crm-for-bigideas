import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { BranchAccessService } from '../../common/guards/branch-access.service';
import { RoleGuard } from '../../common/guards/role.guard';
import { ParsePositiveIntPipe } from '../../common/pipes/parse-positive-int.pipe';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(AuthGuard, RoleGuard)
@ApiTags('Users')
@ApiBearerAuth()
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly branchAccessService: BranchAccessService,
  ) {}

  @Post()
  @Roles('SUPER_ADMIN')
  createUser(@Body() dto: CreateUserDto) {
    return this.usersService.createUser(dto);
  }

  @Get()
  @Roles('SUPER_ADMIN')
  getAllUsers() {
    return this.usersService.getAllUsers();
  }

  @Get('branch/:branchId')
  async getUsersByBranch(
    @Param('branchId', ParsePositiveIntPipe) branchId: number,
    @CurrentUser('username') username: string,
  ) {
    await this.branchAccessService.assertBranchAccess(username, branchId);
    return this.usersService.getUsersByBranch(branchId);
  }

  @Get(':id')
  async getUserById(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const user = await this.usersService.getUserById(id);
    const currentUser = await this.branchAccessService.getCurrentUserByUsername(username);

    if (Number(currentUser.id) !== user.id) {
      const isSuperAdmin = await this.branchAccessService.isSuperAdmin(username);
      if (!isSuperAdmin && (user.branchId === null || !(await this.branchAccessService.hasAccessToBranch(username, user.branchId)))) {
        throw new BadRequestException('Access denied');
      }
    }

    return user;
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  async deleteUser(@Param('id', ParsePositiveIntPipe) id: number, @CurrentUser('username') username: string) {
    const currentUser = await this.branchAccessService.getCurrentUserByUsername(username);
    if (Number(currentUser.id) === id) {
      throw new BadRequestException('Cannot delete self');
    }

    await this.usersService.deleteUser(id);
    return {};
  }

  @Put(':id')
  @Roles('SUPER_ADMIN')
  async updateUser(
    @Param('id', ParsePositiveIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser('username') username: string,
  ) {
    const currentUser = await this.branchAccessService.getCurrentUserByUsername(username);
    if (Number(currentUser.id) === id) {
      throw new BadRequestException('Cannot update self');
    }

    return this.usersService.updateUser(id, dto);
  }
}


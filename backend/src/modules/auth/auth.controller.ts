import { Body, Controller, ForbiddenException, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/jwt-auth.guard';
import { ParseOptionalPositiveIntPipe } from '../../common/pipes/parse-optional-positive-int.pipe';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

@Controller('auth')
@ApiTags('Auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  async logout(
    @CurrentUser('sub') userIdFromToken: string,
    @Query('userId', ParseOptionalPositiveIntPipe) userId?: number,
  ) {
    const tokenUserId = Number(userIdFromToken);
    if (Number.isNaN(tokenUserId) || tokenUserId <= 0) {
      throw new ForbiddenException('Invalid token subject');
    }

    if (userId !== undefined && userId !== tokenUserId) {
      throw new ForbiddenException('You can only logout your own account');
    }

    await this.authService.logout(tokenUserId);
    return { message: 'Logout successful' };
  }
}

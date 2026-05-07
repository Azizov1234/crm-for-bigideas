import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import { BcryptUtilsService } from '../../common/utils/bcrypt.service';
import { JwtUtilsService } from '../../common/utils/jwt.service';
import { toId } from '../../common/utils/format.util';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtUtilsService,
    private readonly bcrypt: BcryptUtilsService,
  ) {}

  private get refreshExpiryMs() {
    return Number(process.env.JWT_REFRESH_EXPIRATION ?? '604800000');
  }

  private throwFriendlyStorageError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientInitializationError ||
      error instanceof Prisma.PrismaClientRustPanicError ||
      error instanceof Prisma.PrismaClientUnknownRequestError ||
      error instanceof Prisma.PrismaClientKnownRequestError ||
      error instanceof Prisma.PrismaClientValidationError
    ) {
      throw new ServiceUnavailableException('Iltimos biroz kuting, serverda nosozlik yuz berdi');
    }

    throw error;
  }

  private resolveBranchInfo(params: {
    role: string;
    branchId: bigint | null;
    branchName?: string | null;
  }) {
    const isSuperAdmin = params.role === 'SUPER_ADMIN';
    return {
      branchId: isSuperAdmin ? null : toId(params.branchId),
      branchName: isSuperAdmin ? 'Barcha filiallar' : (params.branchName ?? null),
    };
  }

  async login(dto: LoginDto) {
    try {
      const user = await this.prisma.user.findFirst({
        where: { username: dto.username, deleted: false },
        include: { branch: true },
      });

      if (!user) {
        throw new UnauthorizedException('Invalid username or password');
      }

      const valid = await this.bcrypt.comparePasswords(dto.password, user.password);
      if (!valid) {
        throw new UnauthorizedException('Invalid username or password');
      }

      const accessToken = this.jwt.generateToken({
        sub: user.id.toString(),
        username: user.username,
        role: user.role,
      });

      const refreshTokenValue = randomUUID();
      const expiryDate = new Date(Date.now() + this.refreshExpiryMs);

      await this.prisma.refreshToken.deleteMany({ where: { userId: user.id } });
      await this.prisma.refreshToken.create({
        data: {
          token: refreshTokenValue,
          userId: user.id,
          expiryDate,
        },
      });

      const branchInfo = this.resolveBranchInfo({
        role: user.role,
        branchId: user.branchId,
        branchName: user.branch?.name ?? null,
      });

      return {
        accessToken,
        refreshToken: refreshTokenValue,
        tokenType: 'Bearer',
        userId: toId(user.id),
        username: user.username,
        role: user.role,
        branchId: branchInfo.branchId,
        branchName: branchInfo.branchName,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.throwFriendlyStorageError(error);
    }
  }

  async refreshToken(refreshToken: string) {
    try {
      const tokenRow = await this.prisma.refreshToken.findUnique({
        where: { token: refreshToken },
        include: { user: { include: { branch: true } } },
      });

      if (!tokenRow) {
        throw new UnauthorizedException('Refresh token is not in database!');
      }

      if (tokenRow.expiryDate.getTime() < Date.now()) {
        await this.prisma.refreshToken.delete({ where: { id: tokenRow.id } });
        throw new UnauthorizedException('Refresh token was expired. Please make a new signin request');
      }

      const accessToken = this.jwt.generateToken({
        sub: tokenRow.user.id.toString(),
        username: tokenRow.user.username,
        role: tokenRow.user.role,
      });

      const branchInfo = this.resolveBranchInfo({
        role: tokenRow.user.role,
        branchId: tokenRow.user.branchId,
        branchName: tokenRow.user.branch?.name ?? null,
      });

      return {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        userId: toId(tokenRow.user.id),
        username: tokenRow.user.username,
        role: tokenRow.user.role,
        branchId: branchInfo.branchId,
        branchName: branchInfo.branchName,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.throwFriendlyStorageError(error);
    }
  }

  async logout(userId: number) {
    try {
      await this.prisma.refreshToken.deleteMany({ where: { userId: BigInt(userId) } });
    } catch (error) {
      this.throwFriendlyStorageError(error);
    }
  }
}

import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BranchAccessService } from '../guards/branch-access.service';
import { AuthGuard } from '../guards/jwt-auth.guard';
import { RoleGuard } from '../guards/role.guard';
import { BcryptUtilsService } from './bcrypt.service';
import { JwtUtilsService } from './jwt.service';

@Global()
@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'mySecretKeyForDevelopmentOnly',
      signOptions: {
        expiresIn: Math.floor(Number(process.env.JWT_EXPIRATION ?? '86400000') / 1000),
      },
    }),
  ],
  providers: [JwtUtilsService, BcryptUtilsService, AuthGuard, RoleGuard, BranchAccessService],
  exports: [JwtUtilsService, BcryptUtilsService, AuthGuard, RoleGuard, BranchAccessService],
})
export class SecurityModule {}

import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { SuperAdminSeederService } from './super-admin-seeder.service';

@Module({
  providers: [AuthService, SuperAdminSeederService],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}

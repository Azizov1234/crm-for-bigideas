import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';

import { SecurityModule } from './common/utils/security.module';
import { PrismaModule } from './core/prisma/prisma.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { AuthModule } from './modules/auth/auth.module';
import { BranchesModule } from './modules/branch/branches.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EnrollmentModule } from './modules/enrollment/enrollment.module';
import { ExpenseModule } from './modules/expense/expense.module';
import { GroupsModule } from './modules/group/groups.module';
import { PaymentModule } from './modules/payment/payment.module';
import { ProductSaleModule } from './modules/product-sale/product-sale.module';
import { ReportModule } from './modules/report/report.module';
import { StudentsModule } from './modules/student/students.module';
import { StudentBillsModule } from './modules/student-bills/student-bills.module';
import { TeacherSalaryModule } from './modules/teacher-salary/teacher-salary.module';
import { TeachersModule } from './modules/teacher/teachers.module';
import { UsersModule } from './modules/user/users.module';

const envPaths = [
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), 'backend-nest/.env'),
  resolve(__dirname, '../.env'),
];

for (const envPath of envPaths) {
  loadEnv({ path: envPath, override: true });
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(process.cwd(), '.env'),
        resolve(process.cwd(), 'backend-nest/.env'),
        resolve(__dirname, '../.env'),
      ],
    }),
    PrismaModule,
    SecurityModule,
    AuthModule,
    UsersModule,
    BranchesModule,
    TeachersModule,
    StudentsModule,
    GroupsModule,
    EnrollmentModule,
    AttendanceModule,
    PaymentModule,
    StudentBillsModule,
    ExpenseModule,
    ProductSaleModule,
    TeacherSalaryModule,
    ReportModule,
    DashboardModule,
  ]
})
export class AppModule {}

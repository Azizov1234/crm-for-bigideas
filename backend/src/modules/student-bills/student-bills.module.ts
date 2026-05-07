import { Module } from '@nestjs/common';
import { StudentBillsController } from './student-bills.controller';
import { StudentBillsService } from './student-bills.service';

@Module({
  controllers: [StudentBillsController],
  providers: [StudentBillsService],
  exports: [StudentBillsService],
})
export class StudentBillsModule {}

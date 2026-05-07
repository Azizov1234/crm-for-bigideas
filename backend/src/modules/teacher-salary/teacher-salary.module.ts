import { Module } from '@nestjs/common';
import { TeacherSalaryController } from './teacher-salary.controller';
import { TeacherSalaryService } from './teacher-salary.service';

@Module({
  controllers: [TeacherSalaryController],
  providers: [TeacherSalaryService],
  exports: [TeacherSalaryService],
})
export class TeacherSalaryModule {}

import { StudentBillStatus } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';

export class UpdateStudentBillDto {
  @ApiPropertyOptional({ example: '2026-05-15' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ enum: StudentBillStatus, example: StudentBillStatus.CANCELLED })
  @IsOptional()
  @IsEnum(StudentBillStatus)
  status?: StudentBillStatus;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsNumber, Min } from 'class-validator';

export class EnrollmentDtoReq {
  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  studentId!: number;

  @ApiProperty({ example: 3, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  groupId!: number;

  @ApiProperty({ example: 600000, minimum: 0.01 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  tuitionFee!: number;

  @ApiPropertyOptional({ example: 120000, minimum: 0 })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  teacherSalaryAmount?: number;
}

import { StudentBillStatus } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const DebtorStatusFilter = [
  StudentBillStatus.UNPAID,
  StudentBillStatus.PARTIAL,
  StudentBillStatus.OVERDUE,
] as const;

export type DebtorStatus = (typeof DebtorStatusFilter)[number];

export class GetDebtorsQueryDto {
  @ApiPropertyOptional({ example: 2026 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ example: 5 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @ApiPropertyOptional({ example: 'Jamshid' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  groupId?: number;

  @ApiPropertyOptional({ example: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  teacherId?: number;

  @ApiPropertyOptional({ example: 1, description: 'SUPER_ADMIN uchun ixtiyoriy branch filtri' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  branchId?: number;

  @ApiPropertyOptional({ enum: DebtorStatusFilter, example: StudentBillStatus.OVERDUE })
  @IsOptional()
  @IsEnum(StudentBillStatus)
  @IsIn(DebtorStatusFilter as readonly string[])
  status?: DebtorStatus;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ example: 'debt', enum: ['debt', 'name', 'month'] })
  @IsOptional()
  @IsIn(['debt', 'name', 'month'])
  sortBy?: 'debt' | 'name' | 'month';

  @ApiPropertyOptional({ example: 'desc', enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}

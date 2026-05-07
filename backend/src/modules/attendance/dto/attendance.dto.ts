import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class StudentAttendanceItemDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  studentId!: number;

  @ApiProperty({ example: 'PRESENT', enum: ['PRESENT', 'ABSENT'] })
  @IsString()
  @IsNotEmpty()
  @IsIn(['PRESENT', 'ABSENT'])
  status!: string;

  @ApiPropertyOptional({ example: '10 daqiqa kech qoldi' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class BulkAttendanceRequestDto {
  @ApiProperty({ example: 3, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  groupId!: number;

  @ApiProperty({ example: '2026-05-01' })
  @IsDateString()
  attendanceDate!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  branchId!: number;

  @ApiProperty({ type: () => StudentAttendanceItemDto, isArray: true })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => StudentAttendanceItemDto)
  attendances!: StudentAttendanceItemDto[];
}

export class MarkAttendanceRequestDto {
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

  @ApiProperty({ example: '2026-05-01' })
  @IsDateString()
  attendanceDate!: string;

  @ApiProperty({ example: 'PRESENT', enum: ['PRESENT', 'ABSENT'] })
  @IsString()
  @IsNotEmpty()
  @IsIn(['PRESENT', 'ABSENT'])
  status!: string;

  @ApiPropertyOptional({ example: 'Sog‘lig‘i yomon edi' })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  branchId!: number;
}

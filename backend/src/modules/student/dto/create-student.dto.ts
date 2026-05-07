import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class CreateStudentDto {
  @ApiProperty({ example: 'Dilshod' })
  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @ApiProperty({ example: 'Saidov' })
  @IsString()
  @IsNotEmpty()
  lastName!: string;

  @ApiPropertyOptional({ example: '+998901112233' })
  @IsOptional()
  @Matches(/^\+?[1-9]\d{1,14}$/)
  phoneNumber?: string;

  @ApiPropertyOptional({ example: '+998935556677' })
  @IsOptional()
  @Matches(/^\+?[1-9]\d{1,14}$/)
  parentPhoneNumber?: string;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 31 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  paymentDayOfMonth?: number;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  branchId!: number;
}


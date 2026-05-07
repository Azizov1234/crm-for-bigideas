import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Min, MinLength } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'manager_1' })
  @IsString()
  @IsNotEmpty()
  username!: string;

  @ApiProperty({ example: 'strongpass123', minLength: 6 })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiProperty({ example: 'ADMIN', enum: ['SUPER_ADMIN', 'ADMIN'] })
  @IsString()
  @Matches(/^(SUPER_ADMIN|ADMIN)$/)
  role!: string;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @Transform(({ value }) => (value === '' || value === null || value === undefined ? undefined : value))
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  branchId?: number;
}


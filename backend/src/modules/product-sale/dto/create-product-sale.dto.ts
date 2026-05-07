import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ProductCategory } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateProductSaleDto {
  @ApiProperty({ example: 'Matematika kitobi' })
  @IsString()
  productName!: string;

  @ApiPropertyOptional({ example: '10-sinf uchun' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 2, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @IsNumber()
  @Min(1)
  quantity!: number;

  @ApiProperty({ example: 45000, minimum: 0.01 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  unitPrice!: number;

  @ApiProperty({ example: 'BOOK', enum: ProductCategory })
  @IsEnum(ProductCategory)
  category!: ProductCategory;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  branchId!: number;

  @ApiPropertyOptional({ example: 5, minimum: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @IsNumber()
  studentId?: number;
}

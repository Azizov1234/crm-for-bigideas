import { Module } from '@nestjs/common';
import { ProductSaleController } from './product-sale.controller';
import { ProductSaleService } from './product-sale.service';

@Module({
  controllers: [ProductSaleController],
  providers: [ProductSaleService],
  exports: [ProductSaleService],
})
export class ProductSaleModule {}

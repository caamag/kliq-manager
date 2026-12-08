import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, EstablishmentId } from '../auth/auth.guard';
import { ProductDto, RestockDto, SaleDto, SalesQueryDto } from './products.dto';
import { ProductsService } from './products.service';

@Controller('products')
@UseGuards(AuthGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@EstablishmentId() est: string) {
    return this.products.list(est);
  }

  @Get('sales')
  sales(@EstablishmentId() est: string, @Query() q: SalesQueryDto) {
    return this.products.sales(est, q.from, q.to);
  }

  @Delete('sales/:saleId')
  undoSale(@EstablishmentId() est: string, @Param('saleId', ParseUUIDPipe) saleId: string) {
    return this.products.undoSale(est, saleId);
  }

  @Post()
  create(@EstablishmentId() est: string, @Body() dto: ProductDto) {
    return this.products.create(est, dto);
  }

  @Put(':id')
  update(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProductDto) {
    return this.products.update(est, id, dto);
  }

  @Delete(':id')
  remove(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.remove(est, id);
  }

  @Post(':id/sales')
  sell(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SaleDto) {
    return this.products.sell(est, id, dto);
  }

  @Post(':id/restock')
  restock(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RestockDto) {
    return this.products.restock(est, id, dto);
  }
}

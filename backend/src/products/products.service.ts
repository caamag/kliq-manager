import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { nowLocal } from '../common/time';
import { ProductDto, RestockDto, SaleDto } from './products.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  list(establishmentId: string) {
    return this.prisma.product.findMany({ where: { establishmentId }, orderBy: { name: 'asc' } });
  }

  create(establishmentId: string, dto: ProductDto) {
    return this.prisma.product.create({ data: { ...this.clean(dto), establishmentId } });
  }

  async update(establishmentId: string, id: string, dto: ProductDto) {
    await this.ensure(establishmentId, id);
    return this.prisma.product.update({ where: { id }, data: this.clean(dto) });
  }

  async remove(establishmentId: string, id: string) {
    await this.ensure(establishmentId, id);
    await this.prisma.product.delete({ where: { id } });
    return { deleted: true };
  }

  /** Registra uma venda e dá baixa no estoque (nunca deixa o estoque negativo). */
  async sell(establishmentId: string, id: string, dto: SaleDto) {
    const product = await this.ensure(establishmentId, id);
    const date = dto.date ?? nowLocal().date;
    if (date > nowLocal().date) throw new BadRequestException('A data da venda não pode ser no futuro.');

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.product.updateMany({
        where: { id, stock: { gte: dto.quantity } },
        data: { stock: { decrement: dto.quantity } },
      });
      if (count === 0) {
        throw new BadRequestException(`Estoque insuficiente: há ${product.stock} unidade(s) de ${product.name}.`);
      }
      const sale = await tx.productSale.create({
        data: {
          establishmentId,
          productId: id,
          quantity: dto.quantity,
          unitPriceCents: product.priceCents,
          totalCents: product.priceCents * dto.quantity,
          date,
        },
      });
      const updated = await tx.product.findUniqueOrThrow({ where: { id } });
      return { sale, product: updated };
    });
  }

  async restock(establishmentId: string, id: string, dto: RestockDto) {
    await this.ensure(establishmentId, id);
    return this.prisma.product.update({ where: { id }, data: { stock: { increment: dto.quantity } } });
  }

  async sales(establishmentId: string, from: string, to: string) {
    const list = await this.prisma.productSale.findMany({
      where: { establishmentId, date: { gte: from, lte: to } },
      include: { product: { select: { name: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
    return list.map(({ product, ...s }) => ({ ...s, productName: product.name }));
  }

  /** Desfaz uma venda lançada por engano: devolve as unidades ao estoque. */
  async undoSale(establishmentId: string, saleId: string) {
    const sale = await this.prisma.productSale.findFirst({ where: { id: saleId, establishmentId } });
    if (!sale) throw new NotFoundException('Venda não encontrada.');
    await this.prisma.$transaction([
      this.prisma.product.update({ where: { id: sale.productId }, data: { stock: { increment: sale.quantity } } }),
      this.prisma.productSale.delete({ where: { id: saleId } }),
    ]);
    return { undone: true };
  }

  private clean(dto: ProductDto) {
    return { name: dto.name.trim(), description: dto.description?.trim() || null, priceCents: dto.priceCents, stock: dto.stock };
  }

  private async ensure(establishmentId: string, id: string) {
    const p = await this.prisma.product.findFirst({ where: { id, establishmentId } });
    if (!p) throw new NotFoundException('Produto não encontrado.');
    return p;
  }
}

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { formatFixedPoint, parseFixedPoint } from '../common/fixed-point';
import { CatalogueQueryDto, CreateItemDto, CreateTaxonomyDto, UpdateItemDto } from './catalog.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  listPublicCategories() {
    return this.prisma.category.findMany({
      where: { visible: true, items: { some: { websiteVisible: true, status: 'ACTIVE' } } },
      orderBy: { name: 'asc' },
      select: { name: true, slug: true },
    });
  }

  listPublicBrands() {
    return this.prisma.brand.findMany({
      where: { visible: true, items: { some: { websiteVisible: true, status: 'ACTIVE' } } },
      orderBy: { name: 'asc' },
      select: { name: true, slug: true },
    });
  }

  listPublicStores() {
    return this.prisma.storeLocation.findMany({
      where: { visible: true },
      orderBy: { name: 'asc' },
      select: { name: true, address: true, phone: true, openingHours: true, directionsUrl: true },
    });
  }

  listCategories() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true, visible: true } });
  }

  listBrands() {
    return this.prisma.brand.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true, visible: true } });
  }

  async createCategory(dto: CreateTaxonomyDto, actorId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.category.create({ data: dto });
        await this.audit.write('category.create', 'category', category.id, actorId, undefined, { slug: category.slug }, tx);
        return category;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'CATEGORY_EXISTS', message: 'A category with this name or slug already exists.' });
      }
      throw error;
    }
  }

  async createBrand(dto: CreateTaxonomyDto, actorId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const brand = await tx.brand.create({ data: dto });
        await this.audit.write('brand.create', 'brand', brand.id, actorId, undefined, { slug: brand.slug }, tx);
        return brand;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'BRAND_EXISTS', message: 'A brand with this name or slug already exists.' });
      }
      throw error;
    }
  }

  async listPublic(query: CatalogueQueryDto) {
    if (query.minPricePaise && query.maxPricePaise && BigInt(query.minPricePaise) > BigInt(query.maxPricePaise)) {
      throw new BadRequestException({
        code: 'INVALID_PRICE_RANGE',
        message: 'Minimum price must not exceed maximum price.',
      });
    }
    const where: Prisma.ItemWhereInput = {
      status: 'ACTIVE',
      websiteVisible: true,
      ...(query.metal ? { metal: query.metal } : {}),
      ...(query.purity ? { purity: query.purity } : {}),
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.brand ? { brand: { slug: query.brand } } : {}),
      ...(query.minWeight || query.maxWeight ? {
        grossWeightMilli: {
          ...(query.minWeight ? { gte: parseFixedPoint(query.minWeight, 3, 'Minimum weight') } : {}),
          ...(query.maxWeight ? { lte: parseFixedPoint(query.maxWeight, 3, 'Maximum weight') } : {}),
        },
      } : {}),
      ...(query.minPricePaise || query.maxPricePaise ? {
        displayPricePaise: {
          ...(query.minPricePaise ? { gte: BigInt(query.minPricePaise) } : {}),
          ...(query.maxPricePaise ? { lte: BigInt(query.maxPricePaise) } : {}),
        },
      } : {}),
      ...(query.q ? { OR: [
        { name: { contains: query.q, mode: 'insensitive' } },
        { sku: { contains: query.q, mode: 'insensitive' } },
        { category: { name: { contains: query.q, mode: 'insensitive' } } },
      ] } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.item.count({ where }),
      this.prisma.item.findMany({
        where,
        orderBy: this.sortOrder(query.sort),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true, sku: true, slug: true, name: true, description: true, metal: true, purity: true,
          grossWeightMilli: true, netWeightMilli: true, stoneWeightMilli: true, stockBalanceMilli: true,
          displayPricePaise: true, priceType: true,
          category: { select: { name: true, slug: true } },
          brand: { select: { name: true, slug: true } },
          images: { orderBy: { position: 'asc' }, select: { objectKey: true, alt: true, position: true } },
        },
      }),
    ]);
    return {
      data: rows.map((item) => {
        const { grossWeightMilli, netWeightMilli, stoneWeightMilli, stockBalanceMilli, ...publicItem } = item;
        return {
          ...publicItem,
          grossWeight: formatFixedPoint(grossWeightMilli, 3),
          netWeight: formatFixedPoint(netWeightMilli, 3),
          stoneWeight: formatFixedPoint(stoneWeightMilli, 3),
          available: stockBalanceMilli > 0n,
        };
      }),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  private sortOrder(sort: string): Prisma.ItemOrderByWithRelationInput {
    switch (sort) {
      case 'newest': return { createdAt: 'desc' };
      case 'price_asc': return { displayPricePaise: 'asc' };
      case 'price_desc': return { displayPricePaise: 'desc' };
      default: return { name: 'asc' };
    }
  }

  async getPublic(slug: string) {
    const item = await this.prisma.item.findFirst({
      where: { slug, status: 'ACTIVE', websiteVisible: true },
      select: {
        id: true, sku: true, slug: true, name: true, description: true, metal: true, purity: true,
        grossWeightMilli: true, netWeightMilli: true, stoneWeightMilli: true, stockBalanceMilli: true, stoneDetails: true,
        onlineSaleEnabled: true, displayPricePaise: true, priceType: true,
        category: { select: { name: true, slug: true } },
        brand: { select: { name: true, slug: true } },
        images: { orderBy: { position: 'asc' }, select: { objectKey: true, alt: true, position: true } },
      },
    });
    if (!item) throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Product not found.' });
    const { grossWeightMilli, netWeightMilli, stoneWeightMilli, stockBalanceMilli, ...publicItem } = item;
    return {
      ...publicItem,
      grossWeight: formatFixedPoint(grossWeightMilli, 3),
      netWeight: formatFixedPoint(netWeightMilli, 3),
      stoneWeight: formatFixedPoint(stoneWeightMilli, 3),
      available: stockBalanceMilli > 0n,
    };
  }

  async listAdmin(page: number, limit: number, search?: string) {
    const where = search ? { OR: [
      { name: { contains: search, mode: 'insensitive' as const } },
      { sku: { contains: search, mode: 'insensitive' as const } },
    ] } : {};
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.item.count({ where }),
      this.prisma.item.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    ]);
    const data = rows.map(({ grossWeightMilli, netWeightMilli, stoneWeightMilli, makingChargeValueScaled, stockBalanceMilli, inventoryVersion, ...item }) => ({
      ...item,
      grossWeight: formatFixedPoint(grossWeightMilli, 3),
      netWeight: formatFixedPoint(netWeightMilli, 3),
      stoneWeight: formatFixedPoint(stoneWeightMilli, 3),
      makingChargeValue: formatFixedPoint(makingChargeValueScaled, 4),
      stockBalance: formatFixedPoint(stockBalanceMilli, 3),
    }));
    return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async create(dto: CreateItemDto, actorId: string) {
    const grossWeightMilli = parseFixedPoint(dto.grossWeight, 3, 'Gross weight');
    const netWeightMilli = parseFixedPoint(dto.netWeight, 3, 'Net weight');
    const stoneWeightMilli = parseFixedPoint(dto.stoneWeight ?? '0', 3, 'Stone weight');
    if (netWeightMilli + stoneWeightMilli > grossWeightMilli) {
      throw new ConflictException({ code: 'INVALID_WEIGHT_BREAKDOWN', message: 'Net and stone weight cannot exceed gross weight.' });
    }
    try {
      const item: Prisma.ItemGetPayload<{}> = await this.prisma.$transaction(async (tx): Promise<Prisma.ItemGetPayload<{}>> => {
        const { grossWeight, netWeight, stoneWeight, makingChargeValue, ...rest } = dto;
        const created: Prisma.ItemGetPayload<{}> = await tx.item.create({
          data: {
            ...rest,
            grossWeightMilli,
            netWeightMilli,
            stoneWeightMilli,
            makingChargeValueScaled: parseFixedPoint(makingChargeValue, 4, 'Making charge value'),
            displayPricePaise: dto.displayPricePaise ? BigInt(dto.displayPricePaise) : undefined,
          },
        });
        await this.audit.write('item.create', 'item', created.id, actorId, undefined, { sku: created.sku }, tx);
        return created;
      });
      const { grossWeightMilli, netWeightMilli, stoneWeightMilli, makingChargeValueScaled, stockBalanceMilli, inventoryVersion, ...response } = item;
      return {
        ...response,
        grossWeight: formatFixedPoint(grossWeightMilli, 3),
        netWeight: formatFixedPoint(netWeightMilli, 3),
        stoneWeight: formatFixedPoint(stoneWeightMilli, 3),
        makingChargeValue: formatFixedPoint(makingChargeValueScaled, 4),
        stockBalance: formatFixedPoint(stockBalanceMilli, 3),
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'ITEM_IDENTIFIER_EXISTS', message: 'SKU or slug already exists.' });
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateItemDto, actorId: string) {
    const before = await this.prisma.item.findUnique({ where: { id } });
    if (!before) throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Product not found.' });
    const gross = dto.grossWeight === undefined ? before.grossWeightMilli : parseFixedPoint(dto.grossWeight, 3, 'Gross weight');
    const net = dto.netWeight === undefined ? before.netWeightMilli : parseFixedPoint(dto.netWeight, 3, 'Net weight');
    const stones = dto.stoneWeight === undefined ? before.stoneWeightMilli : parseFixedPoint(dto.stoneWeight, 3, 'Stone weight');
    if (net + stones > gross) {
      throw new ConflictException({ code: 'INVALID_WEIGHT_BREAKDOWN', message: 'Net and stone weight cannot exceed gross weight.' });
    }
    const { displayPricePaise, grossWeight, netWeight, stoneWeight, ...rest } = dto;
    const updateData: Prisma.ItemUpdateInput = {
      ...rest,
      ...(grossWeight !== undefined ? { grossWeightMilli: parseFixedPoint(grossWeight, 3, 'Gross weight') } : {}),
      ...(netWeight !== undefined ? { netWeightMilli: parseFixedPoint(netWeight, 3, 'Net weight') } : {}),
      ...(stoneWeight !== undefined ? { stoneWeightMilli: parseFixedPoint(stoneWeight, 3, 'Stone weight') } : {}),
      ...(displayPricePaise !== undefined ? { displayPricePaise: BigInt(displayPricePaise) } : {}),
    };
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.item.update({ where: { id }, data: updateData });
      await this.audit.write('item.update', 'item', id, actorId, undefined, {
        changedFields: Object.keys(dto),
      }, tx);
      const { grossWeightMilli, netWeightMilli, stoneWeightMilli, makingChargeValueScaled, stockBalanceMilli, inventoryVersion, ...response } = updated;
      return {
        ...response,
        grossWeight: formatFixedPoint(grossWeightMilli, 3),
        netWeight: formatFixedPoint(netWeightMilli, 3),
        stoneWeight: formatFixedPoint(stoneWeightMilli, 3),
        makingChargeValue: formatFixedPoint(makingChargeValueScaled, 4),
        stockBalance: formatFixedPoint(stockBalanceMilli, 3),
      };
    });
  }
}

import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { CatalogueQueryDto, CreateItemDto, CreateTaxonomyDto, UpdateItemDto } from './catalog.dto';
import { CatalogService } from './catalog.service';

@ApiTags('catalogue')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('public/categories')
  categoriesPublic() {
    return this.catalog.listPublicCategories();
  }

  @Get('public/brands')
  brandsPublic() {
    return this.catalog.listPublicBrands();
  }

  @Get('public/stores')
  storesPublic() {
    return this.catalog.listPublicStores();
  }

  @Get('categories')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.read')
  categories() {
    return this.catalog.listCategories();
  }

  @Get('brands')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.read')
  brands() {
    return this.catalog.listBrands();
  }

  @Post('categories')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.write')
  createCategory(@Body() dto: CreateTaxonomyDto, @Req() request: Request) {
    return this.catalog.createCategory(dto, request.user!.id);
  }

  @Post('brands')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.write')
  createBrand(@Body() dto: CreateTaxonomyDto, @Req() request: Request) {
    return this.catalog.createBrand(dto, request.user!.id);
  }

  @Get('public/items')
  listPublic(@Query() query: CatalogueQueryDto) {
    return this.catalog.listPublic(query);
  }

  @Get('public/items/:slug')
  getPublic(@Param('slug') slug: string) {
    return this.catalog.getPublic(slug);
  }

  @Get('items')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.read')
  listAdmin(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 50,
    @Query('q') search?: string,
  ) {
    return this.catalog.listAdmin(Math.max(page, 1), Math.min(Math.max(limit, 1), 100), search);
  }

  @Post('items')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.write')
  create(@Body() dto: CreateItemDto, @Req() request: Request) {
    return this.catalog.create(dto, request.user!.id);
  }

  @Patch('items/:id')
  @UseGuards(AuthGuard)
  @RequirePermissions('item.write')
  update(@Param('id') id: string, @Body() dto: UpdateItemDto, @Req() request: Request) {
    return this.catalog.update(id, dto, request.user!.id);
  }
}

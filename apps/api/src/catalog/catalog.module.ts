import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { PublicShopController } from './public-shop.controller';

@Module({ imports: [AuthModule], controllers: [CatalogController, PublicShopController], providers: [CatalogService] })
export class CatalogModule {}

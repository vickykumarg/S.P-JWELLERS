import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('public')
@Controller('public')
export class PublicShopController {
  @Get('shop')
  shop() {
    const candidate = process.env.SHOP_WHATSAPP_NUMBER ?? '';
    const phone = /^\d{8,15}$/.test(candidate) ? candidate : null;
    return {
      name: process.env.SHOP_PUBLIC_NAME ?? null,
      director: process.env.SHOP_PUBLIC_DIRECTOR ?? null,
      whatsappNumber: phone,
      address: process.env.SHOP_PUBLIC_ADDRESS ?? null,
      phone: process.env.SHOP_PUBLIC_PHONE ?? null,
      hours: process.env.SHOP_PUBLIC_HOURS ?? null,
    };
  }
}

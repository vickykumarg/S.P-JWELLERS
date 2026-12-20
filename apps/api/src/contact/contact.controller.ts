import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { ContactEnquiryDto } from './contact.dto';

@ApiTags('public')
@Controller('public/contact')
export class ContactController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async create(@Body() dto: ContactEnquiryDto) {
    const enquiry = await this.prisma.contactEnquiry.create({
      data: { ...dto, phone: dto.phone.replace(/\s+/g, '') },
      select: { id: true, createdAt: true },
    });
    return { accepted: true, reference: enquiry.id, receivedAt: enquiry.createdAt };
  }
}

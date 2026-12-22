import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { INDIAN_STATE_CODES } from '../common/india-state-codes';
import { CreateCustomerDto } from './customers.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async list(page: number, limit: number, search?: string) {
    const where: Prisma.CustomerWhereInput = search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ],
    } : {};
    const [total, data] = await this.prisma.$transaction([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        select: { id: true, name: true, phone: true, email: true, stateCode: true, gstin: true, type: true, createdAt: true },
      }),
    ]);
    return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async create(dto: CreateCustomerDto, actorId: string) {
    const gstin = dto.gstin?.toUpperCase();
    if (dto.type === 'B2B' && (!gstin || !dto.stateCode)) {
      throw new BadRequestException({ code: 'B2B_DETAILS_REQUIRED', message: 'B2B customers require a GSTIN and state code.' });
    }
    if (dto.stateCode && !INDIAN_STATE_CODES.has(dto.stateCode)) {
      throw new BadRequestException({ code: 'INVALID_CUSTOMER_STATE', message: 'Select a valid Indian state code.' });
    }
    if (gstin && dto.stateCode && gstin.slice(0, 2) !== dto.stateCode) {
      throw new BadRequestException({ code: 'GSTIN_STATE_MISMATCH', message: 'Customer GSTIN state prefix must match the selected state.' });
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const customer = await tx.customer.create({ data: { ...dto, gstin, phone: dto.phone.replace(/\s+/g, '') } });
        await this.audit.write('customer.create', 'customer', customer.id, actorId, undefined, { id: customer.id }, tx);
        return { id: customer.id, name: customer.name, phone: customer.phone };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'CUSTOMER_PHONE_EXISTS', message: 'A customer with this phone number already exists.' });
      }
      throw error;
    }
  }

  ledger(id: string) {
    return this.prisma.customer.findUniqueOrThrow({
      where: { id },
      select: {
        id: true, name: true, phone: true, email: true, address: true, stateCode: true, gstin: true, type: true,
        invoices: { orderBy: { issuedAt: 'desc' }, select: { id: true, number: true, status: true, totalPaise: true, paidPaise: true, issuedAt: true } },
        orders: { orderBy: { createdAt: 'desc' }, select: { id: true, number: true, status: true, paymentStatus: true, totalPaise: true, createdAt: true } },
      },
    });
  }
}

import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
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
        select: { id: true, name: true, phone: true, email: true, createdAt: true },
      }),
    ]);
    return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async create(dto: CreateCustomerDto, actorId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const customer = await tx.customer.create({ data: { ...dto, phone: dto.phone.replace(/\s+/g, '') } });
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
        id: true, name: true, phone: true, email: true, address: true,
        invoices: { orderBy: { issuedAt: 'desc' }, select: { id: true, number: true, status: true, totalPaise: true, paidPaise: true, issuedAt: true } },
        orders: { orderBy: { createdAt: 'desc' }, select: { id: true, number: true, status: true, paymentStatus: true, totalPaise: true, createdAt: true } },
      },
    });
  }
}

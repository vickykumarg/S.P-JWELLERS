import { PrismaClient, Metal, PriceType } from '@prisma/client';
import * as argon2 from 'argon2';
import { config } from 'dotenv';
import { parseFixedPoint } from '../src/common/fixed-point';
import { readBillingConfiguration } from '../src/billing/billing.config';
import { defaultTaxSettings } from '../src/billing/tax-rules';

config({ path: '../../.env' });

const prisma = new PrismaClient();

const permissions = [
  'item.read', 'item.write', 'stock.read', 'stock.receive', 'stock.adjust',
  'rate.read', 'rate.write', 'customer.read', 'customer.write',
  'invoice.create', 'invoice.read', 'invoice.cancel.request', 'invoice.cancel.approve',
  'invoice.return', 'invoice.exchange', 'payment.record', 'payment.refund', 'order.read', 'order.fulfil', 'order.refund',
  'report.sales.read', 'report.tax.read', 'audit.read', 'user.manage', 'settings.manage',
];

const catalog = [
  { sku: 'JWS-ER-001', slug: 'pearl-drop', name: 'Pearl Dew Drops', category: 'Earrings', metal: Metal.GOLD, purity: '22K', gross: '8.240', net: '8.100', price: 9840000n, image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85' },
  { sku: 'JWS-NK-014', slug: 'temple-necklace', name: 'Lakshmi Temple Necklace', category: 'Necklaces', metal: Metal.GOLD, purity: '22K', gross: '42.860', net: '42.000', price: 41250000n, image: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85' },
  { sku: 'JWS-BG-021', slug: 'diamond-bangle', name: 'Celestial Diamond Bangle', category: 'Bangles', metal: Metal.GOLD, purity: '18K', gross: '18.120', net: '17.500', price: 26890000n, image: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=900&q=85' },
  { sku: 'JWS-RG-008', slug: 'gold-ring', name: 'Sunlit Solitaire Ring', category: 'Rings', metal: Metal.GOLD, purity: '22K', gross: '5.680', net: '5.400', price: 7420000n, image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85' },
  { sku: 'JWS-SV-032', slug: 'silver-chain', name: 'Silver Ornate Chain', category: 'Chains', metal: Metal.SILVER, purity: '925', gross: '28.400', net: '28.400', price: 1840000n, image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85' },
  { sku: 'JWS-PD-011', slug: 'ruby-pendant', name: 'Ruby Heirloom Pendant', category: 'Pendants', metal: Metal.GOLD, purity: '18K', gross: '11.250', net: '10.800', price: 14280000n, image: 'https://images.unsplash.com/photo-1596944924616-7b38e7cfac36?auto=format&fit=crop&w=900&q=85' },
];

async function seed() {
  const billingConfiguration = readBillingConfiguration(process.env);
  const permissionRows = await Promise.all(
    permissions.map((key) => prisma.permission.upsert({ where: { key }, update: {}, create: { key } })),
  );
  const permissionsByRole: Record<string, string[]> = {
    OWNER: permissions,
    MANAGER: permissions.filter((permission) => !['user.manage', 'settings.manage', 'rate.write'].includes(permission)),
    CASHIER: ['item.read', 'stock.read', 'rate.read', 'customer.read', 'customer.write', 'invoice.create', 'invoice.read', 'payment.record'],
    INVENTORY: ['item.read', 'item.write', 'stock.read', 'stock.receive', 'stock.adjust'],
    ACCOUNTANT: ['invoice.read', 'payment.record', 'payment.refund', 'report.sales.read', 'report.tax.read', 'audit.read'],
  };
  const roleRows = await Promise.all(Object.entries(permissionsByRole).map(async ([key, keys]) => {
    const role = await prisma.role.upsert({ where: { key }, update: {}, create: { key, name: key.replace('_', ' ') } });
    const selected = permissionRows.filter((permission) => keys.includes(permission.key));
    await Promise.all(selected.map((permission) => prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
      update: {},
      create: { roleId: role.id, permissionId: permission.id },
    })));
    return role;
  }));
  if (billingConfiguration.appEnvironment !== 'production') {
    const taxSettings = await prisma.taxSettings.findFirst({ orderBy: { version: 'desc' } });
    const configHasRules = taxSettings?.config && typeof taxSettings.config === 'object'
      && 'rules' in taxSettings.config && Array.isArray(taxSettings.config.rules);
    if (!configHasRules) {
      await prisma.taxSettings.create({
        data: {
          version: (taxSettings?.version ?? 0) + 1,
          approved: false,
          config: defaultTaxSettings(billingConfiguration),
        },
      });
    }
  }
  const ownerEmail = process.env.SEED_OWNER_EMAIL;
  const ownerPassword = process.env.SEED_OWNER_PASSWORD;
  if (ownerEmail && ownerPassword) {
    if (ownerPassword.length < 16) throw new Error('SEED_OWNER_PASSWORD must be at least 16 characters.');
    const owner = await prisma.user.upsert({
      where: { email: ownerEmail.toLowerCase() },
      update: {},
      create: {
        email: ownerEmail.toLowerCase(),
        name: 'Shop Owner',
        passwordHash: await argon2.hash(ownerPassword),
      },
    });
    const ownerRole = roleRows.find((role) => role.key === 'OWNER');
    if (ownerRole) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: owner.id, roleId: ownerRole.id } },
        update: {},
        create: { userId: owner.id, roleId: ownerRole.id },
      });
    }
  }

  if (billingConfiguration.appEnvironment === 'production' || process.env.NODE_ENV === 'production') return;
  const categories = new Map<string, string>();
  for (const name of new Set(catalog.map((entry) => entry.category))) {
    const slug = name.toLowerCase().replace(/\s+/g, '-');
    const category = await prisma.category.upsert({ where: { slug }, update: {}, create: { name, slug } });
    categories.set(name, category.id);
  }
  for (const item of catalog) {
    const record = await prisma.item.upsert({
      where: { sku: item.sku },
      update: {},
      create: {
        sku: item.sku, slug: item.slug, name: item.name, categoryId: categories.get(item.category)!,
        metal: item.metal, purity: item.purity,
        grossWeightMilli: parseFixedPoint(item.gross, 3),
        netWeightMilli: parseFixedPoint(item.net, 3),
        makingChargeMode: 'PER_GRAM_PAISE', makingChargeValueScaled: 0n,
        websiteVisible: true, displayPricePaise: item.price, priceType: PriceType.INDICATIVE,
      },
    });
    await prisma.itemImage.upsert({
      where: { itemId_objectKey: { itemId: record.id, objectKey: item.image } },
      update: {},
      create: { itemId: record.id, objectKey: item.image, alt: item.name, position: 0 },
    });
    await prisma.$transaction(async (tx) => {
      const reference = `DEMO_OPENING_${item.sku}`;
      const opening = await tx.stockMovement.findFirst({ where: { itemId: record.id, reference } });
      if (opening) return;
      await tx.item.update({
        where: { id: record.id },
        data: { stockBalanceMilli: { increment: 1000n }, inventoryVersion: { increment: 1 } },
      });
      await tx.stockMovement.create({
        data: {
          itemId: record.id,
          type: 'OPENING',
          quantityDeltaMilli: 1000n,
          reference,
          reason: 'Development-only sample opening balance',
        },
      });
    });
  }
  const sampleRates = [
    { metal: Metal.GOLD, purity: '24K', ratePaise: 1084200n },
    { metal: Metal.GOLD, purity: '22K', ratePaise: 994000n },
    { metal: Metal.GOLD, purity: '18K', ratePaise: 813200n },
    { metal: Metal.SILVER, purity: '925', ratePaise: 12800n },
  ];
  for (const rate of sampleRates) {
    const exists = await prisma.metalRate.findFirst({
      where: { metal: rate.metal, purity: rate.purity, source: 'DEMO SEED — NOT A LIVE RATE' },
    });
    if (!exists) {
      await prisma.metalRate.create({
        data: { ...rate, source: 'DEMO SEED — NOT A LIVE RATE', effectiveAt: new Date() },
      });
    }
  }
}

seed()
  .then(() => console.info('Seed completed.'))
  .catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.message : 'Unknown error');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Prisma database seeding...');

  const hashedPassword = await bcrypt.hash('Password123!', 10);

  // 1. Create Default Users
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@evernest.pk' },
    update: {},
    create: {
      name: 'Dana Castellanos',
      email: 'admin@evernest.pk',
      password: hashedPassword,
      role: 'ADMIN',
      phone: '+92 300 8881122',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@evernest.pk' },
    update: {},
    create: {
      name: 'Marcus Vance',
      email: 'manager@evernest.pk',
      password: hashedPassword,
      role: 'MANAGER',
      phone: '+92 321 4445566',
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
    },
  });

  const salesUser = await prisma.user.upsert({
    where: { email: 'sales@evernest.pk' },
    update: {},
    create: {
      name: 'Elena Rostova',
      email: 'sales@evernest.pk',
      password: hashedPassword,
      role: 'SALES_REPRESENTATIVE',
      phone: '+92 333 7779900',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    },
  });

  console.log('✅ Default users created:');
  console.log(`- Admin: ${adminUser.email}`);
  console.log(`- Manager: ${managerUser.email}`);
  console.log(`- Sales Rep: ${salesUser.email}`);

  // 2. Create Initial Real Estate Leads
  const initialLeads = [
    {
      name: 'Tariq Mehmood',
      phone: '+92 300 1234567',
      email: 'tariq.mehmood@example.com',
      property: 'EverNest Heights - Executive Penthouse',
      budget: 48500000,
      desiredPropertySize: '3,800 sq ft',
      purpose: 'Investment',
      holdingPeriod: '3-5 Years',
      source: 'Google Ads',
      leadDate: new Date('2026-09-01'),
      status: 'NEW',
      assignedManagerId: managerUser.id,
      assignedSalesRepresentativeId: salesUser.id,
    },
    {
      name: 'Ayesha Chaudhry',
      phone: '+92 321 9876543',
      email: 'ayesha.c@example.com',
      property: 'Green Valley Luxury Villas',
      budget: 65000000,
      desiredPropertySize: '1 Kanal Villa',
      purpose: 'Own Use',
      holdingPeriod: 'Permanent',
      source: 'Direct Referral',
      leadDate: new Date('2026-09-05'),
      status: 'QUALIFIED',
      assignedManagerId: managerUser.id,
      assignedSalesRepresentativeId: salesUser.id,
    },
    {
      name: 'Bilal Farooq',
      phone: '+92 333 5551234',
      email: 'b.farooq@example.com',
      property: 'Central Commercial Hub - Retail Unit',
      budget: 32000000,
      desiredPropertySize: '1,200 sq ft',
      purpose: 'Investment',
      holdingPeriod: '1-2 Years',
      source: 'Facebook Campaign',
      leadDate: new Date('2026-09-08'),
      status: 'CONTACTED',
      assignedManagerId: managerUser.id,
    },
    {
      name: 'Zainab Hussain',
      phone: '+92 301 4448899',
      email: 'zainab.hussain@example.com',
      property: 'Marina View Apartments',
      budget: 18500000,
      desiredPropertySize: '2 Bedroom',
      purpose: 'Own Use',
      holdingPeriod: '5+ Years',
      source: 'Website Inquiry',
      leadDate: new Date('2026-09-12'),
      status: 'NEW',
    },
    {
      name: 'Kamran Shah',
      phone: '+92 312 6667788',
      email: 'k.shah@example.com',
      property: 'EverNest Heights - Office Suite',
      budget: 28000000,
      desiredPropertySize: '1,800 sq ft',
      purpose: 'Investment',
      holdingPeriod: '3 Years',
      source: 'Property Expo 2026',
      leadDate: new Date('2026-09-14'),
      status: 'NEW',
      assignedSalesRepresentativeId: salesUser.id,
    }
  ];

  for (const leadData of initialLeads) {
    await prisma.lead.create({ data: leadData });
  }

  console.log(`✅ ${initialLeads.length} sample real estate leads created.`);
  console.log('🎉 Database seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error('❌ Error during database seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

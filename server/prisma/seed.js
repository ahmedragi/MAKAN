const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  // ── Users ────────────────────────────────────────────────
  const hostPassword = await bcrypt.hash('password123', 12);
  const guestPassword = await bcrypt.hash('password123', 12);

  const host = await prisma.user.upsert({
    where: { email: 'host@smartstay.dev' },
    update: {},
    create: {
      name: 'Ahmed Hassan',
      email: 'host@smartstay.dev',
      passwordHash: hostPassword,
      role: 'HOST',
    },
  });

  const guest = await prisma.user.upsert({
    where: { email: 'guest@smartstay.dev' },
    update: {},
    create: {
      name: 'Sara Mostafa',
      email: 'guest@smartstay.dev',
      passwordHash: guestPassword,
      role: 'GUEST',
    },
  });

  // ── Properties ───────────────────────────────────────────
  const properties = [
    {
      title: 'Beachfront Chalet — North Coast, Marina',
      description: 'Stunning 3-bedroom chalet steps from the sea. Private terrace, sea view, full kitchen.',
      location: 'North Coast — Marina 5',
      pricePerNight: 1800,
      amenities: ['WiFi', 'Air conditioning', 'Private pool access', 'Sea view', 'Parking', 'BBQ'],
      photos: [
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800',
        'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800',
      ],
    },
    {
      title: 'Luxury Villa — El Gouna, Red Sea',
      description: 'Spacious 4-bedroom villa in a lagoon community. Private pool, waterfront access.',
      location: 'El Gouna, Red Sea',
      pricePerNight: 3500,
      amenities: ['WiFi', 'Private pool', 'Air conditioning', 'Lagoon view', 'Maid service', 'Parking'],
      photos: [
        'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=800',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800',
      ],
    },
    {
      title: 'Cozy Studio — Ain Sokhna',
      description: 'Perfect weekend escape. Studio apartment with sea view balcony.',
      location: 'Ain Sokhna, Suez',
      pricePerNight: 950,
      amenities: ['WiFi', 'Air conditioning', 'Sea view balcony', 'Beach access'],
      photos: [
        'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
      ],
    },
    {
      title: 'Arched Garden Flat in Zamalek',
      description: 'One-bedroom flat with an arched alcove, warm plaster walls and morning light. A short walk from the Nile.',
      location: 'Zamalek, Cairo',
      pricePerNight: 1400,
      amenities: ['WiFi', 'Air conditioning', 'Kitchen', 'Washer'],
      photos: [
        'https://images.unsplash.com/photo-1788927775194-70e9b280dd79?w=800',
        'https://images.unsplash.com/photo-1724921812241-6554e4703ef0?w=800',
      ],
    },
    {
      title: 'Farmhouse among the Trees, Fayoum',
      description: 'Two-storey farmhouse with its own lawn and fruit trees. Quiet nights, breakfast outside, and space for children to run.',
      location: 'Tunis Village, Fayoum',
      pricePerNight: 1650,
      amenities: ['WiFi', 'Kitchen', 'BBQ', 'Parking', 'Kids area', 'Pets allowed'],
      photos: [
        'https://images.unsplash.com/photo-1655986930643-43a1766be20c?w=800',
        'https://images.unsplash.com/photo-1710689208379-2b2f1c6620ca?w=800',
      ],
    },
  ];

  for (const p of properties) {
    await prisma.property.upsert({
      where: { id: 'seed-' + p.location.replace(/\s/g, '-').toLowerCase().slice(0, 30) },
      update: {},
      create: {
        id: 'seed-' + p.location.replace(/\s/g, '-').toLowerCase().slice(0, 30),
        hostId: host.id,
        ...p,
        pricePerNight: p.pricePerNight,
      },
    });
  }

  console.log('✅ Seed complete');
  console.log('   Host  → host@smartstay.dev  / password123');
  console.log('   Guest → guest@smartstay.dev / password123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

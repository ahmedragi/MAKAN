const { PrismaClient } = require('@prisma/client');

// Reuse the same instance in development (prevents connection pool exhaustion
// from hot-reload creating a new client on every file change)
const globalForPrisma = global;

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;

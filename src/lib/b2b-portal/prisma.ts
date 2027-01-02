import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@eduexpress/b2b-prisma';

const globalForB2BPrisma = globalThis as unknown as {
  b2bPortalPrisma: PrismaClient | undefined;
};

function resolveB2BDatabaseUrl(): string {
  const configured = process.env.B2B_DATABASE_URL?.trim();
  if (configured) {
    if (configured.startsWith('file:./') || configured.startsWith('file:../')) {
      const rel = configured.slice('file:'.length);
      return `file:${path.resolve(process.cwd(), 'prisma', rel)}`;
    }
    return configured;
  }
  const persistentDataPath = path.resolve(process.cwd(), 'prisma', 'data', 'b2b-portal.db');
  if (fs.existsSync(persistentDataPath)) {
    return `file:${persistentDataPath}`;
  }
  return `file:${path.resolve(process.cwd(), 'prisma', 'b2b-portal.db')}`;
}

export const b2bPrisma =
  globalForB2BPrisma.b2bPortalPrisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: resolveB2BDatabaseUrl(),
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

export const prisma = b2bPrisma;

if (process.env.NODE_ENV !== 'production') {
  globalForB2BPrisma.b2bPortalPrisma = b2bPrisma;
}

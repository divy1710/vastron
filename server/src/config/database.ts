import { prisma } from './prisma';
import { env } from './env';

let dbConnected = false;

// ─── Connection state helpers ─────────────────────────────────────────────────
export const isDbConnected = (): boolean => dbConnected;

export const getDbState = (): string => (dbConnected ? 'connected' : 'disconnected');

export const checkDbConnection = async (): Promise<boolean> => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
    return true;
  } catch {
    dbConnected = false;
    return false;
  }
};

// ─── Connect ─────────────────────────────────────────────────────────────────
export const connectDatabase = async (): Promise<void> => {
  const safeUri = env.DATABASE_URL.replace(/:\/\/[^@]*@/, '://<credentials>@');
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
    console.log(`✅  PostgreSQL (Neon/Prisma) connected → ${safeUri}`);
  } catch (err) {
    dbConnected = false;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`❌  Initial PostgreSQL connection failed: ${message}`);
  }
};

// ─── Graceful shutdown ────────────────────────────────────────────────────────
export const disconnectDatabase = async (): Promise<void> => {
  try {
    await prisma.$disconnect();
    dbConnected = false;
    console.log('🔌  PostgreSQL connection closed gracefully');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`❌  Error disconnecting PostgreSQL: ${message}`);
  }
};

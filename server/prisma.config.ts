import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Use DIRECT_URL for Prisma Migrate (Neon direct connection), falling back to DATABASE_URL
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },
});

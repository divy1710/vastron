/**
 * Test setup file (PostgreSQL / Prisma).
 *
 * Loads environment variables from .env.test before any test runs.
 * Uses a dedicated test database so production/dev data is never touched.
 */
import dotenv from 'dotenv';
import path from 'path';
import { beforeAll, afterAll, afterEach } from 'vitest';
import { prisma } from '../config/prisma';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.test') });

process.env['NODE_ENV'] = 'test';
process.env['PORT'] = process.env['PORT'] ?? '5001';
process.env['CLIENT_URL'] = process.env['CLIENT_URL'] ?? 'http://localhost:5173';
process.env['DATABASE_URL'] =
  process.env['DATABASE_URL'] ?? 'postgresql://postgres:postgres@localhost:5432/vastron_test';
process.env['JWT_SECRET'] = process.env['JWT_SECRET'] ?? 'test_jwt_secret_key_for_testing_only_minimum_32_chars';
process.env['JWT_EXPIRES_IN'] = process.env['JWT_EXPIRES_IN'] ?? '15m';
process.env['COOKIE_SECRET'] = process.env['COOKIE_SECRET'] ?? 'test_cookie_secret_for_testing_only_minimum_32chars';
process.env['BOOTSTRAP_ENABLED'] = 'false';

beforeAll(async () => {
  await prisma.$connect();
});

afterEach(async () => {
  // Truncate all application tables in dependency-safe cascade order between tests
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "audit_logs",
      "grey_sodas",
      "payment_allocations",
      "payments",
      "invoice_items",
      "invoices",
      "trade_parties",
      "pipe_movement_ledger",
      "sizing_deliveries",
      "sizing_pipe_pickups",
      "sizing_orders",
      "sizing_parties",
      "tfo_audit_logs",
      "tfo_empty_roll_transactions",
      "tfo_receipt_items",
      "tfo_receipts",
      "tfo_delivery_items",
      "tfo_deliveries",
      "tfo_parties",
      "salary_payments",
      "salary_overrides",
      "payroll_settings",
      "advance_ledgers",
      "attendance_entries",
      "attendance_sheets",
      "employees",
      "production_entries",
      "production_sheets",
      "beam_loading_histories",
      "machines",
      "beams",
      "fabrics",
      "yarns",
      "users",
      "factories"
    RESTART IDENTITY CASCADE;
  `);
});

afterAll(async () => {
  await prisma.$disconnect();
});

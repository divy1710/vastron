-- Partial unique indexes not expressible directly in Prisma schema.prisma.
-- Apply once after `npx prisma db push` or as part of a custom Prisma migration.

-- 1. AdvanceLedger: at most one ACTIVE advance per (factoryId, attendanceSheetId, employeeId)
CREATE UNIQUE INDEX IF NOT EXISTS "advance_ledgers_active_sheet_emp_uq"
  ON "advance_ledgers" ("factoryId", "attendanceSheetId", "employeeId")
  WHERE "status" = 'ACTIVE' AND "attendanceSheetId" IS NOT NULL;

-- 2. AdvanceLedger: at most one ACTIVE advance per (factoryId, attendanceEntryId)
CREATE UNIQUE INDEX IF NOT EXISTS "advance_ledgers_active_entry_uq"
  ON "advance_ledgers" ("factoryId", "attendanceEntryId")
  WHERE "status" = 'ACTIVE' AND "attendanceEntryId" IS NOT NULL;

-- 3. Invoice: unique invoice number per factory, type, and party only while active
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_active_number_uq"
  ON "invoices" ("factoryId", "invoiceType", "partyName", "invoiceNumber")
  WHERE "isActive" = true;

-- 4. TFOReceipt: unique idempotencyKey per factory when provided
CREATE UNIQUE INDEX IF NOT EXISTS "tfo_receipts_idempotency_uq"
  ON "tfo_receipts" ("factoryId", "idempotencyKey")
  WHERE "idempotencyKey" IS NOT NULL;

-- Admin-only access: panel accounts are all OWNER from now on.
-- Remove any remaining MANAGER/STAFF accounts first so the enum can shrink
-- (relations referencing them — audit logs, assigned enquiries, follow-ups —
-- become null via ON DELETE SET NULL).
DELETE FROM "User" WHERE "role" <> 'OWNER'::"UserRole";

-- AlterEnum
BEGIN;
CREATE TYPE "UserRole_new" AS ENUM ('OWNER');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "UserRole_new" USING ("role"::text::"UserRole_new");
DROP TYPE "UserRole";
ALTER TYPE "UserRole_new" RENAME TO "UserRole";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'OWNER';
COMMIT;

-- AlterTable: optional public contact number per founder.
ALTER TABLE "Founder" ADD COLUMN "phone" TEXT;
